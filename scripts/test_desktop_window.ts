import assert from 'node:assert/strict';
import { pickSavedBounds, shouldPersistBounds, showAction, MIN_WIDTH, MIN_HEIGHT } from '../desktop/src/windowState';

const one = [{ x: 0, y: 0, width: 1920, height: 1040 }];
const two = [...one, { x: 1920, y: 0, width: 1920, height: 1040 }];
const ok = { x: 1400, y: 40, width: 480, height: 900 };

// Bounds guardados
assert.deepEqual(pickSavedBounds(ok, one), ok);
assert.equal(pickSavedBounds(null, one), null);
assert.equal(pickSavedBounds({ x: 1, y: 1 }, one), null, 'incompletos');
assert.equal(pickSavedBounds({ ...ok, width: NaN }, one), null, 'NaN');
assert.equal(pickSavedBounds({ ...ok, width: MIN_WIDTH - 1 }, one), null, 'demasiado angosta');
assert.equal(pickSavedBounds({ ...ok, height: MIN_HEIGHT - 1 }, one), null, 'demasiado baja');
// Monitor desconectado: estaba en el segundo monitor y ya no existe
const far = { x: 2500, y: 40, width: 480, height: 900 };
assert.deepEqual(pickSavedBounds(far, two), far);
assert.equal(pickSavedBounds(far, one), null, 'monitor ya no existe');
assert.equal(pickSavedBounds({ ...ok, y: 5000 }, one), null, 'fuera por abajo');
assert.equal(pickSavedBounds({ ...ok, x: -470 }, one), null, 'casi toda fuera por la izquierda');
assert.deepEqual(pickSavedBounds({ ...ok, x: -300 }, one), { ...ok, x: -300 }, 'parcialmente fuera pero alcanzable');

// Cuándo guardar
const base = { destroyed: false, minimized: false, maximized: false, fullScreen: false, expanded: false };
assert.equal(shouldPersistBounds(base), true);
for (const k of ['destroyed', 'minimized', 'maximized', 'fullScreen', 'expanded'] as const) assert.equal(shouldPersistBounds({ ...base, [k]: true }), false, k);

// Mostrar el overlay
assert.equal(showAction(false, true), 'show');
assert.equal(showAction(false, false), 'show');
assert.equal(showAction(true, true), 'skip', 'aviso automático no restaura una ventana minimizada');
assert.equal(showAction(true, false), 'restore', 'atajo/bandeja sí');
console.log('PASS  escritorio: bounds guardados, cuándo persistir y mostrar/restaurar overlay');
