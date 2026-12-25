import assert from 'node:assert/strict';
import { modeAlpha, modeEngineOptions, normalizeRecommendMode, reorderByRoleWinrate } from '../src/companion/recommendMode';
import { DEFAULT_OVERLAY_SETTINGS, normalizeOverlaySettings } from '../src/companion/overlaySettings';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { DEMO_SESSION } from '../src/companion/demoSession';
import { mapLcuSession } from '../src/companion/lcuMapper';

const role = 'MID' as const;
const edges: Record<string, number | null> = { A: 0.02, B: -0.03, C: null, D: 0.05, E: 0.0 };
const edgeOf = (id: string) => edges[id] ?? null;
const recs = ['A', 'B', 'C', 'D', 'E'].map((championId) => ({ championId }));

// 1) alpha=0 devuelve el mismo orden (nueva copia) y no depende de datos
assert.deepEqual(reorderByRoleWinrate(recs, role, 0, edgeOf).map((r) => r.championId), ['A', 'B', 'C', 'D', 'E']);
// 2) alpha=1 ordena por ventaja de winrate; sin muestra (null) cuenta como 0 y desempata por el orden del motor
assert.deepEqual(reorderByRoleWinrate(recs, role, 1, edgeOf).map((r) => r.championId), ['D', 'A', 'C', 'E', 'B']);
// 3) híbrido: no pierde ni duplica candidatos, es determinista y no muta la entrada
const h1 = reorderByRoleWinrate(recs, role, 0.5, edgeOf).map((r) => r.championId);
const h2 = reorderByRoleWinrate(recs, role, 0.5, edgeOf).map((r) => r.championId);
assert.deepEqual(h1, h2); assert.deepEqual([...h1].sort(), ['A', 'B', 'C', 'D', 'E']);
assert.deepEqual(recs.map((r) => r.championId), ['A', 'B', 'C', 'D', 'E']);
// 4) sin ningún dato de winrate el orden del motor se conserva (nadie sube por azar)
assert.deepEqual(reorderByRoleWinrate(recs, role, 0.75, () => null).map((r) => r.championId), ['A', 'B', 'C', 'D', 'E']);
// 5) ajustes: default 'engine', normalización estricta
assert.equal(DEFAULT_OVERLAY_SETTINGS.recommendMode, 'hybrid', 'default: híbrido (única opción con evidencia)');
assert.equal(normalizeOverlaySettings({ recommendMode: 'basura' }).recommendMode, 'hybrid');
assert.equal(normalizeOverlaySettings({}).recommendMode, 'hybrid', 'ajustes viejos sin el campo → default');
assert.equal(normalizeOverlaySettings({ recommendMode: 'engine' }).recommendMode, 'hybrid', 'modelo único: el usuario no puede elegir otro modo');
assert.equal(normalizeOverlaySettings({ recommendMode: 'evidence', sort: 'lane', hideUnknown: true }).recommendMode, 'hybrid', 'ajustes viejos con modo experimental se ignoran');
assert.equal(normalizeOverlaySettings({ sort: 'lane', hideUnknown: true, showWinProbRange: true }).sort, 'total');
assert.equal(normalizeOverlaySettings({ recommendMode: 'hybrid' }).recommendMode, 'hybrid');
assert.equal(normalizeRecommendMode(undefined), 'hybrid');
assert.equal(modeAlpha('engine'), 0); assert.equal(modeAlpha('hybrid'), 0.75); assert.equal(modeAlpha('winrate'), 1);
assert.deepEqual(modeEngineOptions('engine'), { maxPickRecs: 24 });

// 6) integración real con el motor: engine = idéntico a hoy; híbrido/winrate = mismo conjunto de candidatos viables, sin perder ninguno
async function main() {
  const champions = OFFICIAL_173_CHAMPIONS;
  const st = mapLcuSession(DEMO_SESSION) as unknown as { draft: never; myRole: typeof role; mySide: 'BLUE' | 'RED' };
  const base = getBuilderRecommendationsDeterministic(st.draft, st.myRole, champions, undefined, st.mySide, modeEngineOptions('engine')).recommendations;
  const asEngine = reorderByRoleWinrate(base, st.myRole, modeAlpha('engine')).map((r) => r.championId);
  assert.deepEqual(asEngine, base.map((r) => r.championId), 'modo engine: orden idéntico');
  const t0 = Date.now();
  const full = getBuilderRecommendationsDeterministic(st.draft, st.myRole, champions, undefined, st.mySide, modeEngineOptions('hybrid')).recommendations;
  const ms = Date.now() - t0;
  const hy = reorderByRoleWinrate(full, st.myRole, modeAlpha('hybrid')).map((r) => r.championId);
  const wr = reorderByRoleWinrate(full, st.myRole, modeAlpha('winrate')).map((r) => r.championId);
  assert.equal(new Set(hy).size, full.length); assert.equal(new Set(wr).size, full.length);
  assert.deepEqual([...hy].sort(), full.map((r) => r.championId).sort());
  assert.ok(full.length > base.length, 'el pool completo trae más candidatos que el top 24');
  assert.ok(ms < 2000, `latencia modo híbrido razonable (${ms} ms)`);
  // compWeight: undefined / 1 / {ROL:1} = bit-idéntico; 0 cambia puntajes pero no pierde candidatos y sigue determinista
  // Draft más completo (composición ≠ neutra) para que compWeight tenga efecto observable
  const fullDraft = JSON.parse(JSON.stringify(st.draft)) as { bluePicks: { championId: string }[]; redPicks: { championId: string }[] };
  ['Garen', 'LeeSin', 'Ahri', '', 'Lulu'].forEach((c, i) => { fullDraft.bluePicks[i].championId = c; });
  ['Darius', 'Viego', 'Zed', 'Ezreal', 'Thresh'].forEach((c, i) => { fullDraft.redPicks[i].championId = c; });
  const withCw = (cw: unknown) => getBuilderRecommendationsDeterministic(fullDraft as never, st.myRole, champions, undefined, st.mySide, { maxPickRecs: 24, ...(cw === undefined ? {} : { compWeight: cw }) } as never).recommendations;
  const j = (x: unknown) => JSON.stringify(x);
  assert.equal(j(withCw(1)), j(withCw(undefined)), 'compWeight=1 idéntico');
  assert.equal(j(withCw({ [st.myRole]: 1 })), j(withCw(undefined)), 'compWeight por rol =1 idéntico');
  const c0a = withCw(0); const c0b = withCw(0);
  assert.equal(j(c0a), j(c0b), 'determinista');
  assert.notEqual(j(c0a.map((r) => (r as { scoreBreakdown?: { sortScore: number } }).scoreBreakdown?.sortScore)), j(withCw(undefined).map((r) => (r as { scoreBreakdown?: { sortScore: number } }).scoreBreakdown?.sortScore)), 'compWeight=0 sí cambia el sortScore (la opción está conectada)');
  assert.ok(c0a.length > 0 && c0a.every((r) => Number.isFinite(r.overallScore as number)), 'puntajes finitos');
  console.log(`test_recommend_mode: OK (pool completo=${full.length}, motor=${base.length}, ${ms} ms)`);
}
main().catch((e) => { console.error(e); process.exit(1); });
