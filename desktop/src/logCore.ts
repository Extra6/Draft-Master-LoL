/** Lógica pura del registro de errores (sin Electron): limpieza de secretos, formato y rotación. */
export const MAX_LOG_BYTES = 1024 * 1024;

const PATTERNS: [RegExp, string][] = [
  [/RGAPI-[A-Za-z0-9-]{8,}/g, 'RGAPI-[oculto]'],
  [/(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 [oculto]'],
  [/\briot:[^\s@'"]{6,}/gi, 'riot:[oculto]'],
  [/(--(?:remot(?:e|ing)-auth-token|app-port)=)[^\s"']+/gi, '$1[oculto]'],
  [/([?&](?:token|key|api_key|apikey|password|pass|secret|auth|remoting-auth-token|remote-auth-token)=)[^&\s'"]+/gi, '$1[oculto]'],
  [/("?(?:password|token|authorization|apikey|api_key|secret|remoting-auth-token|remote-auth-token)"?\s*[:=]\s*)"(?:\\.|[^"\\])+"/gi, '$1"[oculto]"'],
  [/("?(?:password|token|authorization|apikey|api_key|secret|remoting-auth-token|remote-auth-token)"?\s*[:=]\s*)[^\s"',&}]+/gi, '$1[oculto]'],
  [/("(?:puuid|summonerName|gameName|displayName|tagLine|accountId|summonerId)"\s*:\s*)(?:"(?:\\.|[^"\\])*"|\d+)/gi, '$1"[oculto]"'],
  [/\b((?:puuid|summonerName|gameName|displayName|tagLine|accountId|summonerId)=)[^\s&"']+/gi, '$1[oculto]'],
  [/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgres://[oculto]'],
  // PUUID (78 chars base64url) y cadenas largas de aspecto secreto
  [/\b[A-Za-z0-9_-]{60,}\b/g, '[oculto]'],
  [/\b[A-Za-z0-9+/]{40,}={0,2}\b/g, '[oculto]'],
  // Riot ID "Nombre#TAG"
  [/[^\s"',;:#]{3,16}#[A-Za-z0-9]{3,5}\b/g, '[riotid-oculto]'],
  // Rutas con usuario (Windows / macOS / Linux)
  [/([A-Za-z]:\\Users\\)[^\\/\s"']+/gi, '$1[usuario]'],
  [/(\/Users\/|\/home\/)[^/\s"']+/g, '$1[usuario]'],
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

export const MAX_RECENT_ERRORS = 20;
export const MAX_ERROR_LINE_CHARS = 400;
export const MAX_TAIL_BYTES = 64 * 1024;

/**
 * Extrae las últimas `limit` líneas de nivel `[error]` o `[warn]` de un texto de registro,
 * acotadas en tamaño y pasadas por `redactSecrets`. Función pura: nunca lanza errores.
 */
export function extractRecentErrors(
  rawLog: string | null | undefined,
  limit = MAX_RECENT_ERRORS,
  maxLineChars = MAX_ERROR_LINE_CHARS,
): string[] {
  try {
    if (typeof rawLog !== 'string' || rawLog.length === 0) return [];
    const safeLimit = Math.max(0, Math.min(MAX_RECENT_ERRORS, Math.floor(limit)));
    if (safeLimit === 0) return [];
    const safeChars = Math.max(16, Math.min(MAX_ERROR_LINE_CHARS, Math.floor(maxLineChars)));
    const slice = rawLog.length > MAX_TAIL_BYTES ? rawLog.slice(rawLog.length - MAX_TAIL_BYTES) : rawLog;
    const out: string[] = [];
    for (const line of slice.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/\[(error|warn)\]/i.test(trimmed)) {
        // Ignora caracteres de control no imprimibles (corrupción de archivo).
        const clean = redactSecrets(trimmed.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')).slice(0, safeChars);
        if (clean) out.push(clean);
      }
    }
    return out.slice(-safeLimit);
  } catch {
    return [];
  }
}

