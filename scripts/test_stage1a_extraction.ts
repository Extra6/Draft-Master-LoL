import assert from 'node:assert/strict';
import fs from 'node:fs';
import { extractFacts, normalizeStatus } from '../src/engines/knowledge/textFacts';
import { getAbilityModels, evaluatePair } from '../src/engines/interactions';

interface DdFact { prop: string; value: string; method: string; confidence: string; evidence: string; condition?: string }
interface DdAbility { slot: string; name: string; description: string; facts: DdFact[] }
interface DdFile { version: string; champions: Record<string, { abilities: DdAbility[] }> }
interface DiscFile { total: number; byClass: Record<string, number>; items: Array<{ champion: string; slot: string; state: string; class: string }> }

const dd = JSON.parse(fs.readFileSync('src/data/ddragonAbilityFacts.json', 'utf8')) as DdFile;
const disc = JSON.parse(fs.readFileSync('src/data/ddragonDiscrepancies.json', 'utf8')) as DiscFile;

const ddAbility = (champ: string, slot: string): DdAbility => {
  const key = Object.keys(dd.champions).find(k => k.toLowerCase() === champ.toLowerCase());
  assert.ok(key, `Missing champion in ddragonAbilityFacts.json: ${champ}`);
  const ab = dd.champions[key].abilities.find(a => a.slot === slot);
  assert.ok(ab, `Missing slot ${slot} on ${champ}`);
  return ab;
};

const model = (champ: string, slot: string) => {
  const m = getAbilityModels(champ).find(x => x.key === slot);
  assert.ok(m, `Missing AbilityModel ${champ}:${slot}`);
  return m;
};

const hasDdFact = (champ: string, slot: string, prop: string, value?: string) =>
  ddAbility(champ, slot).facts.some(f => f.prop === prop && (value === undefined || f.value === value));

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log('✓', name);
};

check('1. normalizeStatus cubre tags faltantes (Asleep, Push, Disarm, Berserk, Knock genérico)', () => {
  assert.equal(normalizeStatus('Asleep'), 'SLEEP');
  assert.equal(normalizeStatus('Push'), 'DISPLACEMENT');
  assert.equal(normalizeStatus('Disarm'), 'DISARM');
  assert.equal(normalizeStatus('Berserk'), 'BERSERK');
  assert.equal(normalizeStatus('Knocking'), 'DISPLACEMENT');
  assert.equal(normalizeStatus('Knocking Up'), 'KNOCKUP');
  assert.equal(normalizeStatus('Knocking Back'), 'DISPLACEMENT');
});

check('2. Negación con alcance local: Magic Resist / torreta no contaminan <status> reales', () => {
  assert.ok(hasDdFact('Evelynn', 'W', 'STATUS', 'CHARM'));
  assert.ok(model('evelynn', 'W').hardCc.includes('CHARM'));
  assert.ok(hasDdFact('Karthus', 'W', 'STATUS', 'SLOW'));
  assert.ok(hasDdFact('Briar', 'Q', 'STATUS', 'STUN'));
  assert.ok(hasDdFact('Kayle', 'Q', 'STATUS', 'SLOW'));
  assert.ok(hasDdFact('Rumble', 'E', 'STATUS', 'SLOW'));
  assert.ok(hasDdFact('Heimerdinger', 'R', 'STATUS', 'SLOW'));
  assert.ok(hasDdFact('Heimerdinger', 'R', 'STATUS', 'STUN'));
  // La inmunidad de la torreta ("it is immune to crowd control") no convierte Heimerdinger R en UNSTOPPABLE
  assert.ok(!hasDdFact('Heimerdinger', 'R', 'UNSTOPPABLE'));
  assert.equal(model('heimerdinger', 'R').ccGuard, undefined);
});

check('3. Limpieza y prevención de CC no emiten control duro ni intercepciones falsas', () => {
  for (const [c, s] of [['morgana', 'E'], ['milio', 'R'], ['gangplank', 'W'], ['olaf', 'R'], ['yuumi', 'W'], ['hwei', 'Q']] as const) {
    assert.deepEqual(model(c, s).hardCc, [], `${c}:${s} no debe tener hardCc`);
  }
  assert.deepEqual(model('ornn', 'W').hardCc, []);
  // Morgana E / Sivir E / Nocturne W no deben clasificarse como muros/zonas
  for (const [c, s] of [['Morgana', 'E'], ['Sivir', 'E'], ['Nocturne', 'W']] as const) {
    assert.ok(!hasDdFact(c, s, 'CREATES_WALL'), `${c}:${s} no crea muro`);
    assert.ok(!hasDdFact(c, s, 'CREATES_ZONE'), `${c}:${s} no crea zona`);
    assert.equal(model(c, s).ccGuard?.mode, 'SPELL_SHIELD');
  }
  assert.equal(model('milio', 'R').ccGuard?.mode, 'CLEANSE');
  assert.equal(model('gangplank', 'W').ccGuard?.mode, 'CLEANSE');
  assert.ok(model('olaf', 'R').ccGuard?.mode === 'IMMUNE' || model('olaf', 'R').ccGuard?.mode === 'UNSTOPPABLE');
  assert.equal(model('udyr', 'E').ccGuard?.mode, 'UNSTOPPABLE');
  // Seraphine E conserva los tres estados de control (SLOW + ROOT + STUN)
  assert.ok(hasDdFact('Seraphine', 'E', 'STATUS', 'SLOW'));
  assert.ok(model('seraphine', 'E').hardCc.includes('ROOT'));
  assert.ok(model('seraphine', 'E').hardCc.includes('STUN'));
  // Inmunidad/resistencia posterior al tag y condición propia ("Slow immunity", "Slow resistance", "Being Immobilized ... ends this Ability")
  assert.ok(!hasDdFact('Kayn', 'E', 'STATUS', 'SLOW'));
  assert.ok(!hasDdFact('Kayn', 'E', 'STATUS', 'ROOT'));
  assert.ok(hasDdFact('Kayn', 'E', 'REMOVES_OR_RESISTS_STATUS', 'SLOW'));
  assert.deepEqual(model('kayn', 'E').hardCc, []);
  assert.ok(!hasDdFact('Urgot', 'W', 'STATUS', 'SLOW'));
  assert.ok(hasDdFact('Urgot', 'W', 'REMOVES_OR_RESISTS_STATUS', 'SLOW'));
  // Fiora W no debe reportar PARADA_DE_CONTROL contra Morgana E ni Milio R
  assert.ok(!evaluatePair('fiora', 'morgana', 'ENEMY').relevant.some(i => i.kind === 'PARADA_DE_CONTROL' && i.abilityB.includes('Black Shield')));
  assert.ok(!evaluatePair('fiora', 'milio', 'ENEMY').relevant.some(i => i.kind === 'PARADA_DE_CONTROL' && i.abilityB.includes('Breath')));
});

check('4. Tags partidos (<status>Knocking</status> ... <status>Up/Back/Aside</status>) y Thresh E bidireccional', () => {
  assert.ok(hasDdFact('Sejuani', 'Q', 'STATUS', 'KNOCKUP'));
  assert.ok(hasDdFact('Vi', 'Q', 'STATUS', 'DISPLACEMENT'));
  assert.equal(model('vi', 'Q').displacement?.direction, 'AWAY_FROM_SOURCE');
  assert.ok(hasDdFact('Vi', 'R', 'STATUS', 'KNOCKUP'));
  assert.ok(hasDdFact('Poppy', 'R', 'STATUS', 'DISPLACEMENT'));
  assert.ok(hasDdFact('Poppy', 'R', 'STATUS', 'KNOCKUP'));
  assert.ok(hasDdFact('Alistar', 'W', 'STATUS', 'DISPLACEMENT'));
  assert.ok(hasDdFact('Nautilus', 'R', 'STATUS', 'KNOCKUP'));
  assert.ok(hasDdFact('Zoe', 'E', 'STATUS', 'SLEEP'));
  assert.ok(hasDdFact('Thresh', 'E', 'DISPLACE_DIRECTION', 'TOWARD_SOURCE'));
  assert.ok(hasDdFact('Thresh', 'E', 'DISPLACE_DIRECTION', 'AWAY_FROM_SOURCE'));
});

check('5. Cero falsos positivos de GROUND sobre "the ground" en todo el corpus de 173 campeones', () => {
  const groundTexts: Array<{ champ: string; slot: string; evidence: string }> = [];
  for (const [champ, data] of Object.entries(dd.champions)) {
    for (const ab of data.abilities) {
      for (const f of ab.facts) {
        if (f.prop === 'STATUS_TEXT' && f.value === 'GROUND') groundTexts.push({ champ, slot: ab.slot, evidence: f.evidence });
      }
    }
  }
  assert.deepEqual(
    groundTexts.map(g => `${g.champ}:${g.slot}`).sort(),
    ['Cassiopeia:W', 'Poppy:W', 'Singed:W']
  );
  // Aphelios Q ("Root all enemies slowed by this weapon") conserva ROOT en modelo y texto
  assert.ok(hasDdFact('Aphelios', 'Q', 'STATUS_TEXT', 'ROOT'));
  assert.ok(model('aphelios', 'Q').hardCc.includes('ROOT'));
});

check('6. SELF_STATUS separa auto-ralentizaciones/auto-anclajes del CC contra enemigos', () => {
  assert.ok(hasDdFact('TahmKench', 'R', 'SELF_STATUS', 'SLOW'));
  assert.ok(hasDdFact('TahmKench', 'R', 'SELF_STATUS', 'GROUND'));
  assert.ok(!hasDdFact('TahmKench', 'R', 'STATUS', 'SLOW'));
  assert.ok(!hasDdFact('TahmKench', 'R', 'STATUS', 'GROUND'));
  assert.deepEqual(model('tahmkench', 'R').hardCc, []);
  assert.equal(model('tahmkench', 'R').zone, undefined);
  assert.ok(hasDdFact('Vi', 'Q', 'SELF_STATUS', 'SLOW'));
  assert.ok(hasDdFact('Poppy', 'R', 'SELF_STATUS', 'SLOW'));
  assert.ok(hasDdFact('Blitzcrank', 'W', 'SELF_STATUS', 'SLOW'));
});

check('7. COLLISION_STUN exige terreno/muro explícitamente (sin Vi R, Gragas E ni Ashe R)', () => {
  for (const [c, s] of [['Poppy', 'E'], ['Skarner', 'E'], ['Vayne', 'E'], ['Gnar', 'R']] as const) {
    assert.ok(hasDdFact(c, s, 'COLLISION_STUN', 'true'), `${c}:${s} debe tener COLLISION_STUN`);
    assert.equal(model(c, s).displacement?.wallStun, true, `${c}:${s} wallStun`);
  }
  assert.equal(model('qiyana', 'R').displacement?.wallStun, true);
  assert.equal(model('briar', 'E').displacement?.wallStun, true);
  for (const [c, s] of [['Gragas', 'E'], ['Vi', 'R'], ['Ashe', 'R']] as const) {
    assert.ok(!hasDdFact(c, s, 'COLLISION_STUN'), `${c}:${s} no debe tener COLLISION_STUN`);
    assert.notEqual(model(c, s).displacement?.wallStun, true, `${c}:${s} no es wallStun`);
  }
});

check('8. UNTARGETABLE vs INVULNERABLE y atribución correcta de sujeto (sin mascotas/tentáculos/clones)', () => {
  for (const [c, s] of [['Kayle', 'R'], ['Taric', 'R'], ['Pantheon', 'E']] as const) {
    assert.ok(hasDdFact(c, s, 'INVULNERABLE', 'true'), `${c}:${s} debe ser INVULNERABLE`);
    assert.ok(!hasDdFact(c, s, 'UNTARGETABLE'), `${c}:${s} no debe ser UNTARGETABLE`);
    const mod = model(c, s);
    assert.equal(mod.invulnerable, true);
    assert.notEqual(mod.untargetable, true);
  }
  // Sujetos externos: Poppy R (objetivo lanzado), Illaoi R (tentáculos), Naafiri E/R (manada)
  for (const [c, s] of [['Poppy', 'R'], ['Illaoi', 'R'], ['Naafiri', 'E'], ['Naafiri', 'R']] as const) {
    assert.ok(!hasDdFact(c, s, 'UNTARGETABLE'), `${c}:${s} no vuelve al lanzador untargetable`);
    assert.notEqual(model(c, s).untargetable, true);
  }
  // Propios del campeón
  for (const c of ['fizz', 'vladimir', 'gwen'] as const) assert.equal(model(c, c === 'fizz' ? 'E' : 'W').untargetable, true);
  assert.equal(model('masteryi', 'Q').untargetable, true);
  assert.equal(model('naafiri', 'W').untargetable, true);
  assert.equal(model('yuumi', 'W').untargetable, true);
});

check('9. Falsos positivos de DELIVERY_PROJECTILE, DASHES_SELF y CHANNELED eliminados + movilidad real y pasivas', () => {
  for (const [c, s] of [['Ornn', 'W'], ['Annie', 'W'], ['Brand', 'W']] as const) {
    assert.ok(!hasDdFact(c, s, 'DELIVERY_PROJECTILE'), `${c}:${s} no es proyectil`);
  }
  for (const [c, s] of [['Thresh', 'W'], ['Zed', 'W'], ['Naafiri', 'W'], ['Azir', 'R'], ['Riven', 'P']] as const) {
    assert.ok(!hasDdFact(c, s, 'DASHES_SELF'), `${c}:${s} no es self-dash`);
    assert.notEqual(getAbilityModels(c).find(x => x.key === s)?.selfDash, true);
  }
  for (const [c, s] of [['Naafiri', 'R'], ['Ivern', 'Q'], ['Azir', 'E'], ['Vi', 'Q'], ['Vi', 'R'], ['Malphite', 'R'], ['Sion', 'R'], ['Ornn', 'E'], ['Tristana', 'W'], ['XinZhao', 'E']] as const) {
    assert.ok(hasDdFact(c, s, 'DASHES_SELF', 'true'), `${c}:${s} debe tener DASHES_SELF`);
    assert.equal(model(c, s).selfDash, true, `${c}:${s} debe tener selfDash=true`);
  }
  assert.equal(model('vi', 'R').ccGuard?.mode, 'UNSTOPPABLE');
  assert.equal(model('vi', 'Q').ccGuard, undefined);
  for (const [c, s] of [['Camille', 'R'], ['Kassadin', 'Q'], ['Viktor', 'R'], ['Nidalee', 'E']] as const) {
    assert.ok(!hasDdFact(c, s, 'CHANNELED'), `${c}:${s} no es canalización propia`);
  }
  for (const [c, s] of [['Karthus', 'R'], ['Fiddlesticks', 'R'], ['Malzahar', 'R']] as const) {
    assert.ok(hasDdFact(c, s, 'CHANNELED', 'true'), `${c}:${s} debe ser CHANNELED`);
  }
  const nonSelfDash = extractFacts('Packmates dash at the target. Shadow dashes forward. Allies can click to dash. Summons a wall of soldiers that charges forward. Attacks expend charges to deal damage.', '');
  assert.ok(!nonSelfDash.some(f => f.prop === 'DASHES_SELF'));
  const nonChanneled = extractFacts('Interrupting enemy channels. Channels the spirit of the beast.', '');
  assert.ok(!nonChanneled.some(f => f.prop === 'CHANNELED'));
  // Pasivas: Malzahar P conserva official + SPELL_SHIELD; Vex P no crea zona anti-dash falsa
  const malzP = model('malzahar', 'P');
  assert.ok(malzP.official && malzP.ccGuard?.mode === 'SPELL_SHIELD');
  const vexP = model('vex', 'P');
  assert.ok(vexP.official);
  assert.equal(vexP.zone, undefined);
});

check('10. Confirmación cruzada (CONFIRMADO_POR_DOS_FUENTES) y conservación de incertidumbre', () => {
  const twoSource = (champ: string, slot: string, prop: string, value: string) =>
    model(champ, slot).facts.filter(f => f.prop === prop && f.value === value && f.validation === 'CONFIRMADO_POR_DOS_FUENTES');

  assert.equal(twoSource('sivir', 'E', 'SPELL_SHIELD', 'true').length, 2);
  assert.equal(twoSource('poppy', 'W', 'INTERCEPTS_DASHES', 'true').length, 2);
  assert.ok(twoSource('evelynn', 'W', 'STATUS', 'CHARM').length >= 1);
  assert.ok(twoSource('karthus', 'W', 'STATUS', 'SLOW').length >= 1);

  // Guardias en regla directa de extractFacts sobre cláusula sintética sin mencionar campeones
  const syntheticSelf = extractFacts('The caster channels and becomes briefly untargetable while immune to crowd control.', 'Grants <status>Stun</status> immunity.');
  assert.ok(syntheticSelf.some(f => f.prop === 'UNTARGETABLE'));
  assert.ok(syntheticSelf.some(f => f.prop === 'UNSTOPPABLE'));
  assert.ok(!syntheticSelf.some(f => f.prop === 'STATUS' && f.value === 'STUN'));

  // Las discrepancias pendientes siguen marcadas y bloqueando MECANICA_CONFIRMADA
  assert.ok(disc.byClass.REQUIERE_VERIFICACION > 0);
  const oriannaYasuo = evaluatePair('orianna', 'yasuo', 'ALLY').relevant.find(i => i.kind === 'HABILITACION_AEREA');
  assert.ok(oriannaYasuo && oriannaYasuo.tier >= 3 && oriannaYasuo.layer === 'INFERENCIA_MECANICA');
});

console.log(`\n${passed} checks Etapa 1A OK`);
