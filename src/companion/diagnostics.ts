import type { OverlaySettings } from './overlaySettings';

/**
 * Informe de diagnóstico para adjuntar a un reporte (p. ej. tras probar el overlay en una partida real).
 * Lista blanca: solo se copian campos conocidos; después todo el texto pasa por la limpieza de secretos y de rutas de usuario.
 * Nunca incluye PUUID, nombres de invocador/Riot ID, tokens, claves de API ni rutas con el nombre del usuario de Windows.
 */
export interface DiagnosticInput {
  appVersion?: string | null;
  userAgent?: string | null;
  platform?: string | null;
  lcuStatus?: string | null;
  phase?: string | null;
  myRole?: string | null;
  mySide?: string | null;
  update?: { kind?: string | null; version?: string | null } | null;
  ladder?: { mainPatch?: string | null; games?: number | null; refDate?: string | null } | null;
  gamePatch?: string | null;
  settings?: Partial<OverlaySettings> | null;
  /** Solo ids de campeón (nunca nombres de jugadores). */
  draft?: { bluePicks?: (string | null)[]; redPicks?: (string | null)[]; blueBans?: string[]; redBans?: string[] } | null;
  /** Versión del cliente de LoL solo si ya la consultó el LCU (null si no se consulta). */
  clientVersion?: string | null;
  /** Milisegundos transcurridos desde el último evento de sesión (sin identificadores). */
  msSinceLastSessionEvent?: number | null;
  recentErrors?: string[];
  generatedAt?: string;
}

const SECRET_PATTERNS: [RegExp, string][] = [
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
  // PUUID (78 caracteres base64url) y cadenas largas de aspecto secreto
  [/\b[A-Za-z0-9_-]{60,}\b/g, '[oculto]'],
  [/\b[A-Za-z0-9+/]{40,}={0,2}\b/g, '[oculto]'],
  // Riot ID "Nombre#TAG"
  [/[^\s"',;:#]{3,16}#[A-Za-z0-9]{3,5}\b/g, '[riotid-oculto]'],
  // Rutas con usuario (Windows / macOS / Linux)
  [/([A-Za-z]:\\Users\\)[^\\/\s"']+/gi, '$1[usuario]'],
  [/(\/Users\/|\/home\/)[^/\s"']+/g, '$1[usuario]'],
];

export function scrubDiagnosticText(text: string): string {
  return SECRET_PATTERNS.reduce((t, [re, to]) => t.replace(re, to), text);
}

const pick = (v: unknown, max = 80): string | null => (typeof v === 'string' && v.length > 0 ? v.slice(0, max) : null);

export function buildDiagnosticReport(input: DiagnosticInput): string {
  const s = input.settings ?? {};
  const settings: Record<string, unknown> = {};
  for (const k of ['picks', 'bans', 'masteryWeight', 'sort', 'showScores', 'showReasons', 'showBanned', 'hideUnknown', 'opacity', 'scale', 'compact', 'autoImport', 'streakAlert', 'showWinProbRange', 'recommendMode'] as const) {
    const v = (s as Record<string, unknown>)[k];
    if (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 20)) settings[k] = v;
  }
  const ids = (a?: (string | null)[]) => (a ?? []).slice(0, 5).map((x) => (typeof x === 'string' ? x.slice(0, 30) : null));
  const bans = (a?: string[]) => (a ?? []).filter((x) => typeof x === 'string').slice(0, 10).map((x) => x.slice(0, 30));
  const report = {
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    app: { version: pick(input.appVersion, 20), platform: pick(input.platform, 30), userAgent: pick(input.userAgent, 200) },
    lcu: {
      status: pick(input.lcuStatus, 30),
      phase: pick(input.phase, 30),
      myRole: pick(input.myRole, 10),
      mySide: pick(input.mySide, 10),
      clientVersion: pick(input.clientVersion, 30),
      msSinceLastSessionEvent:
        typeof input.msSinceLastSessionEvent === 'number' && Number.isFinite(input.msSinceLastSessionEvent) && input.msSinceLastSessionEvent >= 0
          ? Math.round(input.msSinceLastSessionEvent)
          : null,
    },
    update: { kind: pick(input.update?.kind, 20), version: pick(input.update?.version, 20) },
    data: {
      gamePatch: pick(input.gamePatch, 12),
      ladderPatch: pick(input.ladder?.mainPatch, 12),
      ladderGames: typeof input.ladder?.games === 'number' && Number.isFinite(input.ladder.games) ? input.ladder.games : null,
      ladderRefDate: pick(input.ladder?.refDate, 12),
    },
    settings,
    lastDraft: { bluePicks: ids(input.draft?.bluePicks), redPicks: ids(input.draft?.redPicks), blueBans: bans(input.draft?.blueBans), redBans: bans(input.draft?.redBans) },
    recentErrors: (input.recentErrors ?? []).slice(-20).map((e) => String(e).slice(0, 400)),
  };
  // Se limpia cada texto ANTES de serializar (JSON duplica las barras invertidas y rompería las rutas de Windows) y otra vez al final.
  return scrubDiagnosticText(JSON.stringify(report, (_k, v) => (typeof v === 'string' ? scrubDiagnosticText(v) : v), 2));
}
