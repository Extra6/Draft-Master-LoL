/**
 * Contrato de la arquitectura de recomendaciones v2 (src/recommend/*): propiedades, no reproducción de la implementación.
 * Cubre: independencia del perfil, ausencia de historial, separación familiaridad/rendimiento, off-role, evidencia insuficiente,
 * búsqueda explícita, determinismo, permutaciones, datos malformados, modo sombra y valores por defecto (heredado intacto).
 */
import assert from 'node:assert/strict';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { DEMO_SESSION, DEMO_PROFILE_RAW } from '../src/companion/demoSession';
import { mapLcuSession } from '../src/companion/lcuMapper';
import { buildPlayerProfile, EMPTY_PROFILE, type ChampionComfort, type PlayerProfile } from '../src/companion/playerProfile';
import { DEFAULT_OVERLAY_SETTINGS, normalizeOverlaySettings } from '../src/companion/overlaySettings';
import { ladderChampionEdgeWithShrink } from '../src/companion/recommendMode';
import { ladderChampionStats } from '../src/utils/ladderMeta';
import { availableCandidateIds } from '../src/recommend/candidates';
import { compareCompetitive, rankRecommendations } from '../src/recommend/orchestrator';
import { createShrunkRoleWinrateEstimator } from '../src/recommend/competitiveEstimator';
import { createPersonalizationProvider, familiarityOf, performanceOf } from '../src/recommend/personalization';
import { ladderEvidenceSource } from '../src/recommend/ladderEvidence';
import { buildShadowReport, clearShadowLog, getShadowLog, recordShadowReport } from '../src/recommend/shadow';
import type { CompetitiveEstimate, EvidenceSource, RankedItem, RoleEvidence } from '../src/recommend/types';
import type { DraftState, Role } from '../src/types';

const estimator = createShrunkRoleWinrateEstimator();
const provider = createPersonalizationProvider();
const ROLE: Role = 'ADC';

// ---------- utilidades ----------
let seed = 20261229;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const shuffle = <T,>(a: readonly T[]): T[] => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const fixture = (rows: Record<string, [number, number]>): EvidenceSource => ({
  id: 'fixture',
  roleEvidence: (id, role) => (rows[id] ? { championId: id, role, games: rows[id][0], wins: rows[id][1] } : null),
});
const comfort = (id: string, over: Partial<ChampionComfort> = {}): ChampionComfort => ({
  championId: id, level: 0, points: 0, daysSincePlayed: null, recentGames: 0, recentWins: 0, recentWinRate: null, comfort: 'NONE', score: 0, ...over,
});
const profileOf = (...cs: ChampionComfort[]): PlayerProfile => ({ champions: Object.fromEntries(cs.map((c) => [c.championId, c])), recent: [], preferredRoles: [], hasData: true });
const order = (items: readonly RankedItem[]) => items.map((i) => i.championId);
const rank = (over: Partial<Parameters<typeof rankRecommendations>[0]> & { evidence: EvidenceSource; candidateIds: readonly string[] }) =>
  rankRecommendations({ view: 'competitive', role: ROLE, estimator, personalization: provider, ...over });

const evidence = fixture({ A: [3000, 1600], B: [3000, 1500], C: [1000, 540], D: [200, 120], E: [10, 9], F: [5000, 2400], G: [400, 200] });
const ids = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

// ---------- 1. ranking competitivo idéntico con y sin perfil; no depende de maestría ----------
{
  const base = order(rank({ evidence, candidateIds: ids }));
  const heavy = profileOf(comfort('F', { points: 900000, level: 7, recentGames: 20 }), comfort('H', { points: 500000, level: 7 }), comfort('E', { points: 1, level: 1 }));
  assert.deepEqual(order(rank({ evidence, candidateIds: ids, profile: heavy })), base, 'con perfil = sin perfil');
  assert.deepEqual(order(rank({ evidence, candidateIds: ids, profile: EMPTY_PROFILE })), base);
  for (let t = 0; t < 40; t++) {
    const p = profileOf(...ids.map((id) => comfort(id, { points: Math.floor(rnd() * 1e6), level: Math.floor(rnd() * 8), recentGames: Math.floor(rnd() * 30), recentWins: 0, daysSincePlayed: rnd() < 0.3 ? null : Math.floor(rnd() * 400) })));
    assert.deepEqual(order(rank({ evidence, candidateIds: ids, profile: p })), base, 'cambiar puntos/nivel/recencia no altera el ranking competitivo');
    assert.deepEqual(order(rank({ view: 'personalized', evidence, candidateIds: ids, profile: p })), base, 'la vista personalizada conserva el orden competitivo');
  }
  // la vista competitiva nunca calcula señales personales
  assert.ok(rank({ evidence, candidateIds: ids, profile: heavy }).every((i) => i.personal === null));
}

// ---------- 2. ausencia de historial: no penaliza ----------
{
  const noHist = rank({ view: 'personalized', evidence, candidateIds: ids, profile: EMPTY_PROFILE });
  assert.deepEqual(order(noHist), order(rank({ evidence, candidateIds: ids })));
  for (const it of noHist) {
    assert.equal(it.personal?.familiarity.state, 'UNKNOWN');
    assert.equal(it.personal?.performance.state, 'UNKNOWN');
    assert.equal(it.personal?.performance.residualPp, null);
  }
  // tener historial en un campeón no mueve a los demás respecto del caso sin historial
  const withOne = rank({ view: 'personalized', evidence, candidateIds: ids, profile: profileOf(comfort('B', { points: 200000, level: 7, recentGames: 10 })) });
  assert.deepEqual(order(withOne), order(noHist));
  for (const it of withOne) if (it.championId !== 'B') assert.equal(it.personal?.familiarity.state, 'UNKNOWN');
  // el contrato no expone ningún bonus (ni negativo ni positivo)
  for (const it of withOne) assert.ok(!('bonus' in (it as object)) && !('bonus' in (it.personal ?? {})));
}

// ---------- 3. familiaridad ≠ rendimiento ----------
{
  const base = comfort('A', { points: 120000, level: 6, recentGames: 5, recentWins: 5, daysSincePlayed: 2, byRole: { ADC: { games: 10, wins: 5, winRate: 0.5, weightedGames: 10, weightedWins: 5 } } });
  const moreWins = comfort('A', { ...base, recentWins: 0, byRole: { ADC: { games: 10, wins: 0, winRate: 0, weightedGames: 10, weightedWins: 0 } } });
  assert.deepEqual(familiarityOf(base), familiarityOf(moreWins), 'la familiaridad no mira resultados');
  const est = estimator.estimate('A', ROLE, { championId: 'A', role: ROLE, games: 3000, wins: 1600 });
  const morePoints = comfort('A', { ...base, points: 900000, level: 7 });
  assert.deepEqual(performanceOf(base, ROLE, est), performanceOf(morePoints, ROLE, est), 'el rendimiento no mira maestría');
  // rendimiento sólo del rol pedido: sin datos del rol ⇒ desconocido aunque haya maestría y partidas en otro rol
  const otherRole = comfort('A', { points: 500000, level: 7, byRole: { MID: { games: 30, wins: 25, winRate: 0.83, weightedGames: 30, weightedWins: 25 } } });
  assert.equal(performanceOf(otherRole, ROLE, est).state, 'UNKNOWN');
  assert.equal(performanceOf(otherRole, ROLE, est).residualPp, null);
}

// ---------- 4. rendimiento negativo no se esconde tras maestría alta ----------
{
  const bad = comfort('A', { points: 400000, level: 7, recentGames: 12, recentWins: 3, daysSincePlayed: 1, byRole: { ADC: { games: 30, wins: 9, winRate: 0.3, weightedGames: 30, weightedWins: 9 } } });
  const items = rank({ view: 'personalized', evidence, candidateIds: ids, profile: profileOf(bad) });
  const a = items.find((i) => i.championId === 'A')!;
  assert.equal(a.personal?.familiarity.state, 'HIGH');
  assert.equal(a.personal?.performance.state, 'KNOWN');
  assert.ok((a.personal?.performance.residualPp ?? 0) < -5, `residuo negativo visible (${a.personal?.performance.residualPp})`);
  // sube con mejores resultados, monótono en victorias
  const mk = (w: number) => performanceOf(comfort('A', { byRole: { ADC: { games: 30, wins: w, winRate: w / 30, weightedGames: 30, weightedWins: w } } }), ROLE, a.estimate).residualPp as number;
  assert.ok(mk(5) < mk(15) && mk(15) < mk(25));
  // sin estimación competitiva no hay residuo inventado
  const noRef = performanceOf(bad, ROLE, estimator.estimate('E', ROLE, { championId: 'E', role: ROLE, games: 5, wins: 4 }));
  assert.equal(noRef.state, 'NO_REFERENCE'); assert.equal(noRef.residualPp, null);
}

// ---------- 5. off-role con evidencia participa (sin filtros estáticos por rol/meta) ----------
{
  const items = rank({ evidence: fixture({ MAGE_OFFROLE: [2500, 1350], ADC_CLASSIC: [5000, 2400], ADC_OTHER: [3000, 1500] }), candidateIds: ['MAGE_OFFROLE', 'ADC_CLASSIC', 'ADC_OTHER'] });
  assert.equal(items[0].championId, 'MAGE_OFFROLE');
  assert.ok(items.every((i) => i.estimate.state === 'ESTIMATED'));
  // con datos reales: todo campeón con evidencia en el rol queda ESTIMATED, sin importar su rol habitual
  const all = OFFICIAL_173_CHAMPIONS.map((c) => c.id);
  const real = rankRecommendations({ view: 'competitive', role: ROLE, candidateIds: all, evidence: ladderEvidenceSource, estimator });
  const withData = all.filter((id) => ladderChampionStats(id, ROLE) !== null);
  assert.ok(withData.length >= 60, `hay evidencia real para muchos campeones en ADC (${withData.length})`);
  for (const id of withData) assert.equal(real.find((i) => i.championId === id)?.estimate.state, 'ESTIMATED', id);
  assert.equal(real.length, all.length, 'ningún campeón se excluye de la lista completa');
}

// ---------- 6. evidencia insuficiente: sin confianza ficticia ----------
{
  const items = rank({ evidence, candidateIds: ids });
  const e = items.find((i) => i.championId === 'E')!, h = items.find((i) => i.championId === 'H')!;
  assert.equal(e.estimate.state, 'INSUFFICIENT'); assert.equal(e.estimate.mean, null); assert.equal(e.estimate.band, null);
  assert.equal(e.estimate.games, 10);
  assert.equal(h.estimate.state, 'NO_DATA'); assert.equal(h.estimate.mean, null);
  const lastEstimated = Math.max(...items.filter((i) => i.estimate.state === 'ESTIMATED').map((i) => i.position));
  assert.ok(e.position > lastEstimated && h.position > lastEstimated, 'sin estimación van después, sin puntaje neutro');
  assert.ok(e.position < h.position, 'insuficiente (con algún dato) antes que sin datos');
  // el volumen bajo se marca como tal y no iguala a uno robusto
  assert.equal(items.find((i) => i.championId === 'D')!.estimate.band, 'LOW');
  assert.equal(items.find((i) => i.championId === 'F')!.estimate.band, 'ROBUST');
  // el estimador no ofrece intervalos ni N efectivo
  for (const i of items) for (const k of ['lo80', 'hi80', 'ci', 'interval', 'effectiveGames']) assert.ok(!(k in i.estimate), k);
  // la media estimada es una contracción: queda entre el winrate observado y la media previa
  const d = items.find((i) => i.championId === 'D')!.estimate;
  assert.ok((d.mean as number) > 0.5 && (d.mean as number) < 120 / 200);
}

// ---------- 7. búsqueda explícita ----------
{
  const items = rank({ evidence, candidateIds: ids, limit: 2, pinnedIds: ['E', 'H'] });
  assert.deepEqual(order(items.filter((i) => !i.pinned)), order(rank({ evidence, candidateIds: ids })).slice(0, 2));
  const pinned = items.filter((i) => i.pinned);
  assert.deepEqual(pinned.map((i) => i.championId).sort(), ['E', 'H']);
  for (const p of pinned) assert.equal(p.position, order(rank({ evidence, candidateIds: ids })).indexOf(p.championId) + 1, 'conserva su posición real');
  // un fijado que no estaba entre los candidatos igual aparece
  assert.ok(rank({ evidence, candidateIds: ['A'], pinnedIds: ['E'] }).some((i) => i.championId === 'E'));
}

// ---------- 8. determinismo y permutaciones ----------
{
  const tied = fixture({ T1: [1000, 500], T2: [1000, 500], T3: [1000, 500], T4: [1000, 500], A: [3000, 1600], B: [3000, 1500] });
  const tids = ['T1', 'T2', 'T3', 'T4', 'A', 'B', 'X'];
  const ref = rank({ evidence: tied, candidateIds: tids });
  assert.deepEqual(rank({ evidence: tied, candidateIds: tids }), ref, 'mismas entradas, mismas salidas');
  for (let t = 0; t < 50; t++) assert.deepEqual(rank({ evidence: tied, candidateIds: shuffle(tids) }), ref, 'la permutación no altera el resultado');
  assert.deepEqual(order(ref).slice(2, 6), ['T1', 'T2', 'T3', 'T4'], 'empates por partidas y luego por id');
  // el caché no cambia el resultado
  const cache = new Map<string, CompetitiveEstimate>();
  assert.deepEqual(rank({ evidence: tied, candidateIds: tids, cache }), ref);
  assert.deepEqual(rank({ evidence: tied, candidateIds: tids, cache }), ref);
  // orden total: antisimetría y transitividad
  const es = tids.map((id) => estimator.estimate(id, ROLE, tied.roleEvidence(id, ROLE)));
  for (const a of es) for (const b of es) assert.ok(Math.sign(compareCompetitive(a, b)) === -Math.sign(compareCompetitive(b, a)), 'antisimetría');
  const sorted = [...es].sort(compareCompetitive);
  for (let i = 0; i < sorted.length - 1; i++) assert.ok(compareCompetitive(sorted[i], sorted[i + 1]) <= 0);
}

// ---------- 9. propiedades del estimador ----------
{
  const m = (g: number, w: number) => estimator.estimate('X', ROLE, { championId: 'X', role: ROLE, games: g, wins: w }).mean as number;
  for (let t = 0; t < 200; t++) {
    const g = 20 + Math.floor(rnd() * 20000), w = Math.floor(rnd() * g);
    assert.ok(m(g, w) >= 0 && m(g, w) <= 1);
    assert.ok(m(g, Math.min(g, w + 1)) >= m(g, w), 'más victorias nunca baja la estimación');
    // contracción: nunca más extrema que el winrate observado
    const obs = w / g; const est = m(g, w);
    assert.ok(Math.abs(est - 0.5) <= Math.abs(obs - 0.5) + 1e-12);
  }
  // mismo winrate observado: más partidas acerca la estimación al observado (no es una regla "más partidas siempre gana")
  assert.ok(m(10000, 5500) > m(100, 55) && m(10000, 4500) < m(100, 45));
  // con evidencia fuerte, un campeón con pocas partidas puede superar a uno con muchas si su winrate es claramente mayor
  assert.ok(m(400, 260) > m(10000, 5200));
}

// ---------- 10. la base provisional coincide con la contracción heredada documentada ----------
{
  let compared = 0;
  for (const c of OFFICIAL_173_CHAMPIONS) {
    const s = ladderChampionStats(c.id, ROLE);
    if (!s || s.games < 30) continue;
    const legacy = ladderChampionEdgeWithShrink(c.id, ROLE, 100)!;
    const v2 = estimator.estimate(c.id, ROLE, ladderEvidenceSource.roleEvidence(c.id, ROLE)).mean as number;
    assert.ok(Math.abs(v2 - 0.5 - legacy) < 1e-12, c.id);
    compared++;
  }
  assert.ok(compared >= 50, `comparados ${compared}`);
}

// ---------- 11. datos faltantes y malformados ----------
{
  const bad: EvidenceSource = {
    id: 'bad',
    roleEvidence(id): RoleEvidence | null {
      switch (id) {
        case 'NAN': return { championId: id, role: ROLE, games: NaN, wins: 1 };
        case 'NEG': return { championId: id, role: ROLE, games: -5, wins: 0 };
        case 'WINS>G': return { championId: id, role: ROLE, games: 100, wins: 150 };
        case 'INF': return { championId: id, role: ROLE, games: Infinity, wins: 1 };
        case 'STR': return { championId: id, role: ROLE, games: '500' as unknown as number, wins: 250 as number };
        case 'THROW': throw new Error('fuente caída');
        case 'OK': return { championId: id, role: ROLE, games: 1000, wins: 520 };
        default: return null;
      }
    },
  };
  const cand = ['NAN', 'NEG', 'WINS>G', 'INF', 'STR', 'THROW', 'OK', 'MISSING', '', null as unknown as string, undefined as unknown as string, 42 as unknown as string, 'OK'];
  const items = rank({ evidence: bad, candidateIds: cand });
  assert.equal(items[0].championId, 'OK');
  assert.equal(items.filter((i) => i.championId === 'OK').length, 1, 'sin duplicados');
  assert.ok(items.every((i) => i.championId.length > 0));
  for (const i of items.slice(1)) assert.notEqual(i.estimate.state, 'ESTIMATED', i.championId);
  assert.ok(!items.some((i) => i.estimate.mean !== null && !Number.isFinite(i.estimate.mean)));
  // perfil malformado: no revienta y queda en UNKNOWN
  const junk = { champions: { OK: { championId: 'OK', level: NaN, points: -3, recentGames: 'x', daysSincePlayed: Infinity, byRole: { ADC: { weightedGames: NaN, weightedWins: 'a' } } } }, recent: [], preferredRoles: [], hasData: true } as unknown as PlayerProfile;
  const p = rank({ view: 'personalized', evidence: bad, candidateIds: ['OK'], profile: junk })[0].personal!;
  assert.equal(p.familiarity.state, 'UNKNOWN'); assert.equal(p.performance.state, 'UNKNOWN');
  assert.doesNotThrow(() => rank({ view: 'personalized', evidence: bad, candidateIds: ['OK'], profile: null }));
  assert.doesNotThrow(() => rank({ evidence: bad, candidateIds: undefined as unknown as string[] }));
}

// ---------- 12. candidatos desde el draft ----------
{
  const slot = (championId: string | null) => ({ championId, role: null, isAssigned: false });
  const draft = { bluePicks: [slot('A'), slot(null)], redPicks: [slot('B')], blueBans: ['C', ''], redBans: ['D'], turnIndex: 0, playerSide: 'BLUE', fearlessLockedIds: ['E'] } as unknown as DraftState;
  assert.deepEqual(availableCandidateIds(draft, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'F']), ['F', 'G']);
  const demo = mapLcuSession(DEMO_SESSION, new Map());
  const av = availableCandidateIds(demo.draft, OFFICIAL_173_CHAMPIONS.map((c) => c.id));
  assert.ok(av.length > 140 && av.length < 173, 'solo se quitan los ya elegidos/baneados');
}

// ---------- 13. integración con el perfil demo ----------
{
  const keyMap = new Map<number, string>(OFFICIAL_173_CHAMPIONS.filter((c) => typeof (c as { key?: string }).key === 'string').map((c) => [Number((c as { key?: string }).key), c.id] as [number, string]));
  const profile = buildPlayerProfile(DEMO_PROFILE_RAW, keyMap.size ? keyMap : undefined);
  const demo = mapLcuSession(DEMO_SESSION, keyMap);
  const role = demo.myRole as Role;
  const cands = availableCandidateIds(demo.draft, OFFICIAL_173_CHAMPIONS.map((c) => c.id));
  const base = { role, candidateIds: cands, evidence: ladderEvidenceSource, estimator, personalization: provider } as const;
  const comp = rankRecommendations({ ...base, view: 'competitive', profile });
  assert.deepEqual(order(comp), order(rankRecommendations({ ...base, view: 'competitive', profile: null })));
  const pers = rankRecommendations({ ...base, view: 'personalized', profile });
  assert.deepEqual(order(pers), order(comp));
  if (profile.hasData) assert.ok(pers.some((i) => i.personal?.familiarity.state !== 'UNKNOWN'), 'el perfil demo aporta familiaridad');
}

// ---------- 14. modo sombra: informe puro, determinista y sin efectos visibles ----------
{
  const deepFreeze = <T,>(o: T): T => { if (o && typeof o === 'object') { Object.freeze(o); for (const v of Object.values(o as object)) deepFreeze(v); } return o; };
  const v2 = deepFreeze(rank({ evidence, candidateIds: ids }));
  const v2np = deepFreeze(rank({ evidence, candidateIds: ids, profile: EMPTY_PROFILE }));
  const legacyVisible = deepFreeze(['B', 'A', 'F', 'G', 'C', 'H', 'D', 'E']);
  const legacyNo = deepFreeze(['A', 'B', 'C', 'F', 'G', 'D', 'H', 'E']);
  const bonus = deepFreeze(new Map([['B', 8.5], ['H', -6]]));
  const r1 = buildShadowReport({ topK: 5, legacyVisible, legacyNoProfile: legacyNo, v2, v2NoProfile: v2np, legacyMasteryBonus: bonus });
  const r2 = buildShadowReport({ topK: 5, legacyVisible, legacyNoProfile: legacyNo, v2, v2NoProfile: v2np, legacyMasteryBonus: bonus });
  assert.deepEqual(r1, r2, 'determinista (y no muta entradas congeladas)');
  assert.equal(r1.profileDependence.v2Identical, true);
  assert.equal(r1.profileDependence.legacyIdenticalTopK, false);
  assert.ok(r1.profileDependence.legacyChangedTopK > 0);
  assert.equal(r1.masteryImpact.find((m) => m.id === 'B')?.bonus, 8.5);
  assert.ok(r1.inversions.discordantPairs > 0 && r1.inversions.discordantPairs <= r1.inversions.totalPairs);
  assert.deepEqual(r1.v2Top, order(v2).slice(0, 5));
  assert.ok(r1.evidence.legacyTopWithoutEstimate.length >= 0);
  // sin PII: solo ids, posiciones y conteos
  const json = JSON.stringify(r1);
  assert.ok(!/puuid|summoner|name/i.test(json));
  // bitácora acotada y sin repetir informes idénticos consecutivos
  clearShadowLog();
  recordShadowReport(r1); recordShadowReport(r1);
  assert.equal(getShadowLog().length, 1);
  for (let i = 0; i < 80; i++) recordShadowReport({ ...r1, topK: 6 + i });
  assert.equal(getShadowLog().length, 50);
  clearShadowLog();
}

// ---------- 15. valores por defecto: el heredado sigue siendo lo visible ----------
{
  assert.equal(DEFAULT_OVERLAY_SETTINGS.recommendArchitecture, 'legacy');
  assert.equal(DEFAULT_OVERLAY_SETTINGS.shadowMode, false);
  assert.equal(DEFAULT_OVERLAY_SETTINGS.recommendView, 'competitive');
  for (const junk of [null, undefined, 5, 'x', {}, { recommendArchitecture: 'nuevo', recommendView: 7, shadowMode: 'sí' }]) {
    const n = normalizeOverlaySettings(junk);
    assert.equal(n.recommendArchitecture, 'legacy'); assert.equal(n.recommendView, 'competitive'); assert.equal(n.shadowMode, false);
    assert.equal(n.masteryWeight, DEFAULT_OVERLAY_SETTINGS.masteryWeight);
  }
  const on = normalizeOverlaySettings({ recommendArchitecture: 'v2', recommendView: 'personalized', shadowMode: true, masteryWeight: 1.5 });
  assert.deepEqual([on.recommendArchitecture, on.recommendView, on.shadowMode, on.masteryWeight], ['v2', 'personalized', true, 1.5]);
  // los demás ajustes siguen fijados al modelo único
  assert.equal(on.recommendMode, DEFAULT_OVERLAY_SETTINGS.recommendMode); assert.equal(on.sort, 'total'); assert.equal(on.hideUnknown, false);
}

console.log('test_recommend_v2: OK');
