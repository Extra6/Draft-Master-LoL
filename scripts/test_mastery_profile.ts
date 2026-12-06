import assert from 'node:assert/strict';
import { computeMasteryProfile, countMasteryLevel4, MASTERY_MIN_LEVEL } from '../src/teamPrep/masteryProfile';

assert.equal(MASTERY_MIN_LEVEL, 4);
const ms = [
  { masteryPoints: 850_000, masteryLevel: 10 }, { masteryPoints: 111_000, masteryLevel: 7 }, { masteryPoints: 40_000, masteryLevel: 5 },
  { masteryPoints: 9_000, masteryLevel: 4 }, { masteryPoints: 3_000, masteryLevel: 3 }, { masteryPoints: 800, masteryLevel: 1 },
];
assert.equal(countMasteryLevel4(ms), 4, 'solo cuentan nivel 4+');
assert.equal(computeMasteryProfile(ms).withPoints, 4);
// Datos antiguos sin niveles: no se inventa un total (se cae al conteo del perfil)
assert.equal(countMasteryLevel4([{ masteryPoints: 5 }], 173), null);
assert.equal(computeMasteryProfile([850_000, 111_000, 800]).withPoints, 3);
assert.equal(computeMasteryProfile(ms).relevant, computeMasteryProfile(ms.map((m) => m.masteryPoints)).relevant, 'la métrica de relevantes no cambia');
console.log('mastery profile OK');
