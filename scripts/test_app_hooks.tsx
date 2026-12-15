/**
 * Protege la integración React: (1) chequeo estático del orden de Hooks en App y
 * (2) render real en jsdom pasando por carga → cargado → cambios de modo.
 * Ejecutar: npm run test:hooks   (requiere jsdom: npm i -D jsdom)
 */
import fs from 'node:fs';
import ts from '@typescript/typescript6';
import { JSDOM } from 'jsdom';

let failed = 0;
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };

/* 1. Estático: ningún Hook en el cuerpo de un componente después de un retorno temprano */
function staticHookOrder(file: string, components: string[]) {
  const src = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const isHookCall = (n: ts.Node): boolean => {
    let found = false;
    const walk = (x: ts.Node) => {
      if (ts.isArrowFunction(x) || ts.isFunctionExpression(x) || ts.isFunctionDeclaration(x)) return; // callbacks anidados
      if (ts.isCallExpression(x)) {
        const t = x.expression.getText();
        if (/^(React\.)?use[A-Z]\w*$/.test(t)) found = true;
      }
      ts.forEachChild(x, walk);
    };
    walk(n);
    return found;
  };
  const hasReturn = (n: ts.Node): boolean => {
    let r = false;
    const walk = (x: ts.Node) => {
      if (ts.isArrowFunction(x) || ts.isFunctionExpression(x) || ts.isFunctionDeclaration(x)) return;
      if (ts.isReturnStatement(x)) r = true;
      ts.forEachChild(x, walk);
    };
    walk(n);
    return r;
  };
  const issues: string[] = [];
  src.forEachChild(top => {
    if (!ts.isFunctionDeclaration(top) || !top.name || !components.includes(top.name.text) || !top.body) return;
    let early = false;
    for (const st of top.body.statements) {
      if (early && isHookCall(st)) issues.push(`${top.name.text}: Hook tras retorno temprano en línea ${src.getLineAndCharacterOfPosition(st.getStart()).line + 1}`);
      if (ts.isIfStatement(st) && hasReturn(st)) early = true;
    }
    // Hooks dentro de condicionales/bucles
    const walkCond = (x: ts.Node, inCond: boolean) => {
      if (ts.isArrowFunction(x) || ts.isFunctionExpression(x) || ts.isFunctionDeclaration(x)) return;
      if (inCond && ts.isCallExpression(x) && /^(React\.)?use[A-Z]\w*$/.test(x.expression.getText())) issues.push(`${top.name!.text}: Hook condicional en línea ${src.getLineAndCharacterOfPosition(x.getStart()).line + 1}`);
      const cond = inCond || ts.isIfStatement(x) || ts.isConditionalExpression(x) || ts.isForStatement(x) || ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken;
      ts.forEachChild(x, c => walkCond(c, cond));
    };
    top.body.statements.forEach(s => walkCond(s, false));
  });
  return issues;
}
for (const [file, comps] of [
  ['src/App.tsx', ['App']],
  ['src/components/DecisionCenter.tsx', ['DecisionCenter']],
  ['src/components/CounterfactualPanel.tsx', ['CounterfactualPanel']],
  ['src/components/DraftReplayModal.tsx', ['DraftReplayModal']],
] as [string, string[]][]) {
  const issues = staticHookOrder(file, comps);
  ok(issues.length === 0, `orden de Hooks estable en ${file}${issues.length ? ' → ' + issues.join('; ') : ''}`);
}

/* 2. Render real en jsdom */
async function renderTest() {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
  const g = globalThis as Record<string, unknown>;
  const domWin = dom.window as unknown as Record<string, unknown>;
  g.window = dom.window; g.document = dom.window.document; g.localStorage = dom.window.localStorage;
  Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true });
  for (const k of ['Element', 'HTMLElement', 'Node', 'SVGElement', 'Event', 'MouseEvent', 'KeyboardEvent', 'CustomEvent', 'MutationObserver', 'getComputedStyle', 'DOMParser', 'HTMLInputElement', 'DocumentFragment', 'Image']) { if (domWin[k]) g[k] = domWin[k]; }
  g.IS_REACT_ACT_ENVIRONMENT = true;
  g.requestAnimationFrame = (cb: () => void) => setTimeout(cb, 0); g.cancelAnimationFrame = clearTimeout;
  g.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  g.IntersectionObserver = g.ResizeObserver;
  dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList));
  g.matchMedia = dom.window.matchMedia;
  g.fetch = () => Promise.reject(new Error('offline (test)')); // fuerza el roster oficial local
  dom.window.fetch = g.fetch as typeof fetch;
  dom.window.scrollTo = () => {};
  g.scrollTo = () => {};

  const errors: string[] = [];
  const origErr = console.error;
  console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };

  const React = (await import('react')).default;
  const { createRoot } = await import('react-dom/client');
  const { act } = await import('react');
  const { default: App } = await import('../src/App');

  const container = document.getElementById('root')!;
  const root = createRoot(container);
  const settle = async (ms = 300) => { await act(async () => { await new Promise(r => setTimeout(r, ms)); }); };

  await act(async () => { root.render(React.createElement(App)); });
  const loadingRx = /Initializing Strategic Engine|Cargando Draftmaster/i;
  const loadingShown = loadingRx.test(container.textContent || '');
  for (let i = 0; i < 60 && loadingRx.test(container.textContent || ''); i++) await settle(500); // el fetch offline reintenta con backoff
  const loaded = !loadingRx.test(container.textContent || '') && container.querySelectorAll('button').length > 3;
  if (!loaded) console.log('DOM:', (container.textContent || '').slice(0, 300), '| buttons', container.querySelectorAll('button').length);
  ok(loaded, `App pasa de carga a cargada (pantalla de carga mostrada: ${loadingShown})`);

  // Recorre botones de la pantalla (cambios de modo / inicio de draft) sin cerrar modales destructivos
  const labels = ['Sandbox', 'Freeform', 'Tournament', 'Torneo', 'Escenario', 'Scenario', 'Libre', 'Iniciar', 'Comenzar', 'Empezar', 'Construir', 'Builder'];
  let clicks = 0;
  for (let round = 0; round < 6; round++) {
    const btns = Array.from(container.querySelectorAll('button')).filter(b => labels.some(l => (b.textContent || '').toLowerCase().includes(l.toLowerCase())));
    const target = btns[round % Math.max(1, btns.length)];
    if (!target) break;
    await act(async () => { target.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
    await settle(250);
    clicks++;
  }
  const hookErrors = errors.filter(e => /order of Hooks|Rendered more hooks|Rendered fewer hooks/i.test(e));
  console.error = origErr;
  ok(hookErrors.length === 0, `sin errores de orden de Hooks tras ${clicks} cambios de modo/estado${hookErrors[0] ? ': ' + hookErrors[0].slice(0, 160) : ''}`);
  ok(!errors.some(e => /The above error occurred|Uncaught/i.test(e)), 'sin errores de render no capturados');
  await act(async () => root.unmount());
}

renderTest()
  .catch(e => { console.error(e); ok(false, 'render de App sin excepciones: ' + (e?.message || e)); })
  .finally(() => { console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas pasaron'); process.exit(failed ? 1 : 0); });
