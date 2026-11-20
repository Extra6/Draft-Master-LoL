import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluatePair, scanBoardInteractions } from '../src/engines/interactions';
import { findCounterpicksDeterministic } from '../src/engines/autonomousDraftEngine';
import { isGenericAdvantage } from '../src/engines/counterpickVerdict';

let n = 0;
const ok = (name: string, fn: () => void) => { fn(); n++; console.log('✓', name); };
const tiers = (a: string, b: string, r: 'ALLY' | 'ENEMY') => evaluatePair(a, b, r).relevant;

ok('Alistar W + Veigar E: desplazamiento a borde, nivel 2', () => {
  const x = tiers('alistar', 'veigar', 'ALLY').find(i => i.kind === 'DESPLAZAMIENTO_A_BORDE');
  assert.equal(x?.tier, 2); assert.ok(x!.executability!.avoidability.length > 0); assert.ok(x!.executability!.immunity.length > 0);
});
ok('Briar E + Veigar E: no garantizado (nivel 3)', () => {
  assert.equal(tiers('briar', 'veigar', 'ALLY').find(i => i.kind === 'DESPLAZAMIENTO_A_BORDE')?.tier, 3);
});
ok('Anivia R + Veigar E: sin aturdimiento inventado', () => {
  const r = evaluatePair('anivia', 'veigar', 'ALLY');
  assert.ok(r.relevant.every(i => i.kind !== 'DESPLAZAMIENTO_A_BORDE'));
  assert.ok(r.rejected.some(i => i.tier === 5));
});
ok('Fiora vs Veigar: parada de control situacional con ventana', () => {
  const x = tiers('fiora', 'veigar', 'ENEMY').find(i => i.kind === 'PARADA_DE_CONTROL');
  assert.equal(x?.tier, 3); assert.ok(x!.window);
});
ok('Malphite R + Yasuo R: habilitación directa nivel 1', () => {
  assert.equal(tiers('malphite', 'yasuo', 'ALLY').find(i => i.kind === 'HABILITACION_AEREA')?.tier, 1);
});
ok('Poppy W interrumpe dash, no aturde; Poppy E aturde por terreno/borde', () => {
  const w = tiers('poppy', 'alistar', 'ENEMY').find(i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO');
  assert.ok(w && !/aturd/i.test(w.headline) && !w.chain.join(' ').includes('STUN'));
  assert.ok(tiers('poppy', 'anivia', 'ALLY').some(i => i.abilityA.includes('Heroic Charge') && i.kind === 'ESTAMPA_EN_TERRENO'));
  assert.ok(!tiers('poppy', 'veigar', 'ALLY').some(i => i.abilityA.includes('Steadfast')));
});
ok('Importancia agregada no escala con la cantidad', () => {
  const a = scanBoardInteractions(['malphite', 'yasuo'], []);
  const b = scanBoardInteractions(['malphite', 'yasuo', 'alistar', 'veigar', 'poppy'], []);
  assert.ok(b.strategicImportance <= 1.3 + 1e-9 && a.strategicImportance <= b.strategicImportance + 1);
  assert.ok(b.relevant.length <= 6);
});
ok('Determinismo', () => {
  assert.deepEqual(scanBoardInteractions(['alistar', 'veigar'], ['fiora']), scanBoardInteractions(['alistar', 'veigar'], ['fiora']));
});
ok('Counterpicks TOP vs Aatrox: sin counters solo por rango ni frases genéricas', () => {
  const r = findCounterpicksDeterministic({ role: 'TOP', enemyChampionId: 'Aatrox', limit: 30 });
  const ids = r.map(c => c.champion.id);
  for (const bad of ['Syndra', 'Caitlyn', 'Draven']) assert.ok(!ids.includes(bad), bad);
  for (const c of r) {
    assert.ok(c.counterVerdictLabel && c.concreteEvidence!.length > 0, c.champion.id);
    assert.ok(![...c.advantages, c.matchupExplanation].some(isGenericAdvantage), c.champion.id);
    assert.ok(![...c.advantages, c.matchupExplanation].some(t => /Possesses superior effective range/i.test(t)));
  }
});
ok('Poppy W: intercepta dash con efectos SOLO los que dice Data Dragon (grounded, slow, daño); sin stun', () => {
  const x = tiers('poppy', 'alistar', 'ENEMY').find(i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO')!;
  assert.ok(x);
  const t = x.chain.join(' ');
  assert.ok(/GROUND/.test(t) && /SLOW/.test(t) && /DAMAGE:MAGIC/.test(t) && !/STUN/.test(t));
  assert.ok(x.sources.some(f => f.source === 'DATA_DRAGON' && f.version === '16.23.1' && f.ref.includes('Poppy.json#spells[1]')));
});
ok('Reglas generales: ni deriver ni extractor mencionan campeones', () => {

  const ids = ['poppy', 'veigar', 'alistar', 'fiora', 'yasuo', 'malphite', 'briar', 'anivia'];
  for (const f of ['src/engines/interactions/deriver.ts', 'src/engines/knowledge/textFacts.ts']) {
    const src = fs.readFileSync(f, 'utf8').toLowerCase();
    for (const id of ids) assert.ok(!src.includes(id), `${f} menciona ${id}`);
  }
});
ok('Un dash de baja confianza léxica no genera conclusión nivel 1-2', () => {
  for (const i of tiers('poppy', 'fiora', 'ENEMY')) assert.ok(i.tier >= 3);
});
ok('Discrepancia pendiente (Orianna R KNOCKUP) no puede ser tier 1 ni MECANICA_CONFIRMADA', () => {
  const x = tiers('orianna', 'yasuo', 'ALLY').find(i => i.kind === 'HABILITACION_AEREA');
  assert.ok(x, 'debe existir interacción inferida');
  assert.ok(x!.tier >= 3, `tier esperado >= 3, recibido ${x!.tier}`);
  assert.equal(x!.layer, 'INFERENCIA_MECANICA');
  assert.ok(x!.limitations.some(l => /pendiente de verificación|NO_VERIFICADO/i.test(l)));
});
ok('Geometría/dirección manual (Alistar W + Veigar E) nunca se marca como MECANICA_CONFIRMADA', () => {
  const x = tiers('alistar', 'veigar', 'ALLY').find(i => i.kind === 'DESPLAZAMIENTO_A_BORDE')!;
  assert.equal(x.tier, 2);
  assert.equal(x.layer, 'INFERENCIA_MECANICA');
  assert.ok(x.limitations.some(l => /NO_VERIFICADO/i.test(l)));
});
ok('Malphite R + Yasuo R usa KNOCKUP confirmado por dos fuentes, no CCGUARD manual', () => {
  const x = tiers('malphite', 'yasuo', 'ALLY').find(i => i.kind === 'HABILITACION_AEREA')!;
  assert.equal(x.tier, 1);
  assert.equal(x.layer, 'MECANICA_CONFIRMADA');
});
ok('Poppy E + Anivia W (poppy:E:DISPLACEMENT en REQUIERE_VERIFICACION) queda en tier 3 e INFERENCIA_MECANICA', () => {
  const x = tiers('poppy', 'anivia', 'ALLY').find(i => i.kind === 'ESTAMPA_EN_TERRENO')!;
  assert.ok(x.tier >= 3);
  assert.equal(x.layer, 'INFERENCIA_MECANICA');
});
console.log(`\n${n} checks OK`);
