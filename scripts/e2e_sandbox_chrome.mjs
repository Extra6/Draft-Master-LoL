// Verificación E2E con Chrome/Chromium real (sin dependencias): npm run build && PORT=3111 npm start & luego npm run test:e2e
// Escribe capturas y resultado en /tmp/e2e.
import { spawn } from 'node:child_process';
import fs from 'node:fs';

fs.mkdirSync('/tmp/e2e', { recursive: true });
const chromeCandidates = [
  process.env.CHROME_BIN,
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
  'google-chrome',
  'chromium',
  'chromium-browser',
].filter(Boolean);
const chromeBin = chromeCandidates.find(p => !p.startsWith('/') || fs.existsSync(p)) || 'google-chrome';

const port = 9333;
const chrome = spawn(
  chromeBin,
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    `--remote-debugging-port=${port}`,
    '--window-size=1500,1000',
    '--user-data-dir=/tmp/e2e/profile',
    'about:blank',
  ],
  { stdio: 'ignore' }
);

const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws;
let id = 0;
const pending = new Map();
const logs = [];

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const pg = t.find(x => x.type === 'page');
      if (pg) {
        ws = new WebSocket(pg.webSocketDebuggerUrl);
        await new Promise(r => (ws.onopen = r));
        return;
      }
    } catch {}
    await sleep(250);
  }
  throw new Error(`No se pudo conectar a CDP (${chromeBin})`);
}

const send = (method, params = {}) =>
  new Promise(r => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });

const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) return 'ERR ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
  return r.result?.result?.value;
};

// Espera al menos `min` ms y luego a que el DOM deje de mutar 150 ms (tope 3 s): reemplaza los sleeps fijos.
const settle = async (min = 250) => {
  await sleep(min);
  await ev(`new Promise(res => { let t = setTimeout(done, 150); const cap = setTimeout(done, 800); const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(done, 150); }); mo.observe(document.documentElement, { subtree: true, childList: true, characterData: false }); function done() { mo.disconnect(); clearTimeout(t); clearTimeout(cap); res(true); } })`);
};

const shot = async name => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`/tmp/e2e/${name}.png`, Buffer.from(r.result.data, 'base64'));
};

const waitFor = async (expr, ms = 25000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if (await ev(expr)) return true;
    await settle(250);
  }
  return false;
};

const out = [];
let failures = 0;
const step = (name, ok, detail = '') => {
  const line = `${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ` (${detail})` : ''}`;
  out.push(line);
  console.log(line);
  if (!ok) failures++;
};

try {
  await connect();
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    } else if (m.method === 'Runtime.exceptionThrown') {
      logs.push('EXC: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      logs.push('console.error: ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 200));
    }
  };

  await send('Runtime.enable');
  await send('Page.enable');
  // El service worker (PWA) se actualiza tras cada build y recarga la página a mitad de la prueba: se lo ignora para que la corrida sea determinista.
  await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  // Detecta claves de traducción sin resolver visibles en pantalla (p. ej. "profile.role.ADC") en cualquier pantalla visitada.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `setInterval(() => { try { const m = document.body && document.body.innerText.match(/\\b(?:profile|hist|md|lm|board|nav|drawer|vod|mix|coachp|teamPrep|labs|settings|app|mc|hub|common)\\.[A-Za-z][A-Za-z0-9_]*(?:\\.[A-Za-z0-9_]+)*\\b/); if (m && !window.__rk) { window.__rk = 1; console.error('CLAVE i18n SIN RESOLVER visible: ' + m[0]); } } catch (e) {} }, 600);` });
  // Aislamiento: el perfil de Chrome persiste entre ejecuciones; se limpia el origen para que Team Prep arranque vacío.
  await send('Storage.clearDataForOrigin', { origin: `http://localhost:${process.env.PORT || 3111}`, storageTypes: 'local_storage,indexeddb,cache_storage' }).catch(() => {});
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?sandbox=1` });

  step('01. Entra directo al Sandbox sin Decision Center (eliminado del sandbox)', await waitFor(`!!document.querySelector('#secondary-menu-trigger') && document.querySelectorAll('#decision-center').length === 0`, 45000));
  step(
    '02. Barra superior con menús por grupo (Draftear, Analizar, Laboratorios, Equipo); sin botón Sandbox ni menú emergente',
    await ev(`document.querySelectorAll('[data-testid^="nav-group-"]').length === 4 && !document.querySelector('[role="dialog"][aria-modal="true"]') && !document.querySelector('[data-testid="nav-sandbox-btn"]')`)
  );
  await shot('01_sandbox_direct');
  step('03. Sin panel duplicado ai-strategic-counsel', await ev(`!document.querySelector('#ai-strategic-counsel')`));

  const click = async expr => {
    // El elemento puede no existir todavía (re-render de React bajo carga): se espera hasta ~8 s antes de darlo por ausente.
    let r = null;
    for (let i = 0; i < 32; i++) {
      r = await ev(`(()=>{const e=(${expr});if(!e)return null;e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();if(b.width===0&&b.height===0)return null;return [b.x+b.width/2,b.y+b.height/2]})()`);
      if (r && typeof r !== 'string') break;
      await settle(250);
    }
    if (!r || typeof r === 'string') return false;
    for (const t of ['mousePressed', 'mouseReleased']) {
      await send('Input.dispatchMouseEvent', { type: t, x: r[0], y: r[1], button: 'left', clickCount: 1 });
    }
    await settle(220);
    return true;
  };
  const setInput = (selector, val) =>
    ev(`(()=>{const i=document.querySelector(${JSON.stringify(selector)});if(!i)return false;const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,${JSON.stringify(val)});i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);

  const slotExpr = (side, role) =>
    `[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();const t=(e.innerText||'');return r.width>140&&r.width<280&&r.height>40&&r.height<260&&(${side === 'BLUE' ? 'r.x<300' : 'r.x>1180'})&&t.trim().toUpperCase().startsWith(${JSON.stringify(role)})}).sort((a,b)=>a.getBoundingClientRect().width*a.getBoundingClientRect().height-b.getBoundingClientRect().width*b.getBoundingClientRect().height)[0]`;

  const pickChamp = async name => {
    await setInput('input[placeholder^="Buscar camp"]', name);
    await waitFor(`!![...document.querySelectorAll('img')].find(img=>img.alt===${JSON.stringify(name)}&&!img.closest('#decision-center'))`, 5000);
    return click(`[...document.querySelectorAll('img')].find(img=>img.alt===${JSON.stringify(name)}&&!img.closest('#decision-center'))`);
  };
  const place = async (side, role, name) => {
    const a = await click(slotExpr(side, role));
    const b = await pickChamp(name);
    await settle(350);
    return a && b;
  };
  const slotCardExpr = (side, role, requireSelector) =>
    `[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();const t=(e.innerText||'');return r.width>140&&r.width<280&&r.height>40&&r.height<260&&(${side === 'BLUE' ? 'r.x<300' : 'r.x>1180'})&&t.trim().toUpperCase().startsWith(${JSON.stringify(role)})${requireSelector ? `&&!!e.querySelector(${JSON.stringify(requireSelector)})` : ''}}).sort((a,b)=>a.getBoundingClientRect().width*a.getBoundingClientRect().height-b.getBoundingClientRect().width*b.getBoundingClientRect().height)[0]`;

  const clearSlot = async (side, role) => {
    const ok = await click(`(${slotCardExpr(side, role, 'button[title="Limpiar selección"]')})?.querySelector('button[title="Limpiar selección"]')`);
    await settle(300);
    return ok;
  };

  // Lee un texto esperando (hasta ms) a que cumpla la expresión regular; devuelve el último valor leído.
  const settleText = async (expr, re, ms = 4000) => {
    const t0 = Date.now();
    let v = '';
    while (Date.now() - t0 < ms) { v = (await ev(expr)) || ''; if (re.test(v)) return v; await sleep(200); }
    return v;
  };
  const text = () => ev(`document.body.innerText`);
  // Escenario 4: Interacción condicionada por posición y trayectoria (Alistar W + Veigar E)
  await clearSlot('BLUE', 'TOP');
  await clearSlot('RED', 'MID');
  await place('BLUE', 'SUPPORT', 'Alistar');
  await place('BLUE', 'ADC', 'Veigar');
  await waitFor(`!!document.querySelector('#interactions-panel')`, 5000);
  await click(`document.querySelector('#interactions-panel button')`);
  await settle(250);
  const ip = await ev(`document.querySelector('#interactions-panel')?.innerText || ''`);
  step(
    '06. Interacción condicionada por trayectoria (Alistar+Veigar) muestra requisitos, trayectoria y advertencia No verificado',
    /Condicional ejecutable/i.test(ip) && /No verificado/i.test(ip) && /Trayectoria:/i.test(ip) && /Limitaciones:/i.test(ip)
  );
  await shot('04_trayectoria_no_verificada');

  // Escenario 3: rol desconocido mediante el toggle '?' (la tarjeta lo marca SIN CONFIRMAR)
  await clearSlot('BLUE', 'SUPPORT');
  await clearSlot('BLUE', 'MID');
  await place('RED', 'SUPPORT', 'Morgana');
  if (!(await waitFor(`!!(${slotCardExpr('RED', 'SUPPORT', 'button[data-testid="toggle-role-confirmed"]')})`, 4000))) { await sleep(1500); await place('RED', 'SUPPORT', 'Morgana'); }
  const morganaPlaced = await waitFor(`!!(${slotCardExpr('RED', 'SUPPORT', 'button[data-testid="toggle-role-confirmed"]')})`, 20000);
  const toggleOk = await click(`(${slotCardExpr('RED', 'SUPPORT', 'button[data-testid="toggle-role-confirmed"]')})?.querySelector('button[data-testid="toggle-role-confirmed"]')`);
  const redCardText = await settleText(`(${slotCardExpr('RED', 'SUPPORT', 'button[data-testid="toggle-role-confirmed"]')})?.innerText || ''`, /SIN CONFIRMAR/i, 8000);
  step('09. Rol desconocido (?): la tarjeta marca SIN CONFIRMAR', toggleOk && /SIN CONFIRMAR/i.test(redCardText),
    // Diagnóstico: distingue "Morgana nunca se colocó" / "no se pudo pulsar el toggle" / "se pulsó pero el texto no cambió".
    toggleOk && /SIN CONFIRMAR/i.test(redCardText) ? '' : `diag: colocada=${morganaPlaced} toggleClick=${toggleOk} texto=${JSON.stringify(redCardText.slice(0, 120))}`);
  await shot('06_roles_desconocidos');
  await clearSlot('RED', 'SUPPORT');

  // Escenario 8: Cambio de rol, deshacer, análisis de ban, bans (Azul y Rojo) y autocompletar hasta draft completo
  await clearSlot('BLUE', 'TOP');
  await clearSlot('BLUE', 'JUNGLE');
  await place('BLUE', 'TOP', 'Poppy');
  const roleSwapOk = await click(`(${slotCardExpr('BLUE', 'TOP', 'button[title="Cambiar rol a JUNGLE"]')})?.querySelector('button[title="Cambiar rol a JUNGLE"]')`);
  const poppyInJng = await settleText(`(${slotExpr('BLUE', 'JUNGLE')})?.innerText || ''`, /POPPY/i);
  step('10. Cambio de rol mueve Poppy TOP -> JUNGLE', roleSwapOk && /POPPY/i.test(poppyInJng));

  await click(`document.querySelector('[data-testid="settings-trigger-btn"]')`);
  await settle(300);
  const undoOk = await click(`[...document.querySelectorAll('[data-testid="settings-draft-actions"] button')].find(b=>/Deshacer/i.test(b.textContent))`);
  const poppyBackTop = await settleText(`(${slotExpr('BLUE', 'TOP')})?.innerText || ''`, /POPPY/i);
  step('11. Deshacer revierte el cambio de rol', undoOk && /POPPY/i.test(poppyBackTop));

  const banBlueOk = await click(`[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>28&&r.width<64&&r.height>28&&r.height<64&&r.y<150&&r.x>360&&r.x<700})[0]`);
  await pickChamp('Zed');
  await settle(300);
  const banRedOk = await click(`[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>28&&r.width<64&&r.height>28&&r.height<64&&r.y<150&&r.x>780&&r.x<1150})[0]`);
  await pickChamp('Syndra');
  await settle(300);
  step('12b. Bans Azul y Rojo colocados correctamente', banBlueOk && banRedOk);
  await shot('07_bans_y_roles');

  // Autocompletar → draft completo
  await click(`document.querySelector('[data-testid="settings-trigger-btn"]')`);
  await settle(300);
  await click(`[...document.querySelectorAll('[data-testid="settings-draft-actions"] button')].find(b=>/Autocompletar/i.test(b.textContent))`);
  await waitFor(`/Evaluación del Draft|VALOR GLOBAL/i.test(document.body.innerText)`, 20000);
  const t = await text();
  await shot('08_completo');
  step('13. Autocompletar completa el draft y muestra evaluación final', /Evaluación del Draft|VALOR GLOBAL/i.test(t));

  // Escenario 13b (regresión): un segundo draft completo también debe mostrar resultados finales.
  // Bug previo: un flag que nunca se reiniciaba dejaba sin evaluación a todo draft posterior al primero.
  await click(`[...document.querySelectorAll('button')].filter(b=>b.closest('[role="dialog"], .fixed') && b.querySelector('svg') && !b.textContent.trim())[0]`);
  await waitFor(`!/Evaluación del Draft/i.test(document.body.innerText)`, 4000);
  await click(`document.querySelector('[data-testid="settings-trigger-btn"]')`);
  await settle(300);
  await click(`[...document.querySelectorAll('[data-testid="settings-draft-actions"] button')].find(b=>/Deshacer/i.test(b.textContent))`);
  await settle(500);
  await click(`document.querySelector('[data-testid="settings-trigger-btn"]')`);
  await settle(300);
  await click(`[...document.querySelectorAll('[data-testid="settings-draft-actions"] button')].find(b=>/Autocompletar/i.test(b.textContent))`);
  const second = await waitFor(`/Evaluación del Draft|VALOR GLOBAL/i.test(document.body.innerText)`, 20000);
  await shot('08b_completo_segunda_vez');
  step('13b. Un segundo draft completo (tras deshacer) vuelve a mostrar la evaluación final', second);

  // Escenario 15b: el modo práctica abre (sin datos reales muestra el estado vacío con instrucciones; con datos, el reto).
  await click(`[...document.querySelectorAll('button')].find(b=>/Ver Tablero/i.test(b.textContent))`);
  await settle(300);
try {
  if (!(await ev(`!!document.querySelector('[data-testid="open-practice"]')`))) {
    await click(`document.querySelector('[data-testid="settings-trigger-btn"]')`);
    await waitFor(`!!document.querySelector('[data-testid="open-practice"]')`, 4000);
  }
  await click(`document.querySelector('[data-testid="open-practice"]')`);
  const pr = await waitFor(`!!document.querySelector('[data-testid="practice-modal"]') && /Modo práctica/i.test(document.body.innerText)`, 5000);
  await shot('15b_practica');
  step('15b. Modo práctica abre (estado vacío o reto)', pr, pr ? '' : (await ev(`document.body.innerText.slice(0,200)`)));
} catch (e) { step('15b. Modo práctica', false, e.message); }
  await click(`document.querySelector('[data-testid="practice-modal"] button[aria-label="Cerrar"]')`);
  await settle(300);

  // Escenario 14: Menú secundario discreto -> Team Prep (Draft Prep, Team, Roster, Pools, Match History, Stats, Calendar) -> volver al Sandbox
  await click(`[...document.querySelectorAll('button')].find(b=>/Ver Tablero/i.test(b.textContent))`);
  await settle(250);
    const drawerOpened = await waitFor(`!!document.querySelector('#secondary-nav-drawer')`, 3000);
  await ev(`document.querySelector('[data-testid="nav-draft_prep"]').click()`);
  const draftPrepLoaded = await waitFor(`!!document.querySelector('[data-testid="team-prep-workspace"]') && /Fearless Draft/i.test(document.body.innerText)`, 5000);

  // Crear serie Fearless y recorrer las 7 secciones
  await setInput('[data-testid="team-prep-workspace"] input[placeholder^="Nombre de la serie"]', 'Scrim Bo3 Test');
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/Crear serie/i.test(b.textContent))`);
  await settle(200);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Equipo$/i.test(b.textContent.trim()))`);
  const teamOk = await waitFor(`/Taxonomía de roles y permisos/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Plantel$/i.test(b.textContent.trim()))`);
  const rosterOk = await waitFor(`/Coaching y Staff/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Pools de Campeones$/i.test(b.textContent.trim()))`);
  const poolsOk = await waitFor(`/Sincronización Riot API/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Historial de Partidas$/i.test(b.textContent.trim()))`);
  const historyOk = await waitFor(`/Subir \\.rofl/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Estadísticas$/i.test(b.textContent.trim()))`);
  const statsOk = await waitFor(`/Cobertura y desempeño de Pools/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Calendario$/i.test(b.textContent.trim()))`);
  const calendarOk = await waitFor(`/Agenda competitiva/i.test(document.body.innerText)`, 3000);
  await shot('09_team_prep');

  // Volver a Draft Prep y lanzar Juego 1 al Sandbox
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Preparación de Draft$/i.test(b.textContent.trim()))`);
  await waitFor(`/Abrir Juego 1 en Sandbox/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/Abrir Juego 1 en Sandbox/i.test(b.textContent))`);
  const backToSandbox = await waitFor(`!!document.querySelector('[data-testid="sandbox-prep-strip"]')`, 5000);
  await shot('10_sandbox_con_serie');
  step(
    '14. Menú secundario y módulos Team Prep funcionan y vuelven al Sandbox',
    drawerOpened && draftPrepLoaded && teamOk && rosterOk && poolsOk && historyOk && statsOk && calendarOk && backToSandbox,
    `drawer=${drawerOpened}, prep=${draftPrepLoaded}, team=${teamOk}, roster=${rosterOk}, pools=${poolsOk}, hist=${historyOk}, stats=${statsOk}, cal=${calendarOk}, back=${backToSandbox}`
  );

  // Escenario 14b: Fearless Draft J1 -> J2 (auto-sync, bloqueo en PICK y BAN, DecisionCenter y desvinculación)
  await place('BLUE', 'TOP', 'Ornn');
  await place('RED', 'TOP', 'Aatrox');
  // Guardar dos veces el mismo draft en Match History (no debe duplicarse)
  await click(`document.querySelector('[data-testid="sandbox-prep-strip"] button[title^="Guardar el estado actual"]')`);
  await settle(300);
  await click(`document.querySelector('[data-testid="sandbox-prep-strip"] button[title^="Guardar el estado actual"]')`);
  await settle(300);

  // Abrir Draft Prep -> Juego 2 -> Abrir Juego 2 en Sandbox
  await click(`[...document.querySelectorAll('[data-testid="sandbox-prep-strip"] button')].find(b=>/Preparación de Draft/i.test(b.textContent))`);
  await waitFor(`/Juego 2/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Juego 2 /i.test(b.textContent.trim()))`);
  await waitFor(`/Abrir Juego 2 en Sandbox/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/Abrir Juego 2 en Sandbox/i.test(b.textContent))`);
  const g2FearlessLoaded = await waitFor(`/2 bloqueados por Fearless/i.test(document.querySelector('[data-testid="sandbox-prep-strip"]')?.innerText || '')`, 5000);

  // Comprobar bloqueo visual/funcional de Ornn tanto en PICK como en BAN
  await setInput('input[placeholder^="Buscar camp"]', 'Ornn');
  await settle(200);
  const ornnDisabledPick = await ev(`(()=>{const img=[...document.querySelectorAll('img')].find(i=>i.alt==='Ornn'&&!i.closest('#decision-center'));return !!img?.closest('.cursor-not-allowed')})()`);
  await click(`[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>28&&r.width<64&&r.height>28&&r.height<64&&r.y<150&&r.x>360&&r.x<700})[0]`);
  await settle(200);
  const ornnDisabledBan = await ev(`(()=>{const img=[...document.querySelectorAll('img')].find(i=>i.alt==='Ornn'&&!i.closest('#decision-center'));return !!img?.closest('.cursor-not-allowed')})()`);
  await setInput('input[placeholder^="Buscar camp"]', '');

  // Desvincular serie y comprobar limpieza de bloqueos
  await waitFor(`!!document.querySelector('[data-testid="detach-series-btn"]')`, 3000);
  await click(`document.querySelector('[data-testid="detach-series-btn"]')`);
  // Espera activa (no sleeps fijos): el desbloqueo depende de un re-render asíncrono; antes fallaba de forma intermitente bajo carga.
  await waitFor(`!document.querySelector('[data-testid="detach-series-btn"]')`, 4000);
  await setInput('input[placeholder^="Buscar camp"]', 'Ornn');
  const ornnUnlockedAfterDetach = await waitFor(`(()=>{const img=[...document.querySelectorAll('img')].find(i=>i.alt==='Ornn'&&!i.closest('#decision-center'));return !!img && !img.closest('.cursor-not-allowed')})()`, 4000);
  await shot('11_fearless_sandbox');
  step(
    '14b. Fearless J1->J2 bloquea PICK y BAN y limpia al desvincular serie',
    g2FearlessLoaded && ornnDisabledPick && ornnDisabledBan && ornnUnlockedAfterDetach,
    `g2=${g2FearlessLoaded}, disPick=${ornnDisabledPick}, disBan=${ornnDisabledBan}, detach=${ornnUnlockedAfterDetach}`
  );

  // Escenario 14c: Match History sin duplicados y promoción explícita SAVED_DRAFT -> PLAYED_MATCH
    await waitFor(`!!document.querySelector('#secondary-nav-drawer')`, 3000);
  await ev(`document.querySelector('[data-testid="nav-match_history"]').click()`);
  await waitFor(`/Draft guardado \\(sin resultado\\)/i.test(document.body.innerText)`, 4000);
  const savedDraftCount = await ev(`(document.body.innerText.match(/Draft guardado \\(sin resultado\\)/gi) || []).length`);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/Reg\\. WIN/i.test(b.textContent))`);
  const promotedOk = await waitFor(`/Partida disputada/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Estadísticas$/i.test(b.textContent.trim()))`);
  await waitFor(`/Partidas disputadas/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Matches$/i.test(b.textContent.trim()))`);
  const statsMatchesOk = await waitFor(`/Partidas disputadas/i.test(document.body.innerText) && /1W - 0L/i.test(document.body.innerText)`, 3000);
  step(
    '14c. Match History evita duplicados de Sandbox, separa SAVED_DRAFT y actualiza Stats solo tras promoción',
    savedDraftCount === 1 && promotedOk && statsMatchesOk,
    `savedDrafts=${savedDraftCount}, promoted=${promotedOk}, stats=${statsMatchesOk}`
  );

// Escenario 15c: la barra lateral entra DIRECTO a cada modo (sin menús intermedios) y el lobby ya no duplica accesos.
try {
  const openDrawer = async () => { await waitFor(`!!document.querySelector('#secondary-nav-drawer')`, 3000); };
  await openDrawer();
  await ev(`document.querySelector('[data-testid="nav-competitive"]').click()`);
  const comp = await waitFor(`!!document.querySelector('[data-testid="competitive-side-toggle"]')`, 6000);
  const noLobby = await ev(`!/Sala de Preparación Táctica/i.test(document.body.innerText)`);
  step('15c. Barra lateral → Modo Competitivo entra directo (sin menú intermedio)', comp && noLobby === true);
  await openDrawer();
  await ev(`document.querySelector('[data-testid="nav-sandbox"]').click()`);
  const left = await waitFor(`!document.querySelector('[data-testid="competitive-side-toggle"]')`, 6000);
  step('15d. Barra lateral → Sandbox sale del Modo Competitivo', left);
  await openDrawer();
  await ev(`[...document.querySelectorAll('#secondary-nav-drawer button')].find(b=>/Torneo y Escenarios/i.test(b.textContent)).click()`);
  await waitFor(`/Sala de Preparación Táctica/i.test(document.body.innerText)`, 4000);
  const lobbyText = await ev(`document.body.innerText`);
  const clean = !/Constructor Libre|Modo Competitivo \(En Vivo\)|ABRIR SANDBOX|Herramientas secundarias|Laboratorios de Entrenamiento/i.test(lobbyText) && /Draft de Torneo/i.test(lobbyText);
  step('15e. El lobby solo ofrece Torneo/Escenarios (sin Sandbox, Competitivo ni laboratorios duplicados)', clean);
  await shot('15e_lobby_simplificado');
  await openDrawer();
  await ev(`document.querySelector('[data-testid="nav-sandbox"]').click()`);
  await settle(400);
} catch (e) { step('15c. Navegación directa por modos', false, e.message); }

// Escenario 16: un enlace compartido (#d=...) carga el draft en el tablero.
try {
  const payload = Buffer.from(JSON.stringify({ v: 1, b: ['Ahri', 'Vi', null, 'Jinx', 'Lulu'], r: ['Aatrox', null, 'Syndra', 'Ezreal', 'Nami'], bb: ['Zed'], rb: [], t: 0, s: 'BLUE' })).toString('base64url');
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?share=1#d=${payload}` });
  const consumed = await waitFor(`location.hash === ''`, 15000); // el efecto de carga limpia el hash al terminar
  const supText = await settleText(`(${slotExpr('BLUE', 'SUPPORT')})?.innerText || ''`, /LULU/i, 8000);
  const adcText = await settleText(`(${slotExpr('RED', 'ADC')})?.innerText || ''`, /EZREAL/i, 8000);
  step('16. Enlace compartido carga el draft en el tablero (Lulu SUP azul, Ezreal ADC rojo)', consumed && /LULU/i.test(supText) && /EZREAL/i.test(adcText), `${supText.slice(0, 30)} | ${adcText.slice(0, 30)}`);
} catch (e) { step('16. Enlace compartido', false, e.message); }

// Escenario 17: Accesibilidad (nombres en botones, Escape y retorno de foco en modales/drawer)
try {
  await waitFor(`!!document.querySelector('[data-testid="settings-trigger-btn"]') && !!document.querySelector('[data-testid="nav-group-labs"]')`, 15000);
  const missingNames = await ev(`(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => {
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== 'hidden';
    });
    return btns
      .filter(b => !(b.innerText || '').trim() && !b.getAttribute('aria-label') && !b.getAttribute('aria-labelledby'))
      .map(b => b.outerHTML.slice(0, 80));
  })()`);
  const pressEscape = async () => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await settle(250);
  };
    await click(`document.querySelector('[data-testid="nav-group-labs"]')`);
  const drawerFocusIn = await waitFor(`(() => { const m = document.querySelector('[data-testid="nav-group-labs"]').parentElement.querySelector('[role="menu"]'); return !!m && getComputedStyle(m).display !== 'none'; })()`, 3000);
  await pressEscape();
  const drawerRestored = await waitFor(`(() => { const m = document.querySelector('[data-testid="nav-group-labs"]').parentElement.querySelector('[role="menu"]'); return !!m && getComputedStyle(m).display === 'none'; })()`, 3000);

  await click(`document.querySelector('[data-testid="settings-trigger-btn"]')`);
  const settingsDialogOpen = await waitFor(`(() => {
    const d = document.querySelector('[role="dialog"][aria-modal="true"]');
    return !!d && d.contains(document.activeElement);
  })()`, 3000);
  await pressEscape();
  const settingsRestored = await waitFor(`!document.querySelector('[role="dialog"][aria-modal="true"]') && document.activeElement?.dataset?.testid === 'settings-trigger-btn'`, 3000);

  step(
    '17. Accesibilidad: botones con nombre accesible, Escape y retorno de foco en drawer y modal',
    Array.isArray(missingNames) && missingNames.length === 0 && drawerFocusIn && drawerRestored && settingsDialogOpen && settingsRestored,
    `missing=${JSON.stringify(missingNames)}, drawerFocus=${drawerFocusIn}, drawerRestore=${drawerRestored}, settingsFocus=${settingsDialogOpen}, settingsRestore=${settingsRestored}`
  );
} catch (e) { step('17. Accesibilidad', false, e.message); }

// Escenario 18: Responsive en 1280px, 768px y 360px sin overflow horizontal en Sandbox ni Team Prep
try {
  const checkViewportOverflow = async (width, height) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
    await settle(250);
    return ev(`({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, ok: document.documentElement.scrollWidth <= window.innerWidth + 1 })`);
  };
  const sb1280 = await checkViewportOverflow(1280, 800);
  const sb768 = await checkViewportOverflow(768, 1024);
  const sb360 = await checkViewportOverflow(360, 740);
  await shot('18_sandbox_360px');

  await send('Emulation.clearDeviceMetricsOverride');
  await settle(200);
    await waitFor(`!!document.querySelector('#secondary-nav-drawer')`, 3000);
  await ev(`document.querySelector('[data-testid="nav-roster"]').click()`);
  await waitFor(`!!document.querySelector('[data-testid="team-prep-workspace"]')`, 4000);
  const tp768 = await checkViewportOverflow(768, 1024);
  const tp360 = await checkViewportOverflow(360, 740);
  await shot('18_team_prep_360px');
  await send('Emulation.clearDeviceMetricsOverride');

  const allOk = sb1280?.ok && sb768?.ok && sb360?.ok && tp768?.ok && tp360?.ok;
  step(
    '18. Diseño responsive sin overflow horizontal (1280px, 768px y 360px)',
    Boolean(allOk),
    `sb1280=${sb1280?.scrollW}/${sb1280?.innerW}, sb768=${sb768?.scrollW}/${sb768?.innerW}, sb360=${sb360?.scrollW}/${sb360?.innerW}, tp768=${tp768?.scrollW}/${tp768?.innerW}, tp360=${tp360?.scrollW}/${tp360?.innerW}`
  );
} catch (e) { step('18. Diseño responsive', false, e.message); }


// Escenario 19: idioma inglés persistido: sin textos españoles en tablero, menú y Team Prep
try {
  await ev(`localStorage.setItem('draftmaster.locale', 'en')`);
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?sandbox=1` });
  await waitFor(`!!document.querySelector('#secondary-menu-trigger')`, 45000);
  const leak = /\b(Guardar|Cancelar|Agregar|Campeón|Jugadores|Sincronización|Configuración|Cerrar|Buscar|Deshacer|Autocompletar)\b/;
  const lang = await ev(`document.documentElement.lang`);
  const boardText = await ev(`document.body.innerText`);
    await waitFor(`!!document.querySelector('#secondary-nav-drawer')`, 3000);
  const drawerText = await ev(`document.querySelector('#secondary-nav-drawer')?.innerText || ''`);
  await ev(`document.querySelector('[data-testid="nav-roster"]').click()`);
  await waitFor(`!!document.querySelector('[data-testid="team-prep-workspace"]')`, 4000);
  await settle(300);
  const prepText = await ev(`document.querySelector('[data-testid="team-prep-workspace"]')?.innerText || ''`);
  const hits = [boardText, drawerText, prepText].map((t) => (t.match(leak) || [])[0] || null);
  step('19. Idioma inglés: sin textos en español en tablero, menú ni Team Prep', hits.every((h) => h === null) && prepText.length > 50, `lang=${lang}, hits=${JSON.stringify(hits)}`);
  await ev(`localStorage.removeItem('draftmaster.locale')`);
} catch (e) { step('19. Idioma inglés', false, e.message); }


// Escenario 20: importar partida real: el modal abre, rechaza IDs inválidos y, con un ID válido sin clave de Riot en el servidor, informa el error sin romper la app
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?sandbox=1` });
  await waitFor(`!!document.querySelector('#secondary-menu-trigger')`, 45000);
    await waitFor(`!!document.querySelector('[data-testid="nav-import-match"]')`, 3000);
  await ev(`document.querySelector('[data-testid="nav-import-match"]').click()`);
  await waitFor(`!!document.querySelector('[data-testid="import-match-modal"]')`, 3000);
  await ev(`(() => { const i = document.querySelector('[data-testid="import-match-input"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'esto no es un id'); i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-testid="import-match-modal"] form').requestSubmit(); })()`);
  await waitFor(`!!document.querySelector('[data-testid="import-match-error"]')`, 3000);
  const invalidMsg = await ev(`document.querySelector('[data-testid="import-match-error"]').innerText`);
  await ev(`(() => { const i = document.querySelector('[data-testid="import-match-input"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'LA2_1234567890'); i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-testid="import-match-modal"] form').requestSubmit(); })()`);
  await sleep(1500);
  const stillOpen = await ev(`!!document.querySelector('[data-testid="import-match-modal"]')`);
  const apiMsg = await ev(`document.querySelector('[data-testid="import-match-error"]')?.innerText || ''`);
  step('20. Importar partida real: valida el ID y muestra el error del servidor sin romper', /LA2_1234567890/.test(invalidMsg) && stillOpen && apiMsg.length > 5 && apiMsg !== invalidMsg, `invalid="${invalidMsg.slice(0,40)}" api="${apiMsg.slice(0,60)}"`);
} catch (e) { step('20. Importar partida real', false, e.message); }


// Escenario 21: móvil (375x667, táctil) en inglés: menú, modal de importar y Team Prep caben en pantalla, sin overflow ni textos en español
try {
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true });
  await ev(`localStorage.setItem('draftmaster.locale', 'en')`);
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?sandbox=1` });
  await waitFor(`!!document.querySelector('#secondary-menu-trigger')`, 45000);
  const leak = /\b(Importar|Guardar|Cargar|Cancelar|Buscar|Borrar|Eliminar|Composición|Composiciones)\b/;
  const overflow = () => ev(`document.documentElement.scrollWidth - window.innerWidth`);
  const o1 = await overflow();
    await waitFor(`!!document.querySelector('[data-testid="nav-import-match"]')`, 3000);
  const drawerLeak = ((await ev(`document.querySelector('#secondary-nav-drawer')?.innerText || ''`)).match(leak) || [])[0] || null;
  await ev(`document.querySelector('[data-testid="nav-import-match"]').click()`);
  await waitFor(`!!document.querySelector('[data-testid="import-match-modal"]')`, 3000);
  const modalFits = await ev(`(() => { const r = document.querySelector('[data-testid="import-match-modal"]').getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; })()`);
  const modalLeak = ((await ev(`document.querySelector('[data-testid="import-match-modal"]').innerText`)).match(leak) || [])[0] || null;
  const o2 = await overflow();
  step('21. Móvil (375px, inglés): menú y modal caben, sin overflow ni textos en español', o1 <= 1 && o2 <= 1 && modalFits && !drawerLeak && !modalLeak, `overflow=${o1}/${o2}, modalFits=${modalFits}, leaks=${drawerLeak}/${modalLeak}`);
} catch (e) { step('21. Móvil', false, e.message); }
try { await send('Emulation.clearDeviceMetricsOverride', {}); await ev(`localStorage.removeItem('draftmaster.locale')`); } catch {}


// Escenario 22: inglés en todas las secciones de Team Prep y en los modales de cuenta y ajustes
try {
  await ev(`localStorage.setItem('draftmaster.locale', 'en')`);
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?sandbox=1` });
  await waitFor(`!!document.querySelector('#secondary-menu-trigger')`, 45000);
  const leak22 = /\b(Guardar|Cancelar|Agregar|Añadir|Campeón|Campeones|Jugadores|Jugador|Sincronización|Configuración|Cerrar|Buscar|Deshacer|Partidas|Historial|Calendario|Estadísticas|Equipo|Eliminar|Editar|Nuevo|Nueva|Sin datos|Cuenta|Ajustes|Iniciar sesión)\b/;
  const found = {};
  // Nombres por defecto guardados como datos del usuario (no son textos de interfaz)
  const seedNames = /Equipo (Principal|Azul|Rojo|Rival)|Mi Equipo|Jugador sin nombre/g;
  for (const id of ['team', 'draft_prep', 'champion_pools', 'match_history', 'stats', 'calendar']) {
        await waitFor(`!!document.querySelector('[data-testid="nav-${id}"]')`, 3000);
    await ev(`document.querySelector('[data-testid="nav-${id}"]').click()`);
    await waitFor(`!!document.querySelector('[data-testid="team-prep-workspace"]')`, 4000);
    await settle(400);
    const txt = (await ev(`document.querySelector('[data-testid="team-prep-workspace"]')?.innerText || ''`)).replace(seedNames, '');
    found[id] = ((txt.match(leak22) || [])[0] && txt.split('\n').filter((l) => leak22.test(l)).slice(0, 2).join(' | ')) || (txt.length > 30 ? null : 'VACÍO');
  }
  for (const [name, trigger, dialog] of [['cuenta', 'account-trigger-btn', '[role="dialog"]'], ['ajustes', 'settings-trigger-btn', '[role="dialog"]']]) {
    await click(`document.querySelector('[data-testid="${trigger}"]')`);
    await waitFor(`!!document.querySelector('${dialog}')`, 4000);
    await settle(300);
    const txt = await ev(`document.querySelector('${dialog}')?.innerText || ''`);
    found[name] = (txt.match(leak22) || [])[0] || (txt.length > 30 ? null : 'VACÍO');
    await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await settle(300);
  }
  step('22. Inglés en todas las secciones de Team Prep y en los modales de cuenta/ajustes', Object.values(found).every((v) => v === null), JSON.stringify(found));
} catch (e) { step('22. Inglés en secciones y modales', false, e.message); }
try { await ev(`localStorage.removeItem('draftmaster.locale')`); } catch {}


// Escenario 23: Counterpick Lab (ADC vs Caitlyn): orden por puntuación, sin magos fuera de rol arriba, supports con efecto real y reinicio al cambiar de rol
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?sandbox=1` });
  await waitFor(`!!document.querySelector('#secondary-menu-trigger')`, 45000);
    await waitFor(`!!document.querySelector('[data-testid="nav-lab-counterpick"]')`, 3000);
  await ev(`document.querySelector('[data-testid="nav-lab-counterpick"]').click()`);
  await waitFor(`!!document.querySelector('[role="dialog"] [data-testid="cp-enemy-list"]')`, 5000);
  const clickBtn = (txt, scope = '[role="dialog"]') => click(`[...document.querySelectorAll('${scope} button')].find((b) => b.innerText.trim() === ${JSON.stringify(txt)})`);
  await clickBtn('ADC');
  await settle(300);
  const nRole = await ev(`document.querySelectorAll('[data-testid="cp-enemy-list"] button').length`);
  await ev(`document.querySelector('[data-testid="cp-only-role"]').click()`);
  await settle(200);
  const nAll = await ev(`document.querySelectorAll('[data-testid="cp-enemy-list"] button').length`);
  await ev(`document.querySelector('[data-testid="cp-only-role"]').click()`);
  await click(`[...document.querySelectorAll('[data-testid="cp-enemy-list"] button')].find((b) => b.innerText.includes('Caitlyn'))`);
  await settle(500);
  const scores = () => ev(`[...document.querySelectorAll('[data-testid="cp-candidates"] > *')].map((el) => { const m = el.innerText.match(/(\\d+(?:\\.\\d+)?)\\/100/); return { name: el.innerText.split('\\n')[0].trim(), score: m ? Number(m[1]) : null }; })`);
  const base = await scores();
  const sorted = base.every((r, i) => i === 0 || r.score <= base[i - 1].score);
  const mages = ['Xerath', 'Swain', 'Hwei', 'Viktor', 'Seraphine', 'Heimerdinger'];
  const topIsMage = base.length > 0 && mages.some((m) => base[0].name.includes(m));
  const hint = await ev(`document.querySelector('[data-testid="cp-bot-hint"]')?.innerText || ''`);
  // Elegir un solo support (el más habitual): la puntuación debe cambiar
  const firstSupport = await ev(`(() => { const sel = [...document.querySelectorAll('[role="dialog"] select')].find((s) => [...s.options].some((o) => o.value === 'Thresh')); return !!sel; })()`);
  await ev(`(() => { const sel = [...document.querySelectorAll('[role="dialog"] select')].find((s) => [...s.options].some((o) => o.value === 'Thresh')); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, 'Thresh'); sel.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await settle(500);
  const withSup = await scores();
  const changed = JSON.stringify(withSup) !== JSON.stringify(base);
  // Cambiar de rol reinicia los compañeros
  await clickBtn('SUPPORT');
  await settle(300);
  await clickBtn('ADC');
  await settle(300);
  const partnerValues = await ev(`[...document.querySelectorAll('[role="dialog"] select')].filter((s) => [...s.options].some((o) => o.value === 'Thresh')).map((s) => s.value)`);
  const ok = nRole > 20 && nAll > nRole && nAll > 40 && base.length >= 1 && sorted && !topIsMage && hint.length > 10 && firstSupport && changed && partnerValues.every((v) => v === '');
  step('23. Counterpick Lab (ADC vs Caitlyn): orden, sin mago arriba, supports con efecto y reinicio al cambiar de rol', ok, JSON.stringify({ nRole, nAll, top: base.slice(0, 3), sorted, topIsMage, changed, partnerValues }));
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
} catch (e) { step('23. Counterpick Lab', false, e.message); }

// Escenario 24: ordenar la grilla de campeones del draft (por winrate meta y alfabético invertido)
try {
  await waitFor(`!!document.querySelector('[data-testid="grid-sort"]')`, 5000);
  const names = () => ev(`[...document.querySelectorAll('[data-champion-id]')].slice(0, 6).map((n) => n.getAttribute('data-champion-id')).join('|')`);
  const setSort = (v) => ev(`(() => { const sel = document.querySelector('[data-testid="grid-sort"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(v)}); sel.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const before = await names();
  await setSort('META_WINRATE');
  await settle(400);
  const wr = await names();
  await setSort('ALPHA');
  await settle(300);
  await click(`document.querySelector('[data-testid="grid-sort-dir"]')`);
  await settle(300);
  const rev = await names();
  step('24. Grilla del draft: ordenar por winrate y alfabético inverso', wr.length > 0 && wr !== rev && rev !== before, JSON.stringify({ before, wr, rev }));
} catch (e) { step('24. Orden de grilla', false, e.message); }

// Escenario 25: durante el draft el rival solo muestra "Pick N" (nunca rol asignado, deducido ni flex)
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?sandbox=1` });
  await waitFor(`!!document.querySelector('#secondary-menu-trigger')`, 45000);
    await waitFor(`!!document.querySelector('[data-testid="nav-competitive"]')`, 3000);
  await ev(`document.querySelector('[data-testid="nav-competitive"]').click()`);
  await waitFor(`!!document.querySelector('[data-champion-id]')`, 8000);
  for (let i = 0; i < 14; i++) {
    await click(`[...document.querySelectorAll('[data-champion-id]')].find((n) => !n.className.includes('cursor-not-allowed'))`);
    await settle(250);
  }
  const labels = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll('[data-testid="draft-card-label"][data-own-team="0"]')].map((n) => n.textContent.trim()))`));
  const done = await ev(`document.body.innerText.includes('Draft completo') || document.body.innerText.includes('Draft complete')`);
  step('25. Rival oculto durante el draft: solo "Pick N"', done || (labels.length > 0 && labels.every((l) => /^Pick \d+$/.test(l))), JSON.stringify(labels));
} catch (e) { step('25. Rival oculto durante el draft', false, e.message); }

// Escenario 26: overlay de la companion app (modo demo en navegador): recomendaciones y rival solo "Pick N"
try {
  // El overlay real es una ventana angosta (480 px): por debajo de 900 px usa la lista; el panel completo se prueba en 26e.
  await send('Emulation.setDeviceMetricsOverride', { width: 480, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1` });
  const ok26 = await waitFor(`document.querySelectorAll('[data-testid="overlay-rec"]').length >= 3`, 30000);
  const enemies = await ev(`document.querySelector('[data-testid="overlay-enemies"]')?.innerText || ''`);
  const turn = await ev(`document.querySelector('[data-testid="overlay-turn"]')?.innerText || ''`);
  const enemyTitles = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll('[data-testid="overlay-enemies"] span[title]')].map((n) => n.title))`));
  const banCards = await ev(`document.querySelectorAll('[data-testid="overlay-bans-recs"] [data-testid="overlay-rec"]').length`);
  step('26. Overlay simple: picks y bans recomendados; rival sin rol (solo Pick N)', ok26 && banCards >= 2 && enemyTitles.includes('Pick 3') && !enemyTitles.some((x) => /\b(TOP|JUNGLA|MID|ADC|SUPPORT)\b/.test(x)) && !/\b(TOP|JUNGLA|MID|ADC|SUPPORT)\b/.test(enemies) && /elegir/i.test(turn), JSON.stringify({ enemyTitles, banCards, turn }));
} catch (e) { step('26. Overlay', false, e.message); }

// Escenario 26c: overlay con ajustes simplificados (solo maestría, diagnóstico, actualización y restablecer; resto fijado de fábrica)
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1` });
  await waitFor(`document.querySelectorAll('[data-testid="overlay-rec"]').length >= 3`, 30000);
  const info = JSON.parse(await ev(`JSON.stringify({ picks: document.querySelectorAll('[data-testid="overlay-picks"] [data-testid="overlay-rec"]').length, bans: document.querySelectorAll('[data-testid="overlay-bans-recs"] [data-testid="overlay-rec"]').length, lane: document.querySelectorAll('[data-testid="overlay-score-lane"]').length, comp: document.querySelectorAll('[data-testid="overlay-score-comp"]').length, total: document.querySelectorAll('[data-testid="overlay-score-total"]').length, banned: document.querySelectorAll('[data-testid="overlay-banned"] img').length })`));
  await click(`document.querySelector('[data-testid="overlay-settings-btn"]')`);
  const hasPanel = await waitFor(`!!document.querySelector('[data-testid="overlay-settings"]')`, 3000);
  const controls = JSON.parse(await ev(`JSON.stringify({ mastery: !!document.querySelector('[data-testid="set-mastery"]'), diag: !!document.querySelector('[data-testid="set-diagnostic"]'), reset: !!document.querySelector('[data-testid="set-reset"]'), picks: !!document.querySelector('[data-testid="set-picks"]'), scores: !!document.querySelector('[data-testid="set-scores"]') })`));
  step('26c. Overlay ampliado: defaults de fábrica y ajustes simplificados', info.picks >= 6 && info.bans >= 4 && info.lane >= 6 && info.total >= 10 && info.banned >= 2 && hasPanel && controls.mastery && controls.diag && controls.reset && !controls.picks && !controls.scores, JSON.stringify({ info, controls }));
} catch (e) { step('26c. Overlay ampliado', false, e.message); }

// Escenario 26d: filas expandibles con el razonamiento, vista compacta y secciones plegables
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1` });
  await waitFor(`document.querySelectorAll('[data-testid="overlay-rec"]').length >= 3`, 30000);
  await click(`document.querySelector('[data-testid="overlay-picks"] [data-testid="overlay-rec-toggle"]')`);
  const detail = await waitFor(`!!document.querySelector('[data-testid="overlay-rec-detail"]')`, 3000);
  const compactOk = !(await ev(`!!document.querySelector('[data-testid="overlay-compact-btn"]')`));
  await click(`document.querySelector('[data-testid="overlay-picks-toggle"]')`);
  const collapsed = await waitFor(`document.querySelectorAll('[data-testid="overlay-picks"] [data-testid="overlay-rec"]').length === 0`, 3000);
  await click(`document.querySelector('[data-testid="overlay-picks-toggle"]')`);
  const roles = await ev(`document.querySelector('[data-testid="overlay-allies"]')?.innerText || ''`);
  step('26d. Overlay: detalle expandible, sin modo compacto, secciones plegables y roles en el tablero', detail && compactOk && collapsed && /TOP/.test(roles) && /SUPPORT/.test(roles), JSON.stringify({ detail, compactOk, collapsed, roles: roles.replace(/\n/g, ' ') }));
} catch (e) { step('26d. Overlay detalle/compacto', false, e.message); }

// Escenario 26e: panel completo (ventana ancha): foco, sinergias, counters, fuerza por fase y duelo
try {
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 760, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1` });
  const okd = await waitFor(`!!document.querySelector('[data-testid="dash-focus"]') && document.querySelectorAll('[data-testid="dash-rec"]').length >= 10 && document.querySelectorAll('[data-testid="dash-pair-value"]').length >= 3`, 30000);
  const total0 = await ev(`document.querySelector('[data-testid="dash-total"]')?.innerText || ''`);
  await click(`document.querySelectorAll('[data-testid="dash-rec"]')[1]`);
  await new Promise((r) => setTimeout(r, 400));
  const total1 = await ev(`document.querySelector('[data-testid="dash-total"]')?.innerText || ''`);
  await click(`document.querySelector('[data-testid="dash-lane"] button')`);
  const duel = await waitFor(`/Trades/.test(document.querySelector('[data-testid="dash-duel"]')?.innerText || '')`, 4000);
  const phases = await ev(`document.querySelector('[data-testid="dash-team"]')?.innerText || ''`);
  step('26e. Overlay panel completo: foco, recomendaciones, sinergia/counter, fuerza por fase y duelo', okd && total0 !== '' && total1 !== '' && total0 !== total1 && duel && /temprana/i.test(phases), JSON.stringify({ okd, total0, total1, duel }));
  await send('Emulation.clearDeviceMetricsOverride');
} catch (e) { step('26e. Overlay panel completo', false, e.message); }

// Escenario 26b: draft terminado → runas e ítems razonados (varias opciones)
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&build=1` });
  const ok = await waitFor(`document.querySelectorAll('[data-testid="overlay-rune-option"]').length >= 1 && document.querySelectorAll('[data-testid="overlay-item-option"]').length >= 1`, 30000);
  const txt = await ev(`document.querySelector('[data-testid="overlay-build"]')?.innerText || ''`);
  step('26b. Overlay: runas e ítems con varias opciones razonadas', ok && /Jinx|Runas|Runes/.test(txt) && !/ovl\./.test(txt), txt.slice(0, 160).replace(/\n/g, ' | '));
} catch (e) { step('26b. Overlay build', false, e.message); }

// Escenario 26g: tarjeta de bienvenida cuando no hay cliente ni draft
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&idle=1` });
  await waitFor(`!!document.querySelector('[data-testid="overlay-welcome"]')`, 30000);
  const w = JSON.parse(await ev(`JSON.stringify(['app','client','account'].map(k => document.querySelector('[data-testid="overlay-welcome-' + k + '"]')?.getAttribute('data-done')))`));
  const txt = await ev(`document.querySelector('[data-testid="overlay-welcome"]')?.innerText || ''`);
  step('26g. Overlay sin cliente: bienvenida con pasos (app lista, cliente y cuenta pendientes) y atajos', w[0] === 'true' && w[1] === 'false' && w[2] === 'false' && /Ctrl\+Shift\+O/.test(txt), JSON.stringify(w));
} catch (e) { step('26g. Bienvenida del overlay', false, e.message); }

// Escenario 26f: importar runas e ítems al cliente (puente simulado con ?importdemo=1)
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&build=1&importdemo=1` });
  await waitFor(`document.querySelectorAll('[data-testid="overlay-import-runes"]').length >= 1 && document.querySelectorAll('[data-testid="overlay-import-items"]').length >= 1`, 30000);
  await click(`document.querySelector('[data-testid="overlay-import-runes"]')`);
  await click(`document.querySelector('[data-testid="overlay-import-items"]')`);
  const sent = JSON.parse((await settleText(`JSON.stringify(window.__imports || [])`, /items/, 4000)) || '[]');
  const runes = sent.find((x) => x[0] === 'runes')?.[1]; const items = sent.find((x) => x[0] === 'items')?.[1];
  const shown = await ev(`document.querySelector('[data-testid="overlay-import-msg"]')?.innerText || ''`);
  step('26f. Overlay: importar runas e ítems envía páginas válidas (9 runas, set con campeón)', !!runes && runes.selectedPerkIds?.length === 9 && !!items && items.associatedChampions?.length === 1 && items.blocks?.length >= 1 && shown.length > 0, `${shown}`);
} catch (e) { step('26f. Importar runas e ítems', false, e.message); }

// Escenario 26h: la importación solo ocurre al tocar el botón; ya no hay importación automática (sin opciones: el usuario decide cuándo escribir en su cliente)
try {
  const base = `http://localhost:${process.env.PORT || 3111}/?overlay=1&build=1&importdemo=1`;
  await send('Page.navigate', { url: base });
  await waitFor(`document.querySelectorAll('[data-testid="overlay-import-runes"]').length >= 1`, 30000);
  await settle(1200);
  const offCount = await ev(`(window.__imports || []).length`);
  // Un ajuste viejo guardado con autoImport no debe reactivar nada.
  await ev(`localStorage.setItem('dm_overlay_settings_v1', JSON.stringify({ autoImport: true }))`);
  await send('Page.navigate', { url: base });
  await waitFor(`document.querySelectorAll('[data-testid="overlay-import-runes"]').length >= 1`, 30000);
  await settle(2500);
  const staleCount = await ev(`(window.__imports || []).length`);
  await ev(`localStorage.removeItem('dm_overlay_settings_v1')`);
  step('26h. Sin importación automática: ni por defecto ni con ajuste viejo guardado', offCount === 0 && staleCount === 0, JSON.stringify({ offCount, staleCount }));
} catch (e) { step('26h. Sin importación automática', false, e.message); }

// Escenario 26i: aviso de actualización en el overlay y versión instalada en Ajustes
try {
  const base = `http://localhost:${process.env.PORT || 3111}/?overlay=1`;
  await send('Page.navigate', { url: `${base}&updatedemo=ready` });
  const okReady = await waitFor(`!!document.querySelector('[data-testid="overlay-update-install"]')`, 30000);
  await send('Page.navigate', { url: `${base}&updatedemo=downloading` });
  const okDl = await waitFor(`(document.querySelector('[data-testid="overlay-update"]')?.textContent || '').includes('42')`, 30000);
  await click(`document.querySelector('[data-testid="overlay-settings-btn"]')`);
  const okVer = await waitFor(`(document.querySelector('[data-testid="set-update"]')?.textContent || '').includes('0.2.2')`, 15000);
  await send('Page.navigate', { url: base });
  await settle(1000);
  const none = await ev(`!document.querySelector('[data-testid="overlay-update"]')`);
  step('26i. Aviso de actualización (lista / descargando), versión en Ajustes y sin aviso por defecto', okReady && okDl && okVer && none, JSON.stringify({ okReady, okDl, okVer, none }));
} catch (e) { step('26i. Aviso de actualización', false, e.message); }

// Escenario 26j: atajos de teclado del overlay (S ajustes, Esc cierra, 1/2 pestañas)
try {
  const key = (k) => ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true }))`);
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&scout=1&full=1` });
  await waitFor(`!!document.querySelector('[data-testid="overlay-tab-game-scout"]')`, 30000);
  await key('2'); await settle(400);
  const scoutOn = await ev(`document.querySelector('[data-testid="overlay-tab-game-scout"]')?.getAttribute('aria-selected') === 'true' && !!document.querySelector('[data-testid="overlay-scouting"]')`);
  await key('1'); await settle(400);
  const laneOn = await ev(`document.querySelector('[data-testid="overlay-tab-game-lane"]')?.getAttribute('aria-selected') === 'true' && !!document.querySelector('[data-testid="overlay-winprob"]')`);
  await key('s'); await settle(300);
  const open = await ev(`!!document.querySelector('[data-testid="overlay-settings"]')`);
  await key('Escape'); await settle(300);
  const closed = await ev(`!document.querySelector('[data-testid="overlay-settings"]')`);
  step('26j. Atajos de teclado: 1/2 cambian de pestaña, S abre ajustes y Esc los cierra', scoutOn && laneOn && open && closed, JSON.stringify({ scoutOn, laneOn, open, closed }));
} catch (e) { step('26j. Atajos', false, e.message); }

// Escenario 26k: ajuste de maestría con presets y vista previa; 26l: aviso de racha de derrotas
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&streakdemo=1` });
  await waitFor(`!!document.querySelector('[data-testid="overlay-streak"]')`, 30000);
  const txt = await ev(`document.querySelector('[data-testid="overlay-streak"]')?.innerText || ''`);
  await click(`document.querySelector('[data-testid="overlay-streak-close"]')`); await settle(300);
  const gone = await ev(`!document.querySelector('[data-testid="overlay-streak"]')`);
  step('26l. Aviso de racha: datos de la sesión, descartable', /3 derrotas seguidas/.test(txt) && /2V–3D/.test(txt) && gone, txt.slice(0, 120).replace(/\n/g, ' | '));
} catch (e) { step('26l. Aviso de racha', false, e.message); }
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1` });
  await waitFor(`!!document.querySelector('[data-testid="overlay-tab-game-lane"]') || !!document.querySelector('[data-testid="overlay-settings-toggle"]') || document.body.innerText.length > 50`, 30000);
  await waitFor(`!!document.querySelector('[data-testid="overlay-settings-btn"]')`, 30000);
  await click(`document.querySelector('[data-testid="overlay-settings-btn"]')`);
  await waitFor(`!!document.querySelector('[data-testid="set-mastery-preview"]')`, 15000); await settle(300);
  const p1 = await ev(`document.querySelector('[data-testid="set-mastery-preview"]')?.innerText || ''`);
  await click(`document.querySelector('[data-testid="set-mastery-max"]')`); await settle(300);
  const p2 = await ev(`document.querySelector('[data-testid="set-mastery-preview"]')?.innerText || ''`);
  const val = await ev(`document.querySelector('[data-testid="set-mastery"]')?.value`);
  await click(`document.querySelector('[data-testid="set-mastery-off"]')`); await settle(300);
  const p3 = await ev(`document.querySelector('[data-testid="set-mastery-preview"]')?.innerText || ''`);
  step('26k. Maestría: presets, valor del slider y vista previa del efecto', /suma \+\d/.test(p1) && /suma \+1\d/.test(p2) && String(val) === '2' && /no cambia el orden/.test(p3), JSON.stringify({ p1, p2, val, p3 }).slice(0, 260));
} catch (e) { step('26k. Maestría', false, e.message); }

// Escenario 26m: modo práctica y respaldo del historial
try {
  const pl = (champ, role, ally) => ({ champ, name: champ, ally, role, win: true });
  const entry = { matchId: 'EUW1_E2E', source: 'lcu', ts: Date.now() - 3600000, queueId: 420, win: true, championId: 'Jinx', role: 'ADC', opponentChampionId: 'Caitlyn', kills: 5, deaths: 2, assists: 7, cs: 200, durationSec: 1800, gold: 12000, damage: 25000, vision: 20, wardsPlaced: 8, controlWards: 2, hasTimeline: false,
    card: { level: 16, items: [], spells: [4, 7], keystone: null, subStyle: null, kp: 0.6, soloKills: 0, multi: 0, turretTakedowns: 1, damageToObjectives: 0, players: [pl('Garen', 'TOP', true), pl('LeeSin', 'JUNGLE', true), pl('Ahri', 'MID', true), pl('Jinx', 'ADC', true), pl('Lulu', 'SUPPORT', true), pl('Renekton', 'TOP', false), pl('Viego', 'JUNGLE', false), pl('Zed', 'MID', false), pl('Caitlyn', 'ADC', false), pl('Nami', 'SUPPORT', false)] } };
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?history=1#history` });
  await settle(1500);
  await ev(`localStorage.setItem('dm_match_history_v1', ${JSON.stringify(JSON.stringify([entry]))}); localStorage.removeItem('dm_matchup_notes_v1'); localStorage.removeItem('dm_practice_v1'); true`);
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?history=1#history` });
  await waitFor(`!!document.querySelector('[data-testid="hist-tab-practice"]')`, 30000);
  await click(`document.querySelector('[data-testid="hist-tab-practice"]')`);
  await waitFor(`!!document.querySelector('[data-testid="practice-panel"]')`, 30000);
  const nOpts = await ev(`document.querySelectorAll('[data-testid^="practice-opt-"]').length`);
  await click(`document.querySelector('[data-testid="practice-opt-Jinx"]')`); await settle(300);
  const res = await ev(`document.querySelector('[data-testid="practice-result"]')?.innerText || ''`);
  const sc = await ev(`document.querySelector('[data-testid="practice-score"]')?.innerText || ''`);
  step('26m. Modo práctica: 4 opciones, corrección contra el motor y marcador', nCheck(nOpts) && /motor/i.test(res) && /1 respondidas/.test(sc), JSON.stringify({ nOpts, res: res.slice(0, 120), sc }));
  const hasBackup = await ev(`!!document.querySelector('[data-testid="hist-backup-export"]') && !!document.querySelector('[data-testid="hist-backup-import"]')`);
  step('26n. Respaldo del historial: botones exportar/importar visibles', hasBackup === true, '');
} catch (e) { step('26m. Modo práctica', false, e.message); }
function nCheck(n) { return n === 4; }

await send('Emulation.clearDeviceMetricsOverride');
// Escenario 27: scouting de rivales en el overlay (demo): etiquetas y consejos concretos
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&scout=1` });
  await waitFor(`!!document.querySelector('[data-testid="overlay-tab-game-scout"]')`, 30000);
  await click(`document.querySelector('[data-testid="overlay-tab-game-scout"]')`);
  const ok27 = await waitFor(`document.querySelectorAll('[data-testid="overlay-scout-tags"] span').length >= 2`, 30000);
  const txt = await ev(`document.querySelector('[data-testid="overlay-scouting"]')?.innerText || ''`);
  step('27. Scouting: etiquetas (OTP) y consejos accionables por rival', ok27 && /OTP/.test(txt) && /→/.test(txt), txt.slice(0, 160).replace(/\n/g, ' | '));
} catch (e) { step('27. Scouting', false, e.message); }

// Escenario 28: Matchup Coach en el overlay en partida (demo): tu línea con ventanas de poder
try {
  await click(`document.querySelector('[data-testid="overlay-tab-game-lane"]')`);
  const ok28 = await waitFor(`!!document.querySelector('[data-testid="overlay-coach"] [data-testid="coach-windows"]')`, 30000);
  const t28 = await ev(`document.querySelector('[data-testid="overlay-coach"]')?.innerText || ''`);
  step('28. Matchup Coach: ventanas de poder, trades y all-in', ok28 && /Trades/.test(t28) && /All-in/.test(t28) && /\[(Lectura|Dato|Mecánica)\]/i.test(t28), t28.slice(0, 120).replace(/\n/g, ' | '));
} catch (e) { step('28. Matchup Coach', false, e.message); }

// Escenario 28b: en partida todo entra en la ventana del overlay (480x820 útiles) sin scroll, en cada pestaña
try {
  await send('Emulation.setDeviceMetricsOverride', { width: 480, height: 820, deviceScaleFactor: 1, mobile: false });
  const fit = async (tabId) => {
    await click(`document.querySelector('[data-testid="${tabId}"]')`);
    await settle(400);
    return JSON.parse(await ev(`(() => { const el = document.querySelector('[data-testid="overlay-root"] .overflow-y-auto'); return JSON.stringify({ sh: el.scrollHeight, ch: el.clientHeight }); })()`));
  };
  const a = await fit('overlay-tab-game-lane'); const b = await fit('overlay-tab-game-scout');
  step('28b. En partida entra todo sin scroll (Tu línea y Scouting)', a.sh <= a.ch + 2 && b.sh <= b.ch + 2, JSON.stringify({ lane: a, scout: b }));
  await send('Emulation.clearDeviceMetricsOverride');
} catch (e) { step('28b. Sin scroll en partida', false, e.message); }

// Escenario 28c: pre partida (draft, build, bienvenida) y post partida (4 pestañas) entran sin scroll en la ventana (480x820 útiles)
try {
  await send('Emulation.setDeviceMetricsOverride', { width: 480, height: 820, deviceScaleFactor: 1, mobile: false });
  const measure = async () => JSON.parse(await ev(`(() => { const el = document.querySelector('[data-testid="overlay-root"] .overflow-y-auto'); return el ? JSON.stringify({ sh: el.scrollHeight, ch: el.clientHeight, sw: el.scrollWidth, cw: el.clientWidth }) : 'null'; })()`));
  const res = {};
  // La medición se hace con el contenido ASÍNCRONO ya presente (items/runas de la build llegan ~1-2 s después del contenedor) y con el
  // alto estable en 4 muestras seguidas. Antes se medía 600 ms tras el contenedor: pasaba midiendo el estado previo a la carga (702 px)
  // y fallaba solo cuando la carga terminaba antes de medir (1016 px).
  const measureSettled = async (readyIds, stableMs = 900) => {
    await waitFor(`${JSON.stringify(readyIds)}.every((id) => !!document.querySelector('[data-testid="' + id + '"]'))`, 30000);
    let prev = null, same = 0, m = null;
    const need = Math.ceil(stableMs / 300);
    for (let i = 0; i < 80 && same < need; i++) { m = await measure(); same = prev && m && prev.sh === m.sh && prev.ch === m.ch ? same + 1 : 0; prev = m; await sleep(300); }
    return m;
  };
  for (const [name, q, ready] of [['draft', '?overlay=1', ['overlay-picks', 'overlay-rec']], ['build', '?overlay=1&build=1', ['overlay-build', 'overlay-items', 'overlay-runes', 'overlay-board', 'overlay-teams', 'overlay-allies']], ['idle', '?overlay=1&idle=1', ['overlay-welcome']], ['postgame', '?overlay=1&postgame=1', ['overlay-postgame']]]) {
    await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/${q}` });
    // build: el tablero con retratos llega 1,5–2,5 s después del contenedor (medido: 702→1016 px, también sin carga); ventana de estabilidad mayor.
    res[name] = await measureSettled(ready, name === 'build' ? 4000 : 900);
    // Draft: el rediseño de tarjetas (9074b65) lo hace una lista vertical desplazable (como build). Se exige que el tablero y la primera fila de picks
    // queden completamente visibles SIN desplazar (lo que el usuario necesita en el momento de elegir) y que no haya desborde horizontal.
    if (name === 'draft') res.draftFirstRow = JSON.parse(await ev(`(() => { const root = document.querySelector('[data-testid="overlay-root"] .overflow-y-auto'); const tiles = [...document.querySelectorAll('[data-testid="overlay-recs"] [data-testid="overlay-rec"]')]; const board = document.querySelector('[data-testid="overlay-board"]'); if (!root || !tiles.length || !board) return 'null'; const top = root.getBoundingClientRect().top; const y = tiles[0].getBoundingClientRect(); const row = tiles.filter((t) => Math.abs(t.getBoundingClientRect().top - y.top) < 4); const bottom = Math.max(...row.map((t) => t.getBoundingClientRect().bottom)) - top; return JSON.stringify({ boardTop: board.getBoundingClientRect().top - top, firstRowBottom: Math.round(bottom), ch: root.clientHeight }); })()`));
  }
  for (const tabId of ['phases', 'deaths', 'patterns']) {
    await click(`document.querySelector('[data-testid="postgame-tab-${tabId}"]')`);
    await settle(500);
    res['pg-' + tabId] = await measure();
  }
  // Panel completo (ventana expandida 1160x720): el dashboard del draft entra sin scroll
  await send('Emulation.setDeviceMetricsOverride', { width: 1160, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1` });
  await waitFor(`!!document.querySelector('[data-testid="dash-focus"], [data-testid="overlay-dashboard"]')`, 30000).catch(() => {});
  await settle(800);
  // El dashboard ancho es una ventana completa que se desplaza en vertical por diseño; lo que se garantiza es que no haya desborde horizontal.
  res.wide = JSON.parse(await ev(`(() => { const el = document.querySelector('[data-testid="overlay-root"] .overflow-y-auto'); return el ? JSON.stringify({ sh: el.scrollWidth, ch: el.clientWidth }) : 'null'; })()`));
  // La pestaña Build en champ select compone tablero del draft + build (SECTION overlay-board encima de overlay-build): se desplaza en vertical
  // por diseño (contenedor overflow-y-auto), igual que el dashboard ancho; lo que se exige ahí es que no haya desborde horizontal y que el
  // contenido sea alcanzable. Las demás vistas (ya estables) deben entrar sin scroll.
  const bad = Object.entries(res).filter(([k, m]) => !m || (k === 'draftFirstRow' ? m.firstRowBottom > m.ch : (k === 'build' || k === 'draft') ? m.sw > m.cw + 2 : m.sh > m.ch + 2)).map(([k]) => k);
  step('28c. Pre y post partida: bienvenida y post-partida sin scroll; draft: primera fila de picks visible sin scroll; draft y build: sin desborde horizontal', bad.length === 0, JSON.stringify(res));
  await send('Emulation.clearDeviceMetricsOverride');
} catch (e) { step('28c. Sin scroll pre/post partida', false, e.message); }

// Escenario 28d: probabilidad estimada del draft (calibrada, acotada a 40–60 %) con los 10 campeones y líneas conocidos
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&scout=1&full=1` });
  // Con confianza BAJA el overlay muestra un rango "LL–HH %" (honestidad de la estimación); con otra confianza, un punto "NN %".
  const okw = await waitFor(`/^\\d{2}(–\\d{2})? %$/.test(document.querySelector('[data-testid="overlay-winprob-value"]')?.textContent?.trim() || '')`, 30000);
  const txt = await ev(`document.querySelector('[data-testid="overlay-winprob-value"]')?.textContent || ''`);
  const nums = (String(txt).match(/\d+/g) || []).map(Number);
  const pct = nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0;
  const inRange = nums.length > 0 && nums.every((n) => n >= 35 && n <= 65);
  const hasNote = await ev(`!!document.querySelector('[data-testid="overlay-winprob"]')?.textContent?.includes('referencia')`);
  const hasBadge = await ev(`!!document.querySelector('[data-testid="overlay-winprob-indicative"]')`);
  step('28d. Probabilidad estimada del draft visible en "Tu línea" (punto o rango en 35–65 %, orientativa, con aclaración)', okw && inRange && hasNote && hasBadge, `pct=${pct} txt=${txt}`);
} catch (e) { step('28d. Probabilidad del draft', false, e.message); }

// Escenario 28e: modo híbrido por localStorage — chip de WR visible, etiqueta "Motor {s}" y sin scroll en 480x820
try {
  await send('Emulation.setDeviceMetricsOverride', { width: 480, height: 820, deviceScaleFactor: 1, mobile: false });
  await ev(`localStorage.setItem('dm_overlay_settings_v1', JSON.stringify({ recommendMode: 'hybrid' }))`);
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1` });
  const ok28e = await waitFor(`document.querySelectorAll('[data-testid="overlay-rec"]').length >= 3 && !!document.querySelector('[data-testid="overlay-score-total"]')`, 30000);
  const firstScore = await ev(`document.querySelector('[data-testid="overlay-score-total"]')?.textContent || ''`);
  const hasWr = await ev(`!!document.querySelector('[data-testid="overlay-role-wr"]')`);
  const metrics = await ev(`(() => { const s = document.querySelector('[data-testid="overlay-root"] > div'); return s ? { sh: s.scrollHeight, ch: s.clientHeight } : null; })()`);
  const hasMotorLabel = /^-?\d+$/.test(String(firstScore).trim());
  const hx = await ev(`(() => { const el = document.querySelector('[data-testid="overlay-root"] .overflow-y-auto'); return el ? el.scrollWidth <= el.clientWidth + 1 : false; })()`);
  const fits = hx === true; // la lista en tarjetas se desplaza en vertical por diseño; lo que se garantiza es que no haya desborde horizontal
  await ev(`localStorage.removeItem('dm_overlay_settings_v1')`);
  await send('Emulation.clearDeviceMetricsOverride');
  step('28e. Modo híbrido coherente (WR visible, puntaje numérico en tarjetas, sin desborde horizontal en 480px)', ok28e && hasMotorLabel && hasWr && fits, `score="${firstScore}" wr=${hasWr} metrics=${JSON.stringify(metrics)}`);
} catch (e) {
  try { await ev(`localStorage.removeItem('dm_overlay_settings_v1')`); } catch {}
  try { await send('Emulation.clearDeviceMetricsOverride'); } catch {}
  step('28e. Modo híbrido coherente', false, e.message);
}

// Escenario 29: Post-game Analysis en el overlay (demo): resumen por impacto, fases/oro, muertes con consecuencias y patrones recurrentes
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&postgame=1` });
  const ok29a = await waitFor(`!!document.querySelector('[data-testid="overlay-postgame"]') && !!document.querySelector('[data-testid="postgame-focus"]') && !!document.querySelector('[data-testid="postgame-mistakes"]')`, 30000);
  const summaryTxt = await ev(`document.querySelector('[data-testid="overlay-postgame"]')?.innerText || ''`);
  await click(`document.querySelector('[data-testid="postgame-tab-phases"]')`);
  const ok29b = await waitFor(`!!document.querySelector('[data-testid="postgame-phases"]') && !!document.querySelector('[data-testid="postgame-gold"]')`, 5000);
  await click(`document.querySelector('[data-testid="postgame-tab-deaths"]')`);
  const ok29c = await waitFor(`!!document.querySelector('[data-testid="postgame-deaths"]')`, 5000);
  const deathsTxt = await ev(`document.querySelector('[data-testid="postgame-deaths"]')?.innerText || ''`);
  await click(`document.querySelector('[data-testid="postgame-tab-patterns"]')`);
  const ok29d = await waitFor(`!!document.querySelector('[data-testid="postgame-patterns"]')`, 5000);
  const patTxt = await ev(`document.querySelector('[data-testid="postgame-patterns"]')?.innerText || ''`);
  step('29. Post-game Analysis: enfoque, fases/oro, muertes causales y patrones', ok29a && ok29b && ok29c && ok29d && /Ekko/.test(summaryTxt) && /18:20/.test(deathsTxt) && /6 partidas|patr/i.test(patTxt), summaryTxt.slice(0, 120).replace(/\n/g, ' | '));
} catch (e) { step('29. Post-game Analysis', false, e.message); }

// Escenario 30: build adaptada en el overlay en partida (demo): la tarjeta aparece junto al Matchup Coach
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&scout=1` });
  const ok30 = await waitFor(`!!document.querySelector('[data-testid="overlay-coach"] [data-testid="build-advisor"]')`, 30000);
  const t30 = await ev(`document.querySelector('[data-testid="build-advisor"]')?.innerText || ''`);
  step('30. Build adaptada en el overlay', ok30 && /build adaptada/i.test(t30), t30.slice(0, 120).replace(/\n/g, ' | '));
} catch (e) { step('30. Build adaptada', false, e.message); }

// Escenario 31: historial de partidas (demo): lista con análisis, estadísticas agregadas, coach con meta y notas de VOD
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?history=1&demo=1` });
  const ok31a = await waitFor(`document.querySelectorAll('[data-testid="hist-match"]').length >= 10`, 30000);
  await click(`document.querySelector('[data-testid="hist-match"] button')`);
  const ok31b = await waitFor(`!!document.querySelector('[data-testid="hist-match-detail"]')`, 5000);
  await click(`document.querySelector('[data-testid="hist-tab-stats"]')`);
  const ok31c = await waitFor(`!!document.querySelector('[data-testid="hist-by-champion"]') && document.querySelectorAll('[data-testid="hist-form"] span').length === 10`, 5000);
  const champTxt = await ev(`document.querySelector('[data-testid="hist-by-champion"]')?.innerText || ''`);
  await click(`document.querySelector('[data-testid="hist-tab-coach"]')`);
  const ok31d = await waitFor(`document.querySelectorAll('[data-testid^="coach-area-"]').length >= 1`, 5000);
  await click(`document.querySelector('[data-testid="coach-set-goal"]')`);
  const ok31e = await waitFor(`/Meta activa/.test(document.querySelector('[data-testid="hist-coach"]')?.innerText || '')`, 5000);
  await click(`document.querySelector('[data-testid="hist-tab-vod"]')`);
  const ok31f = await waitFor(`!!document.querySelector('[data-testid="vod-points"]')`, 5000);
  await ev(`(() => { const i = document.querySelector('[data-testid="vod-note-text"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, '12:00 rotar al dragon'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await click(`document.querySelector('[data-testid="vod-add"]')`);
  const ok31g = await waitFor(`/rotar al dragon/.test(document.querySelector('[data-testid="vod-points"]')?.innerText || '')`, 5000);
  step('31. Historial: partidas con análisis, estadísticas, coach con meta y notas de VOD', ok31a && ok31b && ok31c && ok31d && ok31e && ok31f && ok31g && /Ekko/.test(champTxt), champTxt.slice(0, 80).replace(/\n/g, ' | '));
} catch (e) { step('31. Historial', false, e.message); }

// Escenario 32: herramientas en partida (Live Client Data demo): CS/min, kills, temporizadores y consejos
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&live=1` });
  const ok32 = await waitFor(`!!document.querySelector('[data-testid="overlay-ingame"] [data-testid="live-tips"]')`, 30000);
  await ev(`document.querySelector('[data-testid="live-more"]')?.setAttribute('open', '')`);
  const t32 = await ev(`document.querySelector('[data-testid="overlay-ingame"]')?.innerText || ''`);
  step('32. Herramientas en partida: CS/min, objetivos y consejos', ok32 && /CS\/MIN|CS\/min/i.test(t32) && /Drag/i.test(t32) && /\[(Dato|Lectura)\]/i.test(t32), t32.slice(0, 120).replace(/\n/g, ' | '));
  const ok32b = await ev(`!!document.querySelector('[data-testid="overlay-ingame"] [data-testid="live-build"]') && !!document.querySelector('[data-testid="live-build"] [data-testid="overlay-orders-nodata"], [data-testid="live-build"] [data-testid="overlay-orders"]')`);
  const first32 = await ev(`(() => { const r = document.querySelector('[data-testid="overlay-ingame"]'); const b = r?.querySelector('[data-testid="live-build"]'); const o = r?.querySelector('[data-testid="live-objectives"]'); return !!b && !!o && !!(b.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING); })()`);
  step('32b. En partida: la build y el orden de compra/habilidades van primero (objetivos y consejos quedan debajo)', ok32b && first32, String(ok32b) + '/' + String(first32));
} catch (e) { step('32. En partida', false, e.message); }

// Escenario 33: con el draft cerrado se puede volver a Picks/Bans con la pestaña; el draft en curso no ofrece Build sin campeón
try {
  await send('Emulation.setDeviceMetricsOverride', { width: 480, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1&build=1` });
  await waitFor(`!!document.querySelector('[data-testid="overlay-build"]')`, 30000);
  await click(`document.querySelector('[data-testid="overlay-tab-draft"]')`);
  const okA = await waitFor(`!!document.querySelector('[data-testid="overlay-picks"]') && !document.querySelector('[data-testid="overlay-build"]')`, 5000);
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?overlay=1` });
  const okB = await waitFor(`!!document.querySelector('[data-testid="overlay-tab-build"]')?.disabled`, 30000);
  step('33. Overlay: pestañas Draft/Build (Build solo con campeón elegido)', okA && okB, JSON.stringify({ okA, okB }));
} catch (e) { step('33. Overlay pestañas', false, e.message); }

await send('Emulation.clearDeviceMetricsOverride');
// Escenario 34: historial del roster: filtros por jugador, análisis a demanda de una partida resumida y botón Volver (Riot API simulada)
try {
  const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/demo_postgame.json', import.meta.url), 'utf8'));
  const wsFx = fs.readFileSync(new URL('./fixtures/history_workspace.json', import.meta.url), 'utf8');
  const partial = (id, puuid, name, ts) => ({ matchId: id, source: 'RIOT_MATCH_V5', puuid, playerName: name, ts, queueId: 420, win: true, championId: 'Ahri', role: 'MID', opponentChampionId: null, kills: 5, deaths: 1, assists: 4, cs: 0, durationSec: 1700, gold: 0, damage: 0, vision: 0, wardsPlaced: 0, controlWards: 0, hasTimeline: false, partial: true });
  const hist = [partial('LA1_100', 'puuid-1', 'Uno', Date.now() - 3600_000), partial('LA1_200', 'puuid-2', 'Dos', Date.now() - 7200_000)];
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/legal/privacy` });
  await sleep(1500);
  await ev(`localStorage.setItem('draftmaster.teamPrep.v1', ${JSON.stringify(wsFx)}); localStorage.setItem('dm_match_history_v1', ${JSON.stringify(JSON.stringify(hist))}); localStorage.removeItem('dm_history_filter_v1'); localStorage.removeItem('dm_history_failed_v1');`);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const FIX = ${JSON.stringify(fx)}; const orig = window.fetch.bind(window);
    window.fetch = (u, o) => { const url = String(u);
      if (url.includes('/api/riot/match-analysis/')) { const id = decodeURIComponent(url.split('/match-analysis/')[1].split('/')[1].split('?')[0]); const puuid = new URL(url, location.origin).searchParams.get('puuid');
        return Promise.resolve(new Response(JSON.stringify({ match: { ...FIX, matchId: id, myPuuid: puuid } }), { status: 200, headers: { 'content-type': 'application/json' } })); }
      return orig(u, o); }; })();` });
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?history=1` });
  const a = await waitFor(`document.querySelectorAll('[data-testid="hist-match"]').length === 2`, 20000);
  await ev(`(() => { const s = document.querySelector('[data-testid="hist-filter-player"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'puuid-2'); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const b = await waitFor(`document.querySelectorAll('[data-testid="hist-match"]').length === 1 && /Dos/.test(document.querySelector('[data-testid="hist-match"]').innerText)`, 5000);
  await click(`document.querySelector('[data-testid="hist-filter-clear"]')`);
  const c = await waitFor(`document.querySelectorAll('[data-testid="hist-match"]').length === 2`, 5000);
  await click(`document.querySelector('[data-testid="hist-match"] button')`);
  const d = await waitFor(`!!document.querySelector('[data-testid="match-detail"], [data-testid="md-nodetail"], [data-testid="md-loading"]')`, 5000);
  const e34 = await waitFor(`!!document.querySelector('[data-testid="hist-open-vod"]')`, 15000);
  const hasBack = await ev(`!!document.querySelector('[data-testid="hist-back"]')`);
  step('34. Historial roster: filtro por jugador, análisis automático al abrir y botón Volver', a && b && c && d && e34 && hasBack, `lista=${a} filtro=${b} limpiar=${c} boton=${d} analizado=${e34} volver=${hasBack}`);
} catch (e) { step('34. Historial roster', false, e.message); }

// Escenario 35: detalle de partida estilo OP.GG (scoreboard, build, gráficos, vs rival, timeline)
try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/?history=1&demo=1` });
  await waitFor(`document.querySelectorAll('[data-testid="hist-match"]').length >= 10`, 30000);
  await click(`document.querySelector('[data-testid="hist-match"] button')`);
  const s35a = await waitFor(`document.querySelectorAll('[data-testid="md-row"]').length === 10`, 10000);
  const s35sA = await waitFor(`document.querySelectorAll('[data-testid="md-score"]').length === 10 && /wukong/i.test(document.querySelector('[data-testid="match-detail"]').innerText) && !/monkeyking/i.test(document.querySelector('[data-testid="match-detail"]').innerText)`, 5000);
  await click(`document.querySelector('[data-testid="md-row"]')`);
  const s35r = await waitFor(`!!document.querySelector('[data-testid="md-rank-detail"]') && !document.querySelector('[data-testid="md-ranking"]')`, 3000);
  await click(`document.querySelector('[data-testid="md-tab-analysis"]')`);
  const s35sB = await waitFor(`document.querySelectorAll('[data-testid="md-finding"]').length >= 1 && !!document.querySelector('[data-testid="md-next"]') && !!document.querySelector('[data-testid="md-comps"]')`, 5000);
  const s35s = s35sA && s35sB;
  const s35dbg = ` a=${s35sA} b=${s35sB}`;
  const s35p = await waitFor(`document.querySelectorAll('[data-testid="md-comp-detail"]').length === 2 && document.querySelectorAll('[data-testid="md-lane-row"]').length >= 3`, 5000);
  await click(`document.querySelector('[data-testid="md-tab-build"]')`);
  const s35b = await waitFor(`!!document.querySelector('[data-testid="md-skills"]') && document.querySelectorAll('[data-testid="md-runes"] img, [data-testid="md-runes"] div').length > 5 && !!document.querySelector('[data-testid="md-shards"]') && document.querySelectorAll('[data-testid="md-purchases"] > div').length >= 3 && !!document.querySelector('[data-testid="md-runes"]')`, 5000);
  await click(`document.querySelector('[data-testid="md-tab-charts"]')`);
  const s35c0 = await waitFor(`!!document.querySelector('[data-testid="md-chart-main"] polyline')`, 5000);
  await ev(`(() => { const s = document.querySelector('[data-testid="md-chart-metric"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'teamLead'); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const s35c1 = await waitFor(`document.querySelectorAll('[data-testid="md-chart-main"] polyline').length === 1 && !document.querySelector('[data-testid="md-chart-presets"]')`, 5000);
  const s35c = s35c0 && s35c1;
  await click(`document.querySelector('[data-testid="md-tab-lane"]')`);
  const s35d = await waitFor(`document.querySelectorAll('[data-testid="md-vsbar"]').length >= 10 && !!document.querySelector('[data-testid="md-checkpoints"] tbody tr')`, 5000);
  const laneTxt = await ev(`document.querySelector('[data-testid="md-lane"]')?.innerText || ''`);
  await click(`document.querySelector('[data-testid="md-tab-timeline"]')`);
  const s35e = await waitFor(`document.querySelectorAll('[data-testid="md-feed-row"]').length >= 8`, 5000);
  await click(`document.querySelector('[data-testid="md-feed-MINE"]')`);
  const mineN = await ev(`document.querySelectorAll('[data-testid="md-feed-row"]').length`);
  step('35. Detalle de partida: scoreboard, build, gráficos, vs rival y timeline', s35a && s35s && s35r && s35p && s35b && s35c && s35d && s35e && /Draven/.test(laneTxt) && mineN > 0, `a=${s35a} s=${s35s}${s35s ? '' : s35dbg} rank=${s35r} comp=${s35p} b=${s35b} c=${s35c} d=${s35d} e=${s35e} lane=${laneTxt.slice(0,60).replace(/\s+/g," ")} mios=${mineN}`);
} catch (e) { step('35. Detalle de partida', false, e.message); }

} catch (e) {
  step('ERROR fatal del script E2E', false, e.message);
}


try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/` });
  const p0 = await waitFor(`!!document.querySelector('[data-testid="profile-empty"]') && !!document.querySelector('[data-testid="profile-input"]')`, 45000);
  await ev(`(() => { const i = document.querySelector('[data-testid="profile-input"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'sin-tag'); i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-testid="profile-search"]').requestSubmit(); })()`);
  const p1 = await waitFor(`!!document.querySelector('[data-testid="profile-error"]')`, 4000);
  await ev(`document.querySelector('[data-testid="profile-go-sandbox"]').click()`);
  const p2 = await waitFor(`!!document.querySelector('[data-testid="nav-profile"]')`, 4000);
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  step('36. Pantalla de inicio = Perfil (búsqueda por Riot ID, validación y acceso al hub)', p0 && p1 && p2, `empty=${p0} err=${p1} hub=${p2}`);
} catch (e) { step('36. Pantalla de inicio = Perfil', false, e.message); }


try {
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/` });
  await waitFor(`!!document.querySelector('[data-testid="profile-go-sandbox"]')`, 45000);
  await ev(`document.querySelector('[data-testid="profile-go-sandbox"]').click()`);
  await waitFor(`!!document.querySelector('[data-testid="nav-lab-matchups"]')`, 4000);
  await ev(`document.querySelector('[data-testid="nav-lab-matchups"]').click()`);
  const m0 = await waitFor(`!!document.querySelector('[data-testid="ladder-matchups-page"]') && document.querySelectorAll('[data-testid="lm-grid"] button').length > 0`, 15000);
  const noModal = await ev(`!document.querySelector('[role="dialog"][aria-modal="true"]#ladder-matchups-modal')`);
  await ev(`document.querySelector('[data-testid="lm-grid"] button').click()`);
  const m1 = await waitFor(`!!document.querySelector('[data-testid="lm-bestworst"]') || !!document.querySelector('[data-testid="lm-lane-list"]') || !!document.querySelector('[data-testid="lm-nodata"]')`, 8000);
  await ev(`document.querySelector('[data-testid="lm-back"]').click()`);
  const m2 = await waitFor(`!document.querySelector('[data-testid="ladder-matchups-page"]')`, 4000);
  step('37. Matchups Diamante 4+ como pantalla completa (grilla por rol, mejores/peores duelos, volver)', m0 && noModal && m1 && m2, `page=${m0} modal=${!noModal} sel=${m1} back=${m2}`);
} catch (e) { step('37. Matchups como pantalla completa', false, e.message); }

try {
  const base = `http://localhost:${process.env.PORT || 3111}/?overlay=1`;
  await send('Emulation.setDeviceMetricsOverride', { width: 319, height: 820, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}&rec=v2` });
  const v0 = await waitFor(`document.querySelectorAll('[data-testid="rec-v2-item"]').length >= 3`, 20000);
  const ids = `Array.from(document.querySelectorAll('[data-testid="rec-v2-item"]')).map((e) => e.getAttribute('data-champion')).join(',')`;
  const compOrder = await ev(ids);
  const noPersonalInComp = await ev(`document.querySelectorAll('[data-testid="rec-v2-personal"]').length === 0`);
  await ev(`document.querySelector('[data-testid="rec-view-personalized"]').click()`);
  const v1 = await waitFor(`document.querySelectorAll('[data-testid="rec-v2-personal"]').length >= 3`, 8000);
  const persOrder = await ev(ids);
  const hasFam = await ev(`document.querySelectorAll('[data-testid="rec-v2-fam"]').length >= 3 && document.querySelectorAll('[data-testid="rec-v2-perf"]').length >= 3`);
  const noOverflow = await ev(`(() => { const p = document.querySelector('[data-testid="overlay-picks"]'); return document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 && !!p && p.scrollWidth <= p.clientWidth + 1; })()`);
  await ev(`(() => { const i = document.querySelector('[data-testid="rec-search"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'ann'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const v2s = await waitFor(`!!document.querySelector('[data-testid="rec-v2-item"][data-champion="Annie"]')`, 6000);
  step('38. Recomendaciones v2: vistas Competitiva/Personalizada (mismo orden, señales personales aparte, búsqueda, sin overflow)', v0 && noPersonalInComp && v1 && compOrder === persOrder && hasFam && noOverflow && v2s, `items=${v0} comp=${noPersonalInComp} pers=${v1} igualOrden=${compOrder === persOrder} fam=${hasFam} overflow=${!noOverflow} search=${v2s}`);
} catch (e) { step('38. Recomendaciones v2', false, e.message); }

try {
  const base = `http://localhost:${process.env.PORT || 3111}/?overlay=1`;
  const text = `(() => { const e = document.querySelector('[data-testid="overlay-recs"]'); return e ? e.innerText : ''; })()`;
  await send('Emulation.setDeviceMetricsOverride', { width: 480, height: 820, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: base });
  await waitFor(`document.querySelectorAll('[data-testid="overlay-recs"] li').length >= 3`, 20000);
  await new Promise((r) => setTimeout(r, 2500));
  const off = await ev(text);
  await send('Page.navigate', { url: `${base}&shadow=1` });
  await waitFor(`document.querySelectorAll('[data-testid="overlay-recs"] li').length >= 3`, 20000);
  await new Promise((r) => setTimeout(r, 2500));
  const on = await ev(text);
  const rep = await ev(`(() => { try { const j = JSON.parse(window.__dmShadow ? window.__dmShadow() : 'null'); const r = j && j.reports && j.reports[j.reports.length - 1]; return r ? JSON.stringify({ schema: r.schema, v2Identical: r.profileDependence.v2Identical, legacyChanged: r.profileDependence.legacyChangedTopK, top: r.v2Top.length }) : ''; } catch (e) { return 'err ' + e.message; } })()`);
  const parsed = rep && !String(rep).startsWith('err') ? JSON.parse(rep) : null;
  step('39. Modo sombra: no cambia lo visible y registra diagnóstico reproducible (v2 idéntico con/sin perfil)', off.length > 20 && off === on && !!parsed && parsed.schema === 1 && parsed.v2Identical === true && parsed.top > 0, `igual=${off === on} informe=${rep}`);
} catch (e) { step('39. Modo sombra', false, e.message); }

step('15. Errores de consola o excepciones JS', logs.length === 0, logs.length ? logs.slice(0, 6).join(' | ') : 'ninguno');
fs.writeFileSync('/tmp/e2e/result.txt', out.join('\n') + '\n');
chrome.kill();
process.exit(failures > 0 ? 1 : 0);
