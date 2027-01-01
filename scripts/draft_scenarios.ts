/**
 * Batería de escenarios sobre drafts REALES (exploratoria; NO es validación de win rate).
 * Para cada draft real y rol del equipo azul, el slot objetivo queda vacío y el resto del draft es contexto.
 * Compara el ranking visible heredado (motor + reorden por win rate de rol) con v2 competitivo + capa de contexto.
 * Uso: npx tsx scripts/draft_scenarios.ts [--write] [--assert]
 *   --write  escribe docs/research/draft_scenarios_report.json y docs/research/adversarial_cases.json
 *   --assert falla ante violaciones de CONTRATOS (duplicados, no disponibles, etiquetas de viabilidad faltantes, determinismo).
 */
import fs from 'node:fs';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { DEFAULT_EDGE_SHRINK_K, modeAlpha, modeEngineOptions, reorderByRoleWinrate, DEFAULT_RECOMMEND_MODE } from '../src/companion/recommendMode';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import { loadLadderRelations } from '../src/utils/ladderRelations';
import { availableCandidateIds, createViabilityShrinkageEstimator, ladderEvidenceRows, ladderEvidenceSource, rankRecommendations } from '../src/recommend';
import { draftContextSignal, type ContextRole } from '../src/recommend/draftContext';
import type { DraftState, Role } from '../src/types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const args = new Set(process.argv.slice(2));
const champs = OFFICIAL_173_CHAMPIONS;
const allIds = champs.map((c) => c.id);
const dmg = (id: string) => getChampionCapabilities(id).damageProfile.primaryStyle as string;
const estimator = createViabilityShrinkageEstimator({ rows: ladderEvidenceRows() });
const drafts = (JSON.parse(fs.readFileSync('src/data/ladderDrafts.json', 'utf8')) as { drafts: { b: string[]; r: string[]; w: string }[] }).drafts;

interface Case { id: string; scenario: string; role: Role; allies: string[]; enemies: string[]; expected: string; legacyTop5: string[]; v2Top5: string[]; legacyOk: boolean; v2Ok: boolean; justification: string; evidenceSource: string }
const adversarial: Case[] = [];
const stats: Record<string, { n: number; legacyOk: number; v2Ok: number }> = {};
const quality: { win: number; v2Pct: number; legacyHit10: number; legacyRankPct: number | null }[] = [];
const contract = { dupes: 0, unavailable: 0, nonEstimatedInTop10: 0, unflaggedExperimental: 0, nondeterministic: 0, ranks: 0 };

function stateFor(role: Role, allies: (string | null)[], enemies: string[]): DraftState {
  const mk = (ids: (string | null)[], skip?: number) => ROLES.map((r, i) => ({ championId: i === skip ? null : ids[i] ?? null, role: r, isAssigned: true }));
  return { bluePicks: mk(allies, ROLES.indexOf(role)), redPicks: mk(enemies.concat([null, null, null, null, null]).slice(0, 5)), blueBans: [], redBans: [], turnIndex: 18, playerSide: 'BLUE' } as unknown as DraftState;
}
function legacyTop(draft: DraftState, role: Role, k: number): string[] {
  const eng = getBuilderRecommendationsDeterministic(draft, role, champs, undefined, 'BLUE', modeEngineOptions(DEFAULT_RECOMMEND_MODE)).recommendations;
  return reorderByRoleWinrate(eng, role, modeAlpha(DEFAULT_RECOMMEND_MODE), undefined, DEFAULT_EDGE_SHRINK_K).slice(0, k).map((r) => r.championId);
}
function v2Items(draft: DraftState, role: Role, k: number) {
  return rankRecommendations({ view: 'competitive', role, candidateIds: availableCandidateIds(draft, allIds), evidence: ladderEvidenceSource, estimator, personalization: null, profile: null, limit: k });
}
function record(scn: string, ok: { legacy: boolean; v2: boolean }, c: Omit<Case, 'scenario' | 'legacyOk' | 'v2Ok'>) {
  const s = (stats[scn] ??= { n: 0, legacyOk: 0, v2Ok: 0 });
  s.n++; if (ok.legacy) s.legacyOk++; if (ok.v2) s.v2Ok++;
  if ((!ok.legacy || !ok.v2) && adversarial.filter((x) => x.scenario === scn).length < 6) adversarial.push({ ...c, scenario: scn, legacyOk: ok.legacy, v2Ok: ok.v2 });
}

(async () => {
  await loadLadderRelations();
  const sample = drafts.slice(0, Number((process.argv.find((a) => a.startsWith('--n=')) ?? '--n=60').split('=')[1]));
  for (const [di, d] of sample.entries()) {
    for (const [ri, role] of ROLES.entries()) {
      const allies = d.b.map((x, i) => (i === ri ? null : x));
      const alliesIds = allies.filter((x): x is string => !!x);
      const enemies = d.r;
      const full = stateFor(role, allies, enemies);
      const base = { id: `d${di}-${role}`, role, allies: alliesIds, enemies, evidenceSource: 'ladderDrafts.json (draft real; exploratorio)' };
      const v2 = v2Items(full, role, 10);
      const lg = legacyTop(full, role, 10);

      // --- Calidad (proxy exploratorio): ¿dónde cae el pick REAL del azul en cada ranking, según ganó o perdió? ---
      const actual = d.b[ri];
      const v2Full = v2Items(stateFor(role, allies.map((x, i) => (i === ri ? null : x)).concat([]), enemies.slice(0, 0)), role, 200).map((x) => x.championId);
      const idx = v2Full.indexOf(actual);
      if (idx >= 0) quality.push({ win: d.w === 'B' ? 1 : 0, v2Pct: 1 - idx / v2Full.length, legacyHit10: lg.includes(actual) ? 1 : 0, legacyRankPct: null });

      // --- Contratos (aplican a ambos sistemas) ---
      const taken = new Set([...alliesIds, ...enemies]);
      for (const id of lg) if (taken.has(id)) contract.unavailable++;
      if (new Set(lg).size !== lg.length) contract.dupes++;
      for (const it of v2) {
        contract.ranks++;
        if (taken.has(it.championId)) contract.unavailable++;
        if (it.estimate.state !== 'ESTIMATED') contract.nonEstimatedInTop10++;
        const v = it.estimate.viability;
        if (v && v.ownShare !== null && v.ownShare < 0.05 && v.convention !== 'EXPERIMENTAL' && v.convention !== 'OCCASIONAL') contract.unflaggedExperimental++;
      }
      if (JSON.stringify(v2.map((x) => x.championId)) !== JSON.stringify(v2Items(full, role, 10).map((x) => x.championId))) contract.nondeterministic++;

      // --- Escenarios de composición (propiedades, no posiciones) ---
      const styles = alliesIds.map(dmg);
      const phys = styles.filter((s) => s === 'PHYSICAL').length, mag = styles.filter((s) => s === 'MAGIC').length;
      const top5L = lg.slice(0, 5), top5V = v2.slice(0, 5).map((x) => x.championId);
      const hasStyle = (ids: string[], f: (s: string) => boolean) => ids.some((id) => f(dmg(id)));
      if (phys >= 3) record('ALLIES_TOO_MUCH_AD', { legacy: hasStyle(top5L, (s) => s !== 'PHYSICAL'), v2: hasStyle(top5V, (s) => s !== 'PHYSICAL') },
        { ...base, expected: 'top-5 incluye al menos una opción que NO sea de daño físico primario (diversificar daño)', legacyTop5: top5L, v2Top5: top5V, justification: 'Equipo aliado con ≥3 de 4 picks de daño físico: el rival puede stackear armadura.' });
      if (mag >= 3) record('ALLIES_TOO_MUCH_AP', { legacy: hasStyle(top5L, (s) => s !== 'MAGIC'), v2: hasStyle(top5V, (s) => s !== 'MAGIC') },
        { ...base, expected: 'top-5 incluye al menos una opción que NO sea de daño mágico primario', legacyTop5: top5L, v2Top5: top5V, justification: 'Equipo aliado con ≥3 de 4 picks mágicos.' });
      const tankish = (id: string) => getChampionCapabilities(id).utility.inflatedResistancesTank;
      if (!alliesIds.some(tankish)) record('ALLIES_NO_FRONTLINE', { legacy: top5L.some(tankish), v2: top5V.some(tankish) },
        { ...base, expected: 'top-5 incluye al menos una opción de frontline (tanque con resistencias infladas) si el rol lo admite', legacyTop5: top5L, v2Top5: top5V, justification: 'Sin tanques entre los aliados. Propiedad relevante solo para TOP/JUNGLE/SUPPORT.' });
      const ctxOnly = v2.slice(0, 10).map((it) => draftContextSignal(it.championId, role as ContextRole, enemies.map((e) => ({ championId: e })), []));
      record('ENEMIES_CONTEXT_COVERAGE', { legacy: true, v2: ctxOnly.some((c) => c.state === 'ESTIMATED') },
        { ...base, expected: 'al menos un pick del top-10 competitivo tiene evidencia de cruce con los rivales (si no, se comunica "sin datos")', legacyTop5: top5L, v2Top5: top5V, justification: 'Contexto de counters; desconocido se comunica explícitamente, no se oculta ni se codifica como neutro.' });
      record('EMPTY_DRAFT_VIABLE_TOP10', { legacy: true, v2: v2Items(stateFor(role, [], []), role, 10).every((x) => x.estimate.state === 'ESTIMATED') },
        { ...base, expected: 'con el draft vacío, todo el top-10 competitivo está ESTIMADO (sin evidencia insuficiente)', legacyTop5: top5L, v2Top5: top5V, justification: 'Ninguna restricción de draft: el ranking depende solo de evidencia competitiva.' });
    }
  }

  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const boot = (xs: number[], ys: number[]) => { let seed = 12345; const r = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; const ds: number[] = []; for (let b = 0; b < 400; b++) { const a = xs.map(() => xs[Math.floor(r() * xs.length)]), c = ys.map(() => ys[Math.floor(r() * ys.length)]); ds.push(mean(a) - mean(c)); } ds.sort((p, q) => p - q); return [+ds[10].toFixed(4), +ds[389].toFixed(4)]; };
  const W = quality.filter((q) => q.win), Lz = quality.filter((q) => !q.win);
  const qualityReport = { note: 'Proxy exploratorio y EN MUESTRA (los drafts forman parte de los agregados): percentil del pick real del equipo azul en el ranking competitivo v2 (1 = primero) y acierto en el top-10 legacy, ganadores vs perdedores. No es validación predictiva.', slots: quality.length, winners: W.length, losers: Lz.length, v2PercentileWinners: +mean(W.map((q) => q.v2Pct)).toFixed(4), v2PercentileLosers: +mean(Lz.map((q) => q.v2Pct)).toFixed(4), v2PercentileDiffCI95: boot(W.map((q) => q.v2Pct), Lz.map((q) => q.v2Pct)), legacyHit10Winners: +mean(W.map((q) => q.legacyHit10)).toFixed(4), legacyHit10Losers: +mean(Lz.map((q) => q.legacyHit10)).toFixed(4), legacyHit10DiffCI95: boot(W.map((q) => q.legacyHit10), Lz.map((q) => q.legacyHit10)) };
  const report = { quality: qualityReport, generatedFrom: 'src/data/ladderDrafts.json (exploratorio, sin pick order ni bans)', drafts: sample.length, contract, scenarios: Object.fromEntries(Object.entries(stats).map(([k, s]) => [k, { n: s.n, legacyRate: +(s.legacyOk / s.n).toFixed(3), v2Rate: +(s.v2Ok / s.n).toFixed(3) }])) };
  console.log(JSON.stringify(report, null, 1));
  if (args.has('--write')) {
    fs.writeFileSync('docs/research/draft_scenarios_report.json', JSON.stringify(report, null, 1) + '\n');
    fs.writeFileSync('docs/research/adversarial_cases.json', JSON.stringify({ note: 'Casos donde al menos un sistema incumple la propiedad esperada. Las pruebas verifican PROPIEDADES/CONTRATOS, no posiciones de campeones concretos. Datos reales exploratorios; no validan win rate.', cases: adversarial }, null, 1) + '\n');
  }
  if (args.has('--assert')) {
    const bad = contract.dupes + contract.unavailable + contract.nonEstimatedInTop10 + contract.unflaggedExperimental + contract.nondeterministic;
    if (bad > 0) { console.error('draft_scenarios: violaciones de contrato', contract); process.exit(1); }
    console.log('draft_scenarios --assert: OK');
  }
})();
