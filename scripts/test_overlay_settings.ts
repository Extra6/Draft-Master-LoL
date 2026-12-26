import assert from 'node:assert/strict';
import { DEFAULT_OVERLAY_SETTINGS as D, normalizeOverlaySettings as norm } from '../src/companion/overlaySettings';

// Basura / ausencia → valores por defecto
assert.deepEqual(norm(null), D);
assert.deepEqual(norm('x'), D);
assert.deepEqual(norm({}), D);

// Límites de maestría (único ajuste del modelo configurable)
assert.equal(norm({ masteryWeight: 99 }).masteryWeight, 2);
assert.equal(norm({ masteryWeight: -1 }).masteryWeight, 0);
assert.equal(norm({ masteryWeight: 1.5 }).masteryWeight, 1.5);
assert.equal(norm({ masteryWeight: NaN }).masteryWeight, D.masteryWeight);

// Ajustes retirados de la UI quedan fijados a sus valores de fábrica (ignora valores viejos guardados)
const legacy = norm({
  picks: 12,
  bans: 10,
  sort: 'lane',
  showScores: false,
  showReasons: false,
  showBanned: false,
  hideUnknown: true,
  opacity: 45,
  scale: 135,
  compact: true,
  autoImport: true,
  streakAlert: false,
  showWinProbRange: true,
  recommendMode: 'winrate',
  collapseBans: true,
  collapsePicks: true,
  masteryWeight: 0.5,
});
assert.equal(legacy.picks, D.picks);
assert.equal(legacy.bans, D.bans);
assert.equal(legacy.sort, 'total');
assert.equal(legacy.showScores, D.showScores);
assert.equal(legacy.showReasons, D.showReasons);
assert.equal(legacy.showBanned, D.showBanned);
assert.equal(legacy.hideUnknown, false);
assert.equal(legacy.opacity, D.opacity);
assert.equal(legacy.scale, D.scale);
assert.ok(!('compact' in legacy), 'el modo compacto ya no existe');
assert.equal(legacy.autoImport, D.autoImport);
assert.equal(legacy.streakAlert, D.streakAlert);
assert.equal(legacy.showWinProbRange, false);
assert.equal(legacy.recommendMode, D.recommendMode);

// Valores válidos que siguen persistiendo
assert.equal(legacy.masteryWeight, 0.5);
assert.equal(legacy.collapseBans, true);
assert.equal(legacy.collapsePicks, true);

// Tipos inválidos no rompen
const bad = norm({ picks: 'a', bans: NaN, masteryWeight: undefined, sort: 'otro', compact: 'si', collapseBans: 'no' });
assert.deepEqual(bad, D);

// Idempotencia
assert.deepEqual(norm(legacy), legacy);
console.log('PASS  overlay settings (solo maestría y plegados configurables; ajustes viejos ignorados; idempotencia)');
