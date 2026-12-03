/**
 * Pruebas unitarias de robustez UI:
 *  - SectionErrorBoundary: captura errores, muestra UI en español y recupera con "Reintentar" o cambio de resetKey.
 *  - fetchIntegrationCapabilitiesWithStatus: distingue fallback local vs respuesta real del servidor.
 */
import { JSDOM } from 'jsdom';

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed++;
};

async function run() {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', {
    url: 'http://localhost/',
    pretendToBeVisual: true,
  });
  const g = globalThis as Record<string, unknown>;
  g.window = dom.window;
  g.document = dom.window.document;
  g.localStorage = dom.window.localStorage;
  Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true });
  for (const k of [
    'Element',
    'HTMLElement',
    'Node',
    'SVGElement',
    'Event',
    'MouseEvent',
    'KeyboardEvent',
    'CustomEvent',
    'DocumentFragment',
  ]) {
    const val = (dom.window as unknown as Record<string, unknown>)[k];
    if (val) g[k] = val;
  }
  g.IS_REACT_ACT_ENVIRONMENT = true;

  const origConsoleError = console.error;
  const capturedErrors: string[] = [];
  console.error = (...args: unknown[]) => {
    capturedErrors.push(args.map(String).join(' '));
  };

  try {
    const React = (await import('react')).default;
    const { act } = await import('react');
    const { createRoot } = await import('react-dom/client');
    const { SectionErrorBoundary } = await import('../src/components/SectionErrorBoundary');
    const { fetchIntegrationCapabilitiesWithStatus } = await import('../src/services/riotClient');

    const container = document.getElementById('root')!;
    const root = createRoot(container);

    let shouldThrow = true;
    let resetCalls = 0;
    function VolatileChild({ label }: { label: string }) {
      if (shouldThrow) {
        throw new Error('Fallo simulado de render');
      }
      return React.createElement('div', { 'data-testid': 'healthy-child' }, label);
    }

    await act(async () => {
      root.render(
        React.createElement(
          SectionErrorBoundary,
          {
            sectionName: 'Tablero de Draft',
            resetKey: 'tab-1',
            onReset: () => {
              resetCalls += 1;
              shouldThrow = false;
            },
          },
          React.createElement(VolatileChild, { label: 'Tablero operativo' })
        )
      );
    });

    const alertEl = container.querySelector('[role="alert"]');
    ok(Boolean(alertEl), 'SectionErrorBoundary renderiza contenedor role="alert" al fallar un hijo');
    ok(
      (alertEl?.textContent || '').includes('Error en Tablero de Draft') &&
        (alertEl?.textContent || '').includes('Fallo simulado de render'),
      'SectionErrorBoundary muestra título en español y mensaje del error'
    );

    const retryBtn = container.querySelector('[data-testid="section-error-retry"]') as HTMLButtonElement | null;
    ok(Boolean(retryBtn) && /Reintentar/i.test(retryBtn?.textContent || ''), 'Botón Reintentar presente');

    await act(async () => {
      retryBtn?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
    });

    ok(resetCalls === 1, 'onReset se ejecuta al pulsar Reintentar');
    ok(
      container.querySelector('[data-testid="healthy-child"]')?.textContent === 'Tablero operativo',
      'SectionErrorBoundary recupera el contenido sano tras pulsar Reintentar'
    );

    // Verificar recuperación automática por cambio de resetKey
    shouldThrow = true;
    await act(async () => {
      root.render(
        React.createElement(
          SectionErrorBoundary,
          { sectionName: 'Preparación de Equipo', resetKey: 'sec-a' },
          React.createElement(VolatileChild, { label: 'Vista A' })
        )
      );
    });
    ok(Boolean(container.querySelector('[role="alert"]')), 'Vuelve a capturar error en resetKey=sec-a');

    shouldThrow = false;
    await act(async () => {
      root.render(
        React.createElement(
          SectionErrorBoundary,
          { sectionName: 'Preparación de Equipo', resetKey: 'sec-b' },
          React.createElement(VolatileChild, { label: 'Vista B' })
        )
      );
    });
    ok(
      container.querySelector('[data-testid="healthy-child"]')?.textContent === 'Vista B',
      'SectionErrorBoundary limpia el error automáticamente al cambiar resetKey'
    );

    // Verificar fetchIntegrationCapabilitiesWithStatus frente a error HTTP y éxito
    g.fetch = async () => new Response('error', { status: 503 });
    const failedCaps = await fetchIntegrationCapabilitiesWithStatus();
    ok(failedCaps.fromServer === false, 'fetchIntegrationCapabilitiesWithStatus marca fromServer=false ante HTTP 503');

    g.fetch = async () =>
      new Response(
        JSON.stringify({
          googleOAuthConfigured: false,
          riotApiConfigured: true,
          riotRsoConfigured: false,
          databaseConfigured: true,
          databaseMode: 'POSTGRESQL',
          emailDeliveryConfigured: false,
          roflBinaryParserConfigured: false,
          workspaceStorageMode: 'CLOUD_POSTGRES',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    const okCaps = await fetchIntegrationCapabilitiesWithStatus();
    ok(
      okCaps.fromServer === true &&
        okCaps.capabilities.databaseMode === 'POSTGRESQL' &&
        okCaps.capabilities.riotApiConfigured === true,
      'fetchIntegrationCapabilitiesWithStatus refleja capacidades reales cuando el servidor responde 200'
    );

    await act(async () => {
      root.unmount();
    });
  } finally {
    console.error = origConsoleError;
  }
}

run()
  .catch((err: unknown) => {
    console.error(err);
    ok(false, `test_ui_robustness sin excepciones: ${err instanceof Error ? err.message : String(err)}`);
  })
  .finally(() => {
    console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas pasaron');
    process.exit(failed ? 1 : 0);
  });
