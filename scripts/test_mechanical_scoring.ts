import assert from 'node:assert/strict';
import fs from 'node:fs';

import { mechanicalAssessment, mechanicalPoints } from '../src/engines/decision/evaluator';
import { recommendDecision } from '../src/engines/decision';
import { evaluatePair } from '../src/engines/interactions';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import type { DraftState, Role } from '../src/types';

let n = 0;
const ok = (name: string, fn: () => void) => { fn(); n++; console.log('✓', name); };
const slot = (championId: string | null, role: Role) => ({ championId, role, isAssigned: Boolean(championId) });
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const board = (blue: Record<string, string>, red: Record<string, string> = {}): DraftState => ({
  bluePicks: ROLES.map(r => slot(blue[r] ?? null, r)), redPicks: ROLES.map(r => slot(red[r] ?? null, r)),
  blueBans: [], redBans: [], turnIndex: 0, playerSide: 'BLUE',
} as unknown as DraftState);

ok('Hipótesis (nivel 4) e incompatible (5) no aportan puntos', () => {
  const base = evaluatePair('malphite', 'yasuo', 'ALLY').relevant.find(i => i.tier === 1)!;
  assert.equal(mechanicalPoints({ ...base, tier: 4 }, true).points, 0);
  assert.equal(mechanicalPoints({ ...base!, tier: 5 }, true).points, 0);
});
ok('Situacional (nivel 3) con peso limitado ≤ 0.3', () => {
  const t3 = evaluatePair('briar', 'veigar', 'ALLY').relevant.find(i => i.tier === 3)!;
  assert.ok(mechanicalPoints(t3, true).points <= 0.3);
});
ok('Confirmada > condicional > situacional; roles sin confirmar pesan menos', () => {
  const t1 = evaluatePair('malphite', 'yasuo', 'ALLY').relevant.find(i => i.tier === 1)!;
  const t2 = evaluatePair('alistar', 'veigar', 'ALLY').relevant.find(i => i.tier === 2)!;
  const t3 = evaluatePair('briar', 'veigar', 'ALLY').relevant.find(i => i.tier === 3)!;
  assert.ok(mechanicalPoints(t1, true).points > mechanicalPoints(t2, true).points);
  assert.ok(mechanicalPoints(t2, true).points > mechanicalPoints(t3, true).points);
  assert.ok(mechanicalPoints(t1, false).points < mechanicalPoints(t1, true).points);
});
ok('Habilitación confirmada suma al lado beneficiado y es simétrica para el rival', () => {
  const d = board({ MID: 'Yasuo', TOP: 'Malphite' }, { MID: 'Ahri' });
  const us = mechanicalAssessment(d, 'BLUE'), them = mechanicalAssessment(d, 'RED');
  assert.ok(us.net > 0, `net azul ${us.net}`);
  assert.ok(Math.abs(us.net + them.net) < 1e-6, 'suma cero');
});
ok('El término está acotado (±3) aunque haya muchas interacciones', () => {
  const d = board({ TOP: 'Malphite', JUNGLE: 'Poppy', MID: 'Yasuo', ADC: 'Veigar', SUPPORT: 'Alistar' }, { TOP: 'Fiora', MID: 'Anivia' });
  assert.ok(Math.abs(mechanicalAssessment(d, 'BLUE').net) <= 3 + 1e-9);
  assert.ok(mechanicalAssessment(d, 'BLUE').items.length <= 6);
});
ok('Tablero sin interacciones ⇒ sin modificación mecánica', () => {
  const d = board({}, {});
  assert.equal(mechanicalAssessment(d, 'BLUE').net, 0);
});
ok('La recomendación explica qué interacción modificó la valoración (o declara que no la hubo)', () => {
  const d = board({ MID: 'Yasuo', TOP: 'Ornn' }, { MID: 'Ahri' });
  const r = recommendDecision(d, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO', forcedTurn: { side: 'BLUE', type: 'PICK' }, onlyRoles: ['JUNGLE'] });
  assert.ok(r.best);
  const ev = r.best!.explanation.evidence.join(' ');
  assert.ok(/Mecánica|mecánica/.test(ev), ev);
  for (const o of [r.best!, ...r.alternatives]) assert.ok(o.explanation.evidence.some(e => /mecánica|Mecánica/.test(e)));
});
ok('Confidence no depende del término mecánico', () => {
  const d = board({ MID: 'Yasuo' }, {});
  const r = recommendDecision(d, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO', forcedTurn: { side: 'BLUE', type: 'PICK' }, onlyRoles: ['TOP'] });
  assert.ok(!r.confidence.reasons.join(' ').toLowerCase().includes('mecánic'));
});
ok('Una sola autoridad de recomendaciones y sin panel duplicado', () => {
  // App.tsx se divide en componentes: la UI puede vivir en src/App.tsx o en src/components/draft/*.
  const app = ['src/App.tsx', ...fs.readdirSync('src/components/draft').map((f) => `src/components/draft/${f}`)].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  assert.equal((app.match(/<DecisionCenter/g) ?? []).length, 1);
  for (const dead of ['ai-strategic-counsel', 'Sugerencias Tácticas', 'builderRecommendations', 'fetchRecommendations', 'getBuilderRecommendations']) assert.ok(!app.includes(dead), dead);
  const g = fs.readFileSync('src/services/geminiService.ts', 'utf8');
  assert.ok(!g.includes('export async function getBuilderRecommendations'));
});
ok('Estado compartido: el mismo estado produce el mismo informe (determinista)', () => {
  const d = board({ MID: 'Yasuo' }, { TOP: 'Fiora' });
  const a = recommendDecision(d, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO', forcedTurn: { side: 'BLUE', type: 'PICK' } });
  const b = recommendDecision(d, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO', forcedTurn: { side: 'BLUE', type: 'PICK' } });
  assert.equal(a.best?.action.championId, b.best?.action.championId);
  assert.equal(a.best?.searchValue, b.best?.searchValue);
});
ok('Evidencia pendiente (Orianna+Yasuo) pesa estrictamente menos que confirmada (Malphite+Yasuo)', () => {
  const conf = evaluatePair('malphite', 'yasuo', 'ALLY').relevant.find(i => i.kind === 'HABILITACION_AEREA')!;
  const pend = evaluatePair('orianna', 'yasuo', 'ALLY').relevant.find(i => i.kind === 'HABILITACION_AEREA')!;
  assert.ok(mechanicalPoints(pend, true).points < mechanicalPoints(conf, true).points);
  assert.ok(mechanicalPoints(pend, true).points <= 0.3);
  assert.equal(mechanicalPoints(pend, true).unverified, true);
});
ok('Roles sin confirmar atenúan la valoración en tablero y mantienen simetría suma cero', () => {
  const confirmed = board({ TOP: 'Malphite', MID: 'Yasuo' }, { MID: 'Ahri' });
  const unconfirmed: DraftState = {
    ...confirmed,
    bluePicks: confirmed.bluePicks.map(p => p.championId === 'Yasuo' ? { ...p, isAssigned: false } : p),
  };
  const mConf = mechanicalAssessment(confirmed, 'BLUE');
  const mUnconf = mechanicalAssessment(unconfirmed, 'BLUE');
  assert.ok(mUnconf.net < mConf.net);
  assert.ok(Math.abs(mUnconf.net + mechanicalAssessment(unconfirmed, 'RED').net) < 1e-6);
});
ok('Contrajuego en tablero (Morgana / Sivir) reduce ventaja mecánica de combo rival', () => {
  const noCounter = board({ TOP: 'Malphite', MID: 'Yasuo' }, { MID: 'Ahri', ADC: 'Jinx' });
  const withCounter = board({ TOP: 'Malphite', MID: 'Yasuo' }, { MID: 'Ahri', ADC: 'Sivir', SUPPORT: 'Morgana' });
  const a = mechanicalAssessment(noCounter, 'BLUE');
  const b = mechanicalAssessment(withCounter, 'BLUE');
  assert.ok(b.net < a.net, `con contrajuego ${b.net} debe ser < sin contrajuego ${a.net}`);
  assert.ok(b.items.some(x => /contrajuego en tablero/i.test(x.why)));
});
ok('Alternativa superior ya presente (Malphite) reduce el valor marginal de añadir otro knockup (Alistar)', () => {
  const yasOnly = board({ MID: 'Yasuo' }, { MID: 'Ahri' });
  const yasAli = board({ MID: 'Yasuo', SUPPORT: 'Alistar' }, { MID: 'Ahri' });
  const yasMal = board({ TOP: 'Malphite', MID: 'Yasuo' }, { MID: 'Ahri' });
  const yasMalAli = board({ TOP: 'Malphite', MID: 'Yasuo', SUPPORT: 'Alistar' }, { MID: 'Ahri' });
  const gainWithoutMal = mechanicalAssessment(yasAli, 'BLUE').net - mechanicalAssessment(yasOnly, 'BLUE').net;
  const gainWithMal = mechanicalAssessment(yasMalAli, 'BLUE').net - mechanicalAssessment(yasMal, 'BLUE').net;
  assert.ok(gainWithMal < gainWithoutMal, `con Malphite (${gainWithMal}) debe ser < sin Malphite (${gainWithoutMal})`);
});
ok('Fase/ventana y relevancia: habilidad básica en mismo carril >= carriles distintos; baja relevancia vs rival sin dive', () => {
  const sameLane = board({ SUPPORT: 'Poppy' }, { SUPPORT: 'Alistar', MID: 'Ahri', ADC: 'Lucian' });
  const diffLane = board({ TOP: 'Poppy' }, { SUPPORT: 'Alistar', MID: 'Ahri', ADC: 'Lucian' });
  assert.ok(mechanicalAssessment(sameLane, 'BLUE').net >= mechanicalAssessment(diffLane, 'BLUE').net);
  const lowDive = board({ TOP: 'Poppy' }, { TOP: 'Ornn', JUNGLE: 'Karthus', MID: 'Orianna', ADC: 'Jinx', SUPPORT: 'Alistar' });
  const item = mechanicalAssessment(lowDive, 'BLUE').items.find(x => x.benefits === 'US');
  if (item) {
    assert.ok(item.why.includes('carriles distintos') || item.why.includes('baja dependencia rival'));
  }
});
ok('Información insuficiente no penaliza la puntuación (net = 0)', () => {
  const noData = board({ TOP: 'Garen', MID: 'Annie' }, { TOP: 'Nasus', MID: 'Lux' });
  const m = mechanicalAssessment(noData, 'BLUE');
  assert.equal(m.net, 0);
});
console.log(`\n${n} checks OK`);
