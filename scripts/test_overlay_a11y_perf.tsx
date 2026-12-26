/**
 * Task D — Verifica accesibilidad básica (role="status", botones deshabilitados cuando
 * la actualización está diferida, texto claro para descarga corrupta, focus-visible)
 * y microbenchmark de estabilidad de companionDraftCacheKey en un draft de 12 pasos.
 */
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../src/i18n';
import { UpdateBanner, UpdateSettingsRow, type UpdateApi } from '../src/companion/updateState';
import { OverlayWelcome } from '../src/companion/OverlayWelcome';
import { companionDraftCacheKey, mapLcuSession, type LcuSession } from '../src/companion/lcuMapper';
import { DEMO_SESSION } from '../src/companion/demoSession';

const mkApi = (info: UpdateApi['info']): UpdateApi => ({
  info,
  installedVersion: '0.2.5',
  check: () => {},
  install: () => {},
  supported: true,
});

// 1. UpdateBanner con actualización diferida durante draft/partida
const deferredHtml = renderToStaticMarkup(
  React.createElement(LanguageProvider, null, React.createElement(UpdateBanner, { api: mkApi({ kind: 'ready', version: '0.2.6', deferred: true }) })),
);
assert.ok(deferredHtml.includes('role="status"'), 'UpdateBanner debe anunciar con role="status"');
assert.ok(deferredHtml.includes('data-deferred="true"'), 'UpdateBanner debe marcar data-deferred="true"');
assert.ok(deferredHtml.includes('disabled=""'), 'El botón de reiniciar debe estar deshabilitado durante draft/partida');
assert.ok(/terminar|after the draft/i.test(deferredHtml), 'Debe explicar que se instalará al terminar el draft/partida');

// 2. UpdateBanner listo para instalar (no diferido)
const readyHtml = renderToStaticMarkup(
  React.createElement(LanguageProvider, null, React.createElement(UpdateBanner, { api: mkApi({ kind: 'ready', version: '0.2.6', deferred: false }) })),
);
assert.ok(readyHtml.includes('data-deferred="false"'));
assert.ok(!readyHtml.includes('disabled=""'), 'El botón debe estar habilitado cuando no hay draft/partida');
assert.ok(readyHtml.includes('focus-visible:ring-1'), 'Botón debe tener estilo de foco visible');

// 3. UpdateSettingsRow ante descarga corrupta vs error genérico
const corruptHtml = renderToStaticMarkup(
  React.createElement(LanguageProvider, null, React.createElement(UpdateSettingsRow, { api: mkApi({ kind: 'error', errorReason: 'corrupt' }) })),
);
assert.ok(corruptHtml.includes('role="status"'), 'UpdateSettingsRow status debe tener role="status"');
assert.ok(/dañada|corrupted/i.test(corruptHtml), 'Descarga corrupta debe mostrar mensaje claro');

const genericErrHtml = renderToStaticMarkup(
  React.createElement(LanguageProvider, null, React.createElement(UpdateSettingsRow, { api: mkApi({ kind: 'error', errorReason: 'other' }) })),
);
assert.ok(!/dañada|corrupted/i.test(genericErrHtml), 'Error genérico no debe mostrarse como descarga corrupta');

// 4. OverlayWelcome tiene sección etiquetada y aviso con role="status"
const welcomeHtml = renderToStaticMarkup(
  React.createElement(LanguageProvider, null, React.createElement(OverlayWelcome, { status: 'CLIENT_CLOSED', hasAccount: false, demo: false })),
);
assert.ok(welcomeHtml.includes('aria-label='), 'OverlayWelcome debe tener aria-label');
assert.ok(welcomeHtml.includes('role="status"'), 'Aviso de estado vacío debe tener role="status"');

// 5. Microbenchmark: 120 ticks de polling del reloj (solo cambia timer) deben producir 1 sola clave de caché
const t0 = performance.now();
const keys = new Set<string>();
for (let i = 0; i < 120; i++) {
  const polled: LcuSession = {
    ...DEMO_SESSION,
    timer: { ...DEMO_SESSION.timer, adjustedTimeLeftInPhase: Math.max(0, 30_000 - i * 250) },
  };
  keys.add(companionDraftCacheKey(mapLcuSession(polled)));
}
const elapsedMs = performance.now() - t0;
assert.equal(keys.size, 1, '120 polls de timer sin cambios en el draft deben generar 1 sola clave de caché (0 recálculos redundantes)');
assert.ok(elapsedMs < 500, `120 mapeos + claves tardaron demasiado: ${elapsedMs.toFixed(1)} ms`);

console.log(`PASS  overlay a11y + render cache perf (120 timer polls → 1 cache key en ${elapsedMs.toFixed(1)} ms).`);
