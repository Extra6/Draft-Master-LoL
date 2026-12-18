/** Lógica pura del registro de errores (sin Electron): limpieza de secretos, formato y rotación. */
export const MAX_LOG_BYTES = 1024 * 1024;

const PATTERNS: [RegExp, string][] = [
  [/RGAPI-[A-Za-z0-9-]{8,}/g, 'RGAPI-[oculto]'],
  [/(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 [oculto]'],
  [/\briot:[^\s@'"]{6,}/gi, 'riot:[oculto]'],
  [/([?&](?:token|key|api_key|apikey|password|pass|secret|auth)=)[^&\s'"]+/gi, '$1[oculto]'],
  [/("?(?:password|token|authorization|apikey|api_key|secret)"?\s*[:=]\s*)"?[^\s",&}]{4,}"?/gi, '$1[oculto]'],
  [/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgres://[oculto]'],
  [/\b[A-Za-z0-9+/]{40,}={0,2}\b/g, '[oculto]'],
];

export function redactSecrets(text: string): string {
  return PATTERNS.reduce((t, [re, to]) => t.replace(re, to), text);
}

export function stringifyArg(a: unknown): string {
  if (a instanceof Error) return a.stack ?? `${a.name}: ${a.message}`;
  if (typeof a === 'string') return a;
  try { return JSON.stringify(a); } catch { return String(a); }
}

export function formatLine(level: 'info' | 'warn' | 'error', args: unknown[], now = new Date()): string {
  const body = redactSecrets(args.map(stringifyArg).join(' ')).replace(/\r?\n/g, '\n    ');
  return `${now.toISOString()} [${level}] ${body}\n`;
}

export const shouldRotate = (size: number, max = MAX_LOG_BYTES): boolean => size >= max;
