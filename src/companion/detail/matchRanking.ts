/**
 * Ranking 1–10 de desempeño en la partida. Es una ESTIMACIÓN transparente (no un dato de Riot):
 * combina métricas reales de la partida con pesos por rol. Cada métrica se evalúa así:
 *  - contra el rival de su MISMO ROL (daño, eficiencia de oro, CS, visión, daño recibido, objetivos, ventaja de línea): (a−b)/(a+b);
 *  - contra todo el lobby, en z-score (KDA, participación en kills, muertes, jugadas decisivas).
 * Los ganadores suman un pequeño bono. MVP = mejor del equipo ganador; ACE = mejor del perdedor.
 */
import type { MatchDetail, MatchDetailPlayer } from '../matchDetailTypes';

export type RankFeature = 'kda' | 'kp' | 'dmg' | 'eff' | 'lane' | 'cs' | 'vision' | 'tank' | 'obj' | 'deaths' | 'clutch';
const FEATURES: RankFeature[] = ['kda', 'kp', 'dmg', 'eff', 'lane', 'cs', 'vision', 'tank', 'obj', 'deaths', 'clutch'];

const WEIGHTS: Record<string, Record<RankFeature, number>> = {
  TOP:     { kda: .12, kp: .08, dmg: .18, eff: .06, lane: .16, cs: .08, vision: .04, tank: .10, obj: .08, deaths: .08, clutch: .02 },
  JUNGLE:  { kda: .12, kp: .16, dmg: .12, eff: .06, lane: .04, cs: .06, vision: .10, tank: .08, obj: .16, deaths: .08, clutch: .02 },
  MIDDLE:  { kda: .12, kp: .12, dmg: .22, eff: .08, lane: .14, cs: .08, vision: .04, tank: .02, obj: .06, deaths: .08, clutch: .04 },
  BOTTOM:  { kda: .12, kp: .10, dmg: .28, eff: .10, lane: .10, cs: .10, vision: .03, tank: .00, obj: .07, deaths: .08, clutch: .02 },
  UTILITY: { kda: .14, kp: .22, dmg: .06, eff: .00, lane: .04, cs: .00, vision: .26, tank: .10, obj: .06, deaths: .10, clutch: .02 },
};
const DEFAULT_W: Record<RankFeature, number> = { kda: .14, kp: .12, dmg: .16, eff: .06, lane: .08, cs: .08, vision: .08, tank: .06, obj: .08, deaths: .08, clutch: .02 };
const WIN_BONUS = 0.25;

export interface RankedPlayer {
  participantId: number; rank: number; score: number; win: boolean; badge: 'MVP' | 'ACE' | null;
  /** Aporte (peso × valor) de cada métrica al total. */
  contributions: Array<{ feature: RankFeature; value: number }>;
  strengths: RankFeature[]; weaknesses: RankFeature[];
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const rel = (a: number, b: number) => (a + b > 0 ? (a - b) / (a + b) : 0);

function zScores(values: number[]): number[] {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
  return values.map((v) => (sd < 1e-9 ? 0 : clamp((v - mean) / sd, -2.5, 2.5)));
}

export function rankPlayers(detail: MatchDetail, durationSec: number): RankedPlayer[] {
  const ps = detail.players; if (ps.length === 0) return [];
  const min = Math.max(1, durationSec / 60);
  const team = (t: number) => ps.filter((p) => p.teamId === t);
  const sum = (arr: MatchDetailPlayer[], f: (p: MatchDetailPlayer) => number) => arr.reduce((a, p) => a + f(p), 0);
  const oppOf = (p: MatchDetailPlayer) => (p.role ? ps.find((o) => o.teamId !== p.teamId && o.role === p.role) : undefined);
  const goldAt = (p: MatchDetailPlayer) => { const g = detail.series.find((s) => s.participantId === p.participantId)?.gold ?? []; return g.length ? g[Math.min(15, g.length - 1)] : null; };
  const kda = (p: MatchDetailPlayer) => (p.kills + p.assists) / Math.max(1, p.deaths);
  const eff = (p: MatchDetailPlayer) => p.damageToChampions / Math.max(1, p.goldEarned);
  const clutch = (p: MatchDetailPlayer) => p.soloKills + p.doubleKills + 2 * p.tripleKills + 3 * p.quadraKills + 5 * p.pentaKills;
  const objScore = (p: MatchDetailPlayer) => (p.damageToObjectives ?? 0) / 1000 + (p.turretTakedowns ?? 0) * 3;
  const zKda = zScores(ps.map(kda)); const zKp = zScores(ps.map((p) => p.killParticipation));
  const zDeaths = zScores(ps.map((p) => -p.deaths)); const zClutch = zScores(ps.map(clutch));
  const hasObj = ps.some((p) => objScore(p) > 0);

  const raw = ps.map((p, i) => {
    const o = oppOf(p);
    const s: Record<RankFeature, number> = { kda: zKda[i], kp: zKp[i], deaths: zDeaths[i], clutch: zClutch[i], dmg: 0, eff: 0, lane: 0, cs: 0, vision: 0, tank: 0, obj: 0 };
    if (o) {
      s.dmg = rel(p.damageToChampions, o.damageToChampions) * 2; s.eff = rel(eff(p), eff(o)) * 2; s.cs = rel(p.csPerMin, o.csPerMin) * 2;
      s.vision = rel(p.visionScore, o.visionScore) * 2; s.tank = rel(p.damageTaken, o.damageTaken) * 2;
      if (hasObj) s.obj = rel(objScore(p), objScore(o)) * 2;
      const a = goldAt(p); const b = goldAt(o); if (a !== null && b !== null) s.lane = clamp((a - b) / 1500, -2, 2);
    } else {
      // Sin rival de rol: se compara contra la media del lobby.
      const z = (f: (x: MatchDetailPlayer) => number) => zScores(ps.map(f))[i];
      s.dmg = z((x) => x.damageToChampions / Math.max(1, sum(team(x.teamId), (y) => y.damageToChampions))); s.cs = z((x) => x.csPerMin); s.vision = z((x) => x.visionScore / min);
    }
    return s;
  });

  const scored = ps.map((p, i) => {
    const w = WEIGHTS[p.role ?? ''] ?? DEFAULT_W;
    const wsum = FEATURES.reduce((a, f) => a + w[f], 0) || 1;
    const contributions = FEATURES.map((f) => ({ feature: f, value: (w[f] / wsum) * raw[i][f] }));
    const total = contributions.reduce((a, c) => a + c.value, 0) + (p.win ? WIN_BONUS : 0);
    const sorted = [...contributions].filter((c) => w[c.feature] >= 0.04).sort((a, b) => b.value - a.value);
    return { p, total, contributions, strengths: sorted.filter((c) => c.value > 0.08).slice(0, 2).map((c) => c.feature), weaknesses: sorted.filter((c) => c.value < -0.08).slice(-1).map((c) => c.feature) };
  }).sort((a, b) => b.total - a.total);

  const mvp = scored.find((x) => x.p.win)?.p.participantId; const ace = scored.find((x) => !x.p.win)?.p.participantId;
  return scored.map((x, i) => ({
    participantId: x.p.participantId, rank: i + 1, win: x.p.win,
    score: Math.round(clamp(5 + x.total * 4.5, 0, 10) * 10) / 10,
    badge: x.p.participantId === mvp ? 'MVP' : x.p.participantId === ace ? 'ACE' : null,
    contributions: x.contributions, strengths: x.strengths, weaknesses: x.weaknesses,
  }));
}
