import assert from 'node:assert/strict';
import { findCounterpicksDeterministic, MIN_COUNTER_RANK_SCORE } from '../src/engines/autonomousDraftEngine';
import { calculateLaneValue } from '../src/utils/laneValueEngine';
import { ladderRoleTier } from '../src/utils/ladderMeta';

// 1) Orden estricto por la puntuación mostrada y nada por debajo del corte
const adc = findCounterpicksDeterministic({ role: 'ADC', enemyChampionId: 'Caitlyn', limit: 30 });
for (let i = 1; i < adc.length; i++) assert.ok(adc[i - 1].rankScore >= adc[i].rankScore, 'ordenado por rankScore');
assert.ok(adc.every((c) => c.rankScore >= MIN_COUNTER_RANK_SCORE), 'no se recomienda nada bajo el corte');
// 2) Solo campeones con presencia real en el rol en Diamante 4+, y ninguna frase genérica como única evidencia
assert.ok(adc.every((c) => ['CORE', 'FRINGE'].includes(ladderRoleTier(c.champion.id, 'ADC') ?? '')), 'solo quienes juegan el rol');
assert.ok(adc.every((c) => (c.concreteEvidence?.length ?? 0) > 0));
assert.ok(!adc.some((c) => /reliably chunks/i.test((c.concreteEvidence ?? []).join(' '))), 'sin plantilla genérica de poke');
// 3) Los marginales pagan coste de rol y los magos off-role ya no lideran ADC vs Caitlyn
assert.ok(adc.filter((c) => c.rolePresence === 'FRINGE').every((c) => c.roleFitPenalty >= 6));
assert.ok(!['Xerath', 'Swain', 'Hwei', 'Viktor', 'Seraphine'].includes(adc[0]?.champion.id ?? ''), 'un mago no es la mejor respuesta a Caitlyn en ADC');
// 4) Un solo support elegido ya cambia la línea (antes se ignoraba salvo con los dos)
const lane = (s?: string) => calculateLaneValue({ ally: { championId: 'Draven', role: 'ADC' }, opponent: { championId: 'Caitlyn', role: 'ADC' }, allySupport: s ? { championId: s, role: 'SUPPORT' } : undefined }).laneValue;
assert.notEqual(lane('Thresh'), lane(undefined), 'elegir un support cambia el resultado');
assert.notEqual(lane('Thresh'), lane('Leona'), 'supports distintos dan resultados distintos');
// 5) En SUPPORT el ADC elegido también cuenta (antes se pasaba con la clave equivocada)
const sup = (adcId?: string) => findCounterpicksDeterministic({ role: 'SUPPORT', enemyChampionId: 'Thresh', allyBotPartnerId: adcId, limit: 30 });
assert.notEqual(JSON.stringify(sup('Jinx').map((c) => c.rankScore)), JSON.stringify(sup(undefined).map((c) => c.rankScore)), 'el ADC propio influye en SUPPORT');
// 6) Lista no vacía en roles de línea individual
assert.ok(findCounterpicksDeterministic({ role: 'TOP', enemyChampionId: 'Aatrox', limit: 6 }).length >= 4);
console.log('counterpick lab OK');
