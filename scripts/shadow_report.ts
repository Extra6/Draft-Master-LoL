/**
 * Informe de modo sombra reproducible (CLI): compara el ranking visible heredado con v2 sobre el draft demo.
 * Uso: npx tsx scripts/shadow_report.ts [--no-profile] [--top=10]
 * Solo lectura; usa los mismos módulos que el overlay. No guarda ni envía nada.
 */
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { mapLcuSession } from '../src/companion/lcuMapper';
import { DEMO_SESSION, DEMO_PROFILE_RAW } from '../src/companion/demoSession';
import { buildPlayerProfile, personalizeRecommendations, EMPTY_PROFILE } from '../src/companion/playerProfile';
import { DEFAULT_EDGE_SHRINK_K, modeAlpha, modeEngineOptions, reorderByRoleWinrate, DEFAULT_RECOMMEND_MODE } from '../src/companion/recommendMode';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { availableCandidateIds, buildShadowReport, createPersonalizationProvider, createViabilityShrinkageEstimator, ladderEvidenceRows, ladderEvidenceSource, rankRecommendations } from '../src/recommend';

const args = process.argv.slice(2);
const noProfile = args.includes('--no-profile');
const topK = Number((args.find((a) => a.startsWith('--top=')) ?? '--top=10').split('=')[1]) || 10;
const champs = OFFICIAL_173_CHAMPIONS;
const keyMap = new Map<number, string>(champs.map((c) => [Number((c as { key?: string }).key), c.id] as [number, string]).filter(([k]) => Number.isFinite(k)));
const st = mapLcuSession(DEMO_SESSION, keyMap);
if (!st.myRole) throw new Error('el draft demo no tiene rol');
const profile = noProfile ? EMPTY_PROFILE : buildPlayerProfile(DEMO_PROFILE_RAW, keyMap.size ? keyMap : undefined);
const eng = getBuilderRecommendationsDeterministic(st.draft, st.myRole, champs, undefined, st.mySide, modeEngineOptions(DEFAULT_RECOMMEND_MODE)).recommendations;
const hybrid = reorderByRoleWinrate(eng, st.myRole, modeAlpha(DEFAULT_RECOMMEND_MODE), undefined, DEFAULT_EDGE_SHRINK_K);
const legacy = profile.hasData ? personalizeRecommendations(hybrid, profile, 1) : hybrid.map((r) => ({ ...r, personal: { bonus: 0 } }));
const common = { role: st.myRole, candidateIds: availableCandidateIds(st.draft, champs.map((c) => c.id)), evidence: ladderEvidenceSource, estimator: createViabilityShrinkageEstimator({ rows: ladderEvidenceRows() }), personalization: createPersonalizationProvider(), view: 'competitive' as const };
const report = buildShadowReport({
  topK,
  legacyVisible: legacy.map((r) => r.championId),
  legacyNoProfile: hybrid.map((r) => r.championId),
  v2: rankRecommendations({ ...common, profile }),
  v2NoProfile: rankRecommendations({ ...common, profile: null }),
  legacyMasteryBonus: new Map(legacy.map((r) => [r.championId, (r as { personal: { bonus: number } }).personal.bonus] as const)),
});
console.log(JSON.stringify({ role: st.myRole, profile: profile.hasData ? 'demo' : 'none', report }, null, 2));
