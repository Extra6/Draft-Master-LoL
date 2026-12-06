import assert from 'node:assert/strict';
import { DEFAULT_COLUMN_SORT, nextColumnSort, sortByColumn } from '../src/utils/columnSort';

const rows = [{ n: 'Zed', v: 3 }, { n: 'ahri', v: null }, { n: 'Annie', v: 10 }, { n: 'Brand', v: 1 }];
const g = { n: (r: typeof rows[number]) => r.n, v: (r: typeof rows[number]) => r.v };

// Ciclo de 3 estados
let st = DEFAULT_COLUMN_SORT;
st = nextColumnSort(st, 'n'); assert.deepEqual(st, { key: 'n', dir: 'asc' });
st = nextColumnSort(st, 'n'); assert.deepEqual(st, { key: 'n', dir: 'desc' });
st = nextColumnSort(st, 'n'); assert.deepEqual(st, DEFAULT_COLUMN_SORT);
assert.deepEqual(nextColumnSort({ key: 'n', dir: 'desc' }, 'v'), { key: 'v', dir: 'asc' });

// A→Z sin distinguir mayúsculas; Z→A inverso; default = original
assert.deepEqual(sortByColumn(rows, { key: 'n', dir: 'asc' }, g).map((r) => r.n), ['ahri', 'Annie', 'Brand', 'Zed']);
assert.deepEqual(sortByColumn(rows, { key: 'n', dir: 'desc' }, g).map((r) => r.n), ['Zed', 'Brand', 'Annie', 'ahri']);
assert.deepEqual(sortByColumn(rows, DEFAULT_COLUMN_SORT, g).map((r) => r.n), rows.map((r) => r.n));
// Numérico: 10 > 3 y los vacíos siempre al final en ambos sentidos
assert.deepEqual(sortByColumn(rows, { key: 'v', dir: 'asc' }, g).map((r) => r.v), [1, 3, 10, null]);
assert.deepEqual(sortByColumn(rows, { key: 'v', dir: 'desc' }, g).map((r) => r.v), [10, 3, 1, null]);
// No muta la entrada
assert.equal(rows[0].n, 'Zed');
console.log('column sort OK');
