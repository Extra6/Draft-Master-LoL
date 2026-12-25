import assert from 'node:assert/strict';
import { DEFAULT_OVERLAY_SETTINGS as D, normalizeOverlaySettings as norm } from '../src/companion/overlaySettings';

// Basura / ausencia → valores por defecto
assert.deepEqual(norm(null), D);
assert.deepEqual(norm('x'), D);
assert.deepEqual(norm({}), D);
// Límites: picks 3–20, bans 3–12, maestría 0–2, opacidad y escala acotadas
const hi = norm({ picks: 999, bans: 999, masteryWeight: 99, scale: 999, opacity: 999 });
assert.equal(hi.picks, 20); assert.equal(hi.bans, 12); assert.equal(hi.masteryWeight, 2); assert.equal(hi.scale, 140);
const lo = norm({ picks: -5, bans: 0, masteryWeight: -1, scale: 1, opacity: -3 });
assert.equal(lo.picks, 3); assert.equal(lo.bans, 3); assert.equal(lo.masteryWeight, 0); assert.equal(lo.scale, 85);
assert.ok(lo.opacity >= 0 && hi.opacity <= 100);
// Tipos inválidos no rompen: NaN, strings, orden desconocido
const bad = norm({ picks: 'a', bans: NaN, masteryWeight: undefined, sort: 'otro', compact: 'si' });
assert.equal(bad.picks, D.picks); assert.equal(bad.bans, D.bans); assert.equal(bad.sort, D.sort); assert.equal(bad.compact, D.compact);
// Valores válidos se conservan
const ok = norm({ picks: 12, compact: true, collapseBans: true, showReasons: false });
assert.equal(ok.picks, 12); assert.equal(norm({ sort: 'lane' }).sort, 'total'); assert.equal(ok.compact, true); assert.equal(ok.collapseBans, true); assert.equal(ok.showReasons, false);
// Idempotencia
assert.deepEqual(norm(ok), ok);
console.log('PASS  overlay settings (límites, tipos inválidos, idempotencia)');
