import assert from 'node:assert/strict';
import { pickSavedBounds, clampBoundsToWorkArea, shouldPersistBounds, showAction, MIN_WIDTH, MIN_HEIGHT } from '../desktop/src/windowState';

const one = [{ x: 0, y: 0, width: 1920, height: 1040 }];
const two = [...one, { x: 1920, y: 0, width: 1920, height: 1040 }];
const negLeft = [{ x: -1920, y: 0, width: 1920, height: 1040 }, ...one];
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
assert.deepEqual(pickSavedBounds({ x: -1000, y: 100, width: 480, height: 800 }, negLeft), { x: -1000, y: 100, width: 480, height: 800 }, 'monitor secundario a la izquierda');

// Ajuste por cambio de escalado DPI o desconexión de monitor
const laptopDpi = [{ x: 0, y: 0, width: 1024, height: 720 }];
assert.deepEqual(
  clampBoundsToWorkArea({ x: 800, y: 50, width: 1280, height: 860 }, laptopDpi, 800, 560),
  { x: 0, y: 0, width: 1024, height: 720 },
  'recorta ventana más grande que el área útil tras escalado DPI',
);
assert.deepEqual(
  clampBoundsToWorkArea({ x: 2500, y: 40, width: 480, height: 600 }, one, 340, 360),
  { x: 1440, y: 40, width: 480, height: 600 },
  'trae ventana desde monitor desconectado al monitor principal',
);
assert.deepEqual(
  clampBoundsToWorkArea({ x: -1800, y: 20, width: 480, height: 700 }, negLeft, 340, 360),
  { x: -1800, y: 20, width: 480, height: 700 },
  'mantiene ventana dentro del monitor izquierdo con coordenadas negativas',
);

// Cuándo guardar
const base = { destroyed: false, minimized: false, maximized: false, fullScreen: false, expanded: false };
assert.equal(shouldPersistBounds(base), true);
for (const k of ['destroyed', 'minimized', 'maximized', 'fullScreen', 'expanded'] as const) assert.equal(shouldPersistBounds({ ...base, [k]: true }), false, k);

// Mostrar el overlay
assert.equal(showAction(false, true), 'show');
assert.equal(showAction(false, false), 'show');
assert.equal(showAction(true, true), 'skip', 'aviso automático no restaura una ventana minimizada');
assert.equal(showAction(true, false), 'restore', 'atajo/bandeja sí');
console.log('PASS  escritorio: bounds guardados, clamp DPI/multi-monitor, cuándo persistir y mostrar/restaurar overlay');
