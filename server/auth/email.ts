/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Servicio transaccional real de emails vía Resend (`RESEND_API_KEY` + `EMAIL_FROM`).
 * Si no está configurado, informa honestamente que no hay proveedor de correo activo
 * en lugar de simular el envío.
 */

export interface EmailSendResult {
  delivered: boolean;
  provider: 'RESEND' | 'UNCONFIGURED';
  reason?: string;
}

export function isEmailDeliveryConfigured(): boolean {
  const key = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || '').trim();
  return Boolean(key && from);
}

async function sendViaResend(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || '').trim();
  if (!apiKey || !from) {
    return {
      delivered: false,
      provider: 'UNCONFIGURED',
      reason: 'EMAIL_PROVIDER_NOT_CONFIGURED',
    };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    return {
      delivered: false,
      provider: 'RESEND',
      reason: `RESEND_HTTP_${res.status}`,
    };
  }

  return { delivered: true, provider: 'RESEND' };
}

export async function sendVerificationEmail(params: {
  to: string;
  displayName: string;
  verifyUrl: string;
}): Promise<EmailSendResult> {
  const safeName = params.displayName.replace(/[<>&"]/g, '');
  return sendViaResend({
    to: params.to,
    subject: 'Verificá tu email en Draftmaster',
    text: `Hola ${safeName},\n\nConfirmá tu dirección de correo en Draftmaster usando este enlace (válido por 24 horas):\n${params.verifyUrl}\n\nSi no creaste esta cuenta, ignorá este mensaje.`,
    html: `<p>Hola <strong>${safeName}</strong>,</p><p>Confirmá tu dirección de correo en Draftmaster (enlace válido por 24 horas):</p><p><a href="${params.verifyUrl}">${params.verifyUrl}</a></p><p>Si no creaste esta cuenta, podés ignorar este mensaje.</p>`,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  displayName: string;
  resetUrl: string;
}): Promise<EmailSendResult> {
  const safeName = params.displayName.replace(/[<>&"]/g, '');
  return sendViaResend({
    to: params.to,
    subject: 'Recuperación de contraseña en Draftmaster',
    text: `Hola ${safeName},\n\nRecibimos una solicitud para restablecer tu contraseña en Draftmaster (enlace válido por 30 minutos):\n${params.resetUrl}\n\nSi no realizaste esta solicitud, ignorá este correo.`,
    html: `<p>Hola <strong>${safeName}</strong>,</p><p>Para restablecer tu contraseña en Draftmaster (válido por 30 minutos), usá el siguiente enlace:</p><p><a href="${params.resetUrl}">${params.resetUrl}</a></p><p>Si no realizaste esta solicitud, podés ignorar este correo.</p>`,
  });
}
