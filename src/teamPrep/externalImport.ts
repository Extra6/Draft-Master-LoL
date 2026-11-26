/**
 * Importación de estadísticas por campeón desde otra fuente (op.gg, u.gg, leagueofgraphs, hoja propia…).
 * El usuario pega el texto de la tabla de campeones; solo se aceptan filas con un campeón reconocible y números
 * coherentes. No se inventa nada: lo no reconocido se devuelve en `rejected`.
 *
 * Formatos tolerados por línea (en cualquier orden de columnas separadas por espacios, tabs o comas):
 *   "Ziggs 8 5W 3L"   "Ziggs 62% 5W 3L"   "Ziggs, 8, 5, 3"   "Ziggs  Played 8  Win 5  Lose 3"
 *   "Ziggs 8 games 62%"  (games + winrate => wins redondeadas)
 */
export interface ChampionRef {
  id: string;
  name: string;
}

export interface ParsedExternalRow {
  championId: string;
  games: number;
  wins: number;
  losses: number;
  kda: string | null;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export function parseExternalChampionStats(
  text: string,
  champions: ChampionRef[]
): { rows: ParsedExternalRow[]; rejected: string[] } {
  const byName = new Map<string, ChampionRef>();
  for (const c of champions) {
    byName.set(norm(c.name), c);
    byName.set(norm(c.id), c);
  }
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  const rows = new Map<string, ParsedExternalRow>();
  const rejected: string[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const flat = norm(line.replace(/\d.*$/, ''));
    const head = line.split(/[\t,;|]|\s{2,}|(?<=[A-Za-z.'’])\s(?=\d)/)[0]?.trim() || '';
    let champ = byName.get(norm(head)) || byName.get(flat);
    if (!champ) {
      const lead = names.find((n) => norm(line).startsWith(n) && /\d/.test(norm(line).slice(n.length, n.length + 1)));
      if (lead) champ = byName.get(lead);
    }
    if (!champ) {
      if (/\d/.test(line)) rejected.push(line);
      continue;
    }
    const rest = line.slice(line.toLowerCase().indexOf(head.toLowerCase()) + head.length);
    const winsM = rest.match(/(\d+)\s*(?:w\b|wins?\b|v\b|victorias?\b)/i);
    const lossM = rest.match(/(\d+)\s*(?:l\b|loss(?:es)?\b|lose\b|d\b|derrotas?\b)/i);
    const pctM = rest.match(/(\d{1,3}(?:[.,]\d+)?)\s*%/);
    const kdaM = rest.match(/(\d+(?:[.,]\d+)?)\s*(?:kda)\b|\bkda\s*:?\s*(\d+(?:[.,]\d+)?)/i);
    const gamesM = rest.match(/(\d+)\s*(?:games?|played|partidas?|jugadas?|j\b|g\b)/i);
    const nums = [...rest.replace(/\d{1,3}(?:[.,]\d+)?\s*%/g, ' ').matchAll(/\d+/g)].map((m) => Number(m[0]));

    let wins: number | null = winsM ? Number(winsM[1]) : null;
    let losses: number | null = lossM ? Number(lossM[1]) : null;
    let games: number | null = gamesM ? Number(gamesM[1]) : null;
    if (wins === null && losses === null && games === null && nums.length >= 3 && !pctM) {
      // "Champ, games, wins, losses" o "Champ, wins, losses" (sin etiquetas)
      if (nums[0] === nums[1] + nums[2]) [games, wins, losses] = [nums[0], nums[1], nums[2]];
    } else if (wins === null && losses === null && games === null && nums.length === 2 && !pctM) {
      [wins, losses] = [nums[0], nums[1]];
    } else if (wins === null && losses === null && games === null && nums.length >= 1 && pctM) {
      games = nums[0];
    }
    if (games === null && wins !== null && losses !== null) games = wins + losses;
    if (games !== null && wins !== null && losses === null) losses = games - wins;
    if (games !== null && losses !== null && wins === null) wins = games - losses;
    if (games !== null && wins === null && losses === null && pctM) {
      const pct = Number(pctM[1].replace(',', '.'));
      if (pct >= 0 && pct <= 100) {
        wins = Math.round((games * pct) / 100);
        losses = games - wins;
      }
    }
    if (games === null || wins === null || losses === null || games <= 0 || wins < 0 || losses < 0 || wins + losses !== games || games > 5000) {
      rejected.push(line);
      continue;
    }
    const prev = rows.get(champ.id);
    const kda = kdaM ? (kdaM[1] || kdaM[2]).replace(',', '.') : null;
    // Si el mismo campeón aparece dos veces (p. ej. por rol), se suman.
    rows.set(champ.id, prev
      ? { ...prev, games: prev.games + games, wins: prev.wins + wins, losses: prev.losses + losses, kda: prev.kda ?? kda }
      : { championId: champ.id, games, wins, losses, kda });
  }
  return { rows: [...rows.values()], rejected };
}

import type { ChampionPoolEntry, RosterPlayer } from './types';

/** Aplica filas importadas al pool del jugador sin tocar tiers/notas manuales ni las estadísticas de Riot. */
export function applyExternalStatsToPlayer(
  player: RosterPlayer,
  rows: ParsedExternalRow[],
  label: string,
  nowIso: string
): RosterPlayer {
  const rowBy = new Map(rows.map((r) => [r.championId.toLowerCase(), r]));
  const seen = new Set<string>();
  const pool: ChampionPoolEntry[] = player.pool.map((e) => {
    const r = rowBy.get(e.championId.toLowerCase());
    if (!r) return e;
    seen.add(e.championId.toLowerCase());
    return {
      ...e,
      externalStats: { source: 'EXTERNAL_IMPORT', label, importedAt: nowIso, games: r.games, wins: r.wins, losses: r.losses, kda: r.kda },
      updatedAt: nowIso,
    };
  });
  for (const r of rows) {
    if (seen.has(r.championId.toLowerCase())) continue;
    pool.push({
      id: `pool_ext_${r.championId}_${Date.parse(nowIso) || 0}`,
      championId: r.championId,
      primaryRole: player.position,
      plausibleRoles: [player.position],
      tier: r.games >= 5 ? 'COMFORT' : 'SITUATIONAL',
      isFlex: false,
      notes: `Importado de ${label} (no verificado por Riot)`,
      updatedAt: nowIso,
      externalStats: { source: 'EXTERNAL_IMPORT', label, importedAt: nowIso, games: r.games, wins: r.wins, losses: r.losses, kda: r.kda },
    });
  }
  return { ...player, pool };
}
