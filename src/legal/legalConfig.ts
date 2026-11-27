/**
 * Datos legales de Draftmaster que SOLO el operador puede confirmar.
 * Mientras un valor sea null, las páginas /privacy y /terms muestran un aviso "pendiente de confirmar".
 * Completá estos campos antes de presentar las URLs a Riot (no inventes valores).
 */
export const LEGAL_CONFIG = {
  /** Nombre legal de la persona o entidad que opera Draftmaster (p. ej. "Nombre Apellido" o "Razón social"). */
  operatorName: null as string | null,
  /** Jurisdicción/ley aplicable a los Términos (p. ej. "Argentina"). */
  governingLaw: null as string | null,
  /** Correo (o URL de formulario) de contacto para consultas de privacidad y legales. */
  contactEmail: null as string | null,
  /** Fecha de la última actualización de ambos documentos (ISO, YYYY-MM-DD). */
  lastUpdated: '2026-11-27',
  siteUrl: 'https://draftmaster-five.vercel.app',
};
