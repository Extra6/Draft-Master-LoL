/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vercel Serverless Function: /api/auth/*
 * Cuentas (usuario/email/contraseña, Google OIDC, Riot RSO, perfil, recuperación).
 */

import type { ServerResponse } from 'node:http';
import { dispatchAuthRequest } from '../server/auth/http';
import type { HttpLikeRequest } from '../server/riotHttp';

export default async function handler(req: HttpLikeRequest, res: ServerResponse): Promise<void> {
  await dispatchAuthRequest(req, res);
}
