import assert from 'node:assert/strict';
import { backtestRows, backtestVerdict } from '../src/utils/backtestHistory';

const row = (accuracy: number, ci95: number, date = '2026-01-01') => ({ date, trainMatches: 1, testMatches: 1, accuracy, ci95 });
assert.equal(backtestVerdict(undefined), 'NO_DATA');
assert.equal(backtestVerdict(row(0.525, 0.041)), 'INDISTINGUISHABLE');
assert.equal(backtestVerdict(row(0.56, 0.04)), 'ABOVE_CHANCE');
assert.equal(backtestVerdict(row(0.44, 0.04)), 'BELOW_CHANCE');
assert.deepEqual(backtestRows([row(0.5, 0.1, '2026-02-01'), row(0.5, 0.1, '2026-01-01'), row(NaN, 0.1, '2026-03-01')]).map((r) => r.date), ['2026-01-01', '2026-02-01']);
assert.ok(backtestRows().length >= 1, 'el historial sembrado tiene al menos una medición');
import { ddragonToSeasonPatch, ladderPatchBehind } from '../src/utils/ladderMeta';
assert.equal(ddragonToSeasonPatch('16.23.1'), '26.23');
assert.equal(ddragonToSeasonPatch('basura'), null);
assert.equal(ladderPatchBehind('26.22', '26.23'), true);
assert.equal(ladderPatchBehind('26.23', '26.23'), false);
assert.equal(ladderPatchBehind('26.9', '26.10'), true);
assert.equal(ladderPatchBehind(null, '26.23'), false);
console.log('PASS  historial de backtest: veredicto vs azar y orden');
