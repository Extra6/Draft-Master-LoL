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

const shot = async name => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`/tmp/e2e/${name}.png`, Buffer.from(r.result.data, 'base64'));
};

const waitFor = async (expr, ms = 25000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if (await ev(expr)) return true;
    await sleep(250);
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
  // Aislamiento: el perfil de Chrome persiste entre ejecuciones; se limpia el origen para que Team Prep arranque vacío.
  await send('Storage.clearDataForOrigin', { origin: `http://localhost:${process.env.PORT || 3111}`, storageTypes: 'local_storage,indexeddb,cache_storage' }).catch(() => {});
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/` });

  step('01. Entra directo al Sandbox con único Decision Center', await waitFor(`document.querySelectorAll('#decision-center').length === 1`, 45000));
  step(
    '02. Menú secundario discreto presente e inicialmente oculto',
    await ev(`!!document.querySelector('#secondary-menu-trigger') && !document.querySelector('#secondary-nav-drawer')`)
  );
  await shot('01_sandbox_direct');
  step('03. Sin panel duplicado ai-strategic-counsel', await ev(`!document.querySelector('#ai-strategic-counsel')`));

  const click = async expr => {
    const r = await ev(`(()=>{const e=(${expr});if(!e)return null;e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
    if (!r || typeof r === 'string') return false;
    for (const t of ['mousePressed', 'mouseReleased']) {
      await send('Input.dispatchMouseEvent', { type: t, x: r[0], y: r[1], button: 'left', clickCount: 1 });
    }
    await sleep(220);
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
    await sleep(350);
    return a && b;
  };
  const slotCardExpr = (side, role, requireSelector) =>
    `[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();const t=(e.innerText||'');return r.width>140&&r.width<280&&r.height>40&&r.height<260&&(${side === 'BLUE' ? 'r.x<300' : 'r.x>1180'})&&t.trim().toUpperCase().startsWith(${JSON.stringify(role)})${requireSelector ? `&&!!e.querySelector(${JSON.stringify(requireSelector)})` : ''}}).sort((a,b)=>a.getBoundingClientRect().width*a.getBoundingClientRect().height-b.getBoundingClientRect().width*b.getBoundingClientRect().height)[0]`;

  const clearSlot = async (side, role) => {
    const ok = await click(`(${slotCardExpr(side, role, 'button[title="Limpiar selección"]')})?.querySelector('button[title="Limpiar selección"]')`);
    await sleep(300);
    return ok;
  };

  const text = () => ev(`document.body.innerText`);
  // Texto completo del Decision Center: abre los niveles expandibles (detalle estratégico y evidencia técnica) antes de leer.
  const dcTextClosed = () => ev(`document.querySelector('#decision-center')?.innerText || ''`);
  const dcText = async () => {
    await ev(`document.querySelectorAll('#decision-center details').forEach(d => { d.open = true; })`);
    await sleep(60);
    return dcTextClosed();
  };
  const analyze = async (label = '') => {
    const r1 = await click(`[...document.querySelectorAll('#decision-center button')].find(b=>/^\\s*Rápido\\s*$/i.test(b.textContent))`);
    await sleep(120);
    const r2 = await click(`[...document.querySelectorAll('#decision-center button')].find(b=>/Analizar/i.test(b.textContent))`);
    const ok = await waitFor(`!/Analizando|Profundidad \\d|Iniciando búsqueda/.test(document.querySelector('#decision-center')?.innerText || '') && /Confianza (BAJA|MEDIA|ALTA)/i.test(document.querySelector('#decision-center')?.innerText || '')`, 15000);
    if (!ok) console.log('DEBUG analyze failed:', label, { r1, r2, dc: (await dcText()).slice(0, 220) });
    return dcText();
  };
  const compareTwo = async (c1, c2) => {
    await setInput('#decision-center input[placeholder^="Agregar campeón"]', c1);
    const f1 = await waitFor(`[...document.querySelectorAll('#decision-center button')].some(b=>b.textContent.trim()===${JSON.stringify(c1)})`, 4000);
    await click(`[...document.querySelectorAll('#decision-center button')].find(b=>b.textContent.trim()===${JSON.stringify(c1)})`);
    await setInput('#decision-center input[placeholder^="Agregar campeón"]', c2);
    const f2 = await waitFor(`[...document.querySelectorAll('#decision-center button')].some(b=>b.textContent.trim()===${JSON.stringify(c2)})`, 4000);
    await click(`[...document.querySelectorAll('#decision-center button')].find(b=>b.textContent.trim()===${JSON.stringify(c2)})`);
    const ok = await waitFor(`/Valor robusto \\(peor respuesta rival plausible\\):/i.test(document.querySelector('#decision-center')?.innerText || '')`, 8000);
    if (!ok) console.log('DEBUG compareTwo failed:', { c1, c2, f1, f2, dc: (await dcText()).slice(-300) });
    return dcText();
  };
  const extractRobust = (str, champ) => {
    const line = str.split('\n').find(l => /Valor robusto \(peor respuesta rival plausible\):/i.test(l)) || '';
    const m = line.match(new RegExp(`${champ}\\s+(\\d+(?:\\.\\d+)?)`, 'i'));
    return m ? Number(m[1]) : null;
  };

  // Escenario 0: Tablero vacío -> Confianza BAJA y advertencia explícita
  await click(slotExpr('BLUE', 'TOP'));
  const tEmpty = await analyze('s0_empty');
  step(
    '03b. Tablero vacío informa confianza BAJA y advertencia sin picks',
    /Confianza BAJA/i.test(tEmpty) && /Tablero sin picks ni bans/i.test(tEmpty)
  );

  // Escenario 1 y 7: Campeón con información mecánica insuficiente / sin penalización por falta de datos
  await place('BLUE', 'TOP', 'Garen');
  await place('RED', 'MID', 'Annie');
  await click(slotExpr('BLUE', 'JUNGLE'));
  let t = await analyze('s1');
  await click(`[...document.querySelectorAll('#decision-center details summary')].find(s=>/Evidencia/i.test(s.textContent))`);
  await sleep(250);
  t = await dcText();
  step(
    '04. Campeones sin interacción mecánica no reciben penalización y lo declaran explícitamente',
    /Sin interacción mecánica con peso suficiente: la valoración no se modificó por mecánica/i.test(t)
  );
  await shot('02_sin_penalizacion_mecanica');

  // Escenario 2: Comparación de alternativas desde el mismo estado
  t = await compareTwo('Vi', 'Jarvan IV');
  step(
    '05. Comparador directo muestra veredicto, valor robusto y valor inmediato',
    /(supera a|no distingue)/i.test(t) && /Valor inmediato:/i.test(t) && /Valor robusto/i.test(t)
  );
  await shot('03_comparador');

  // Escenario 4: Interacción condicionada por posición y trayectoria (Alistar W + Veigar E)
  await clearSlot('BLUE', 'TOP');
  await clearSlot('RED', 'MID');
  await place('BLUE', 'SUPPORT', 'Alistar');
  await place('BLUE', 'ADC', 'Veigar');
  await waitFor(`!!document.querySelector('#interactions-panel')`, 5000);
  await click(`document.querySelector('#interactions-panel button')`);
  await sleep(250);
  const ip = await ev(`document.querySelector('#interactions-panel')?.innerText || ''`);
  step(
    '06. Interacción condicionada por trayectoria (Alistar+Veigar) muestra requisitos, trayectoria y advertencia No verificado',
    /Condicional ejecutable/i.test(ip) && /No verificado/i.test(ip) && /Trayectoria:/i.test(ip) && /Limitaciones:/i.test(ip)
  );
  await shot('04_trayectoria_no_verificada');

  // Escenario 5 y 6: Cambio de valoración al cambiar composición y al existir alternativa superior (Malphite vs Alistar con Yasuo)
  await clearSlot('BLUE', 'ADC');
  await place('BLUE', 'MID', 'Yasuo'); // BLUE: Yasuo (MID) + Alistar (SUPPORT)
  await place('RED', 'MID', 'Ahri');
  await click(slotExpr('BLUE', 'TOP'));
  await analyze("s5a");
  const cmpBefore = await compareTwo('Malphite', 'Ornn');
  const malBefore = extractRobust(cmpBefore, 'Malphite');

  // Agregar contrajuego real en Red (Morgana + Sivir) -> cambia valoración
  await place('RED', 'SUPPORT', 'Morgana');
  await place('RED', 'ADC', 'Sivir');
  await click(slotExpr('BLUE', 'TOP'));
  await analyze('s5b');
  const cmpAfter = await compareTwo('Malphite', 'Ornn');
  const malAfter = extractRobust(cmpAfter, 'Malphite');
  step(
    '07. Cambio de composición rival (Morgana+Sivir) altera la valoración',
    Number.isFinite(malBefore) && Number.isFinite(malAfter) && malBefore !== malAfter,
    `Malphite robusto ${malBefore} -> ${malAfter}`
  );

  // Al existir ya Malphite en TOP con Yasuo en MID, comparar Alistar vs Leona con y sin Malphite
  await clearSlot('BLUE', 'SUPPORT');
  await place('BLUE', 'TOP', 'Malphite');
  await click(slotExpr('BLUE', 'SUPPORT'));
  await analyze('s6a');
  const cmpWithMal = await compareTwo('Alistar', 'Leona');
  const alistarWithMal = extractRobust(cmpWithMal, 'Alistar');

  await clearSlot('BLUE', 'TOP');
  await click(slotExpr('BLUE', 'SUPPORT'));
  await analyze('s6b');
  const cmpWithoutMal = await compareTwo('Alistar', 'Leona');
  const alistarWithoutMal = extractRobust(cmpWithoutMal, 'Alistar');
  step(
    '08. Presencia de alternativa superior (Malphite) modifica valoración de Alistar',
    Number.isFinite(alistarWithMal) && Number.isFinite(alistarWithoutMal) && alistarWithMal !== alistarWithoutMal,
    `Alistar con Malphite=${alistarWithMal} vs sin Malphite=${alistarWithoutMal}`
  );
  await shot('05_cambio_comp_y_alternativa');

  // Escenario 3: Roles desconocidos / sin confirmar mediante el toggle '?' en Sandbox + Vista de 6 partes y Rama flex
  const toggleOk = await click(`(${slotCardExpr('RED', 'SUPPORT', 'button[data-testid="toggle-role-confirmed"]')})?.querySelector('button[data-testid="toggle-role-confirmed"]')`);
  const redCardText = await ev(`(${slotCardExpr('RED', 'SUPPORT', 'button[data-testid="toggle-role-confirmed"]')})?.innerText || ''`);
  await click(slotExpr('BLUE', 'TOP'));
  await analyze('s3_hidden_roles');
  await ev(`document.querySelectorAll('#decision-center details').forEach(d => { d.open = false; })`);
  await sleep(80);
  const tUnknownClosed = await dcTextClosed();
  const tUnknown = await dcText();
  const hasTiers =
    /RECOMENDACIÓN|BANEAR/.test(tUnknownClosed) &&
    /Riesgo/.test(tUnknownClosed) &&
    !/Valores y búsqueda|Trazabilidad del motor/.test(tUnknownClosed) &&
    /Detalle estratégico/i.test(tUnknown) &&
    /Evidencia técnica/i.test(tUnknown) &&
    /Costo de reservar|orden de turnos/i.test(tUnknown);
  const hasRivalFlexBranch = /Rama flex/i.test(tUnknown);
  step(
    '09. Rol desconocido (?): tarjeta marca SIN CONFIRMAR y el Decision Center lo refleja como información desconocida',
    toggleOk && /SIN CONFIRMAR/i.test(redCardText) && /rol sin confirmar/i.test(tUnknown)
  );
  step(
    '09b. Decision Center: vista táctica visible, detalle estratégico y evidencia técnica colapsados por defecto; orden de turno y Rama flex disponibles',
    hasTiers && hasRivalFlexBranch,
    `niveles=${hasTiers}, ramaFlex=${hasRivalFlexBranch}`
  );
  await shot('06_roles_desconocidos');

  // Escenario 9c: Bot 2v2 (compañero SUPPORT altera valoración del ADC)
  await clearSlot('BLUE', 'MID');
  await clearSlot('RED', 'MID');
  await clearSlot('RED', 'ADC');
  await clearSlot('RED', 'SUPPORT');
  await place('BLUE', 'SUPPORT', 'Nautilus');
  await place('RED', 'SUPPORT', 'Sona');
  await place('RED', 'ADC', "Kog'Maw");
  await click(slotExpr('BLUE', 'ADC'));
  await analyze('s9c_bot_a');
  const cmpBotA = await compareTwo('Draven', 'Ezreal');
  const dravenWithNaut = extractRobust(cmpBotA, 'Draven');

  await clearSlot('BLUE', 'SUPPORT');
  await place('BLUE', 'SUPPORT', 'Yuumi');
  await click(slotExpr('BLUE', 'ADC'));
  await analyze('s9c_bot_b');
  const cmpBotB = await compareTwo('Draven', 'Ezreal');
  const dravenWithYuumi = extractRobust(cmpBotB, 'Draven');
  step(
    '09c. Bot 2v2: cambiar compañero SUPPORT (Nautilus -> Yuumi) altera valor de Draven ADC',
    Number.isFinite(dravenWithNaut) && Number.isFinite(dravenWithYuumi) && dravenWithNaut !== dravenWithYuumi,
    `Draven con Nautilus=${dravenWithNaut} vs Yuumi=${dravenWithYuumi}`
  );

  // Escenario 9d: Acoplamiento jungla–líneas + Contradicción de win condition en UI
  await clearSlot('BLUE', 'SUPPORT');
  await clearSlot('RED', 'SUPPORT');
  await clearSlot('RED', 'ADC');
  await place('BLUE', 'TOP', 'Kayle');
  await place('BLUE', 'JUNGLE', 'Karthus');
  await place('BLUE', 'MID', 'Kassadin');
  await place('BLUE', 'ADC', 'Smolder');
  await place('RED', 'JUNGLE', 'Lee Sin');
  await place('RED', 'TOP', 'Camille');
  await place('RED', 'MID', 'Nocturne');
  await click(slotExpr('BLUE', 'SUPPORT'));
  await analyze('s9d_jg');
  const cmpJg = await compareTwo('Poppy', 'Yuumi');
  const poppyJgSupp = extractRobust(cmpJg, 'Poppy');
  const yuumiJgSupp = extractRobust(cmpJg, 'Yuumi');

  await clearSlot('BLUE', 'TOP');
  await clearSlot('BLUE', 'JUNGLE');
  await clearSlot('BLUE', 'MID');
  await clearSlot('BLUE', 'ADC');
  await clearSlot('RED', 'MID');
  await place('BLUE', 'TOP', 'Corki');
  await place('BLUE', 'JUNGLE', 'Nidalee');
  await place('BLUE', 'MID', 'Xerath');
  await place('BLUE', 'ADC', 'Ziggs');
  await click(slotExpr('BLUE', 'SUPPORT'));
  await analyze('s9d_wc');
  const cmpWc = await compareTwo('Tahm Kench', 'Brand');
  const tkWcSupp = extractRobust(cmpWc, 'Tahm Kench');
  const brandWcSupp = extractRobust(cmpWc, 'Brand');
  step(
    '09d. Jungla-líneas y contradicción WC: compara cobertura real vs trampa sin prio/peel',
    Number.isFinite(poppyJgSupp) && Number.isFinite(yuumiJgSupp) && poppyJgSupp > yuumiJgSupp + 4 &&
    Number.isFinite(tkWcSupp) && Number.isFinite(brandWcSupp) && tkWcSupp > brandWcSupp + 4,
    `Jg(Poppy=${poppyJgSupp} vs Yuumi=${yuumiJgSupp}), WC(TK=${tkWcSupp} vs Brand=${brandWcSupp})`
  );

  // Escenario 8: Cambio de rol, deshacer, análisis de ban, bans (Azul y Rojo) y autocompletar hasta draft completo
  await clearSlot('BLUE', 'TOP');
  await clearSlot('BLUE', 'JUNGLE');
  await place('BLUE', 'TOP', 'Poppy');
  const roleSwapOk = await click(`(${slotCardExpr('BLUE', 'TOP', 'button[title="Cambiar rol a JUNGLE"]')})?.querySelector('button[title="Cambiar rol a JUNGLE"]')`);
  await sleep(400);
  const poppyInJng = await ev(`(${slotExpr('BLUE', 'JUNGLE')})?.innerText || ''`);
  step('10. Cambio de rol mueve Poppy TOP -> JUNGLE', roleSwapOk && /POPPY/i.test(poppyInJng));

  await click(`document.querySelector('[data-testid="settings-trigger-btn"]')`);
  await sleep(300);
  const undoOk = await click(`[...document.querySelectorAll('[data-testid="settings-draft-actions"] button')].find(b=>/Deshacer/i.test(b.textContent))`);
  await sleep(400);
  const poppyBackTop = await ev(`(${slotExpr('BLUE', 'TOP')})?.innerText || ''`);
  step('11. Deshacer revierte el cambio de rol', undoOk && /POPPY/i.test(poppyBackTop));

  const banBlueOk = await click(`[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>28&&r.width<64&&r.height>28&&r.height<64&&r.y<150&&r.x>360&&r.x<700})[0]`);
  const tBan = await analyze('s12_ban');
  const tBanEv = await dcText();
  step(
    '12a. Análisis en turno de BAN evalúa denegación y sustitutos rivales',
    /BANEAR/.test(tBan) && /Efecto del ban en el potencial restante/i.test(tBanEv) && /Costo de reservar|orden de turnos/i.test(tBanEv)
  );
  await pickChamp('Zed');
  await sleep(300);
  const banRedOk = await click(`[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>28&&r.width<64&&r.height>28&&r.height<64&&r.y<150&&r.x>780&&r.x<1150})[0]`);
  await pickChamp('Syndra');
  await sleep(300);
  step('12b. Bans Azul y Rojo colocados correctamente', banBlueOk && banRedOk);
  await shot('07_bans_y_roles');

  // Autocompletar → draft completo
  await click(`document.querySelector('[data-testid="settings-trigger-btn"]')`);
  await sleep(300);
  await click(`[...document.querySelectorAll('[data-testid="settings-draft-actions"] button')].find(b=>/Autocompletar/i.test(b.textContent))`);
  await waitFor(`/Evaluación del Draft|VALOR GLOBAL/i.test(document.body.innerText)`, 20000);
  t = await text();
  await shot('08_completo');
  step('13. Autocompletar completa el draft y muestra evaluación final', /Evaluación del Draft|VALOR GLOBAL/i.test(t));

  // Escenario 14: Menú secundario discreto -> Team Prep (Draft Prep, Team, Roster, Pools, Match History, Stats, Calendar) -> volver al Sandbox
  await click(`[...document.querySelectorAll('button')].find(b=>/Ver Tablero/i.test(b.textContent))`);
  await sleep(250);
  await click(`document.querySelector('#secondary-menu-trigger')`);
  const drawerOpened = await waitFor(`!!document.querySelector('#secondary-nav-drawer')`, 3000);
  await click(`document.querySelector('[data-testid="nav-draft_prep"]')`);
  const draftPrepLoaded = await waitFor(`!!document.querySelector('[data-testid="team-prep-workspace"]') && /Fearless Draft/i.test(document.body.innerText)`, 5000);

  // Crear serie Fearless y recorrer las 7 secciones
  await setInput('[data-testid="team-prep-workspace"] input[placeholder^="Nombre de la serie"]', 'Scrim Bo3 Test');
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/Crear serie/i.test(b.textContent))`);
  await sleep(200);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Team$/i.test(b.textContent.trim()))`);
  const teamOk = await waitFor(`/Taxonomía de roles y permisos/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Roster$/i.test(b.textContent.trim()))`);
  const rosterOk = await waitFor(`/Coaching y Staff/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Champion Pools$/i.test(b.textContent.trim()))`);
  const poolsOk = await waitFor(`/Sincronización Riot API/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Match History$/i.test(b.textContent.trim()))`);
  const historyOk = await waitFor(`/Subir \\.rofl/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Stats$/i.test(b.textContent.trim()))`);
  const statsOk = await waitFor(`/Cobertura y desempeño de Pools/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Calendar$/i.test(b.textContent.trim()))`);
  const calendarOk = await waitFor(`/Agenda competitiva/i.test(document.body.innerText)`, 3000);
  await shot('09_team_prep');

  // Volver a Draft Prep y lanzar Juego 1 al Sandbox
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Draft Prep$/i.test(b.textContent.trim()))`);
  await waitFor(`/Abrir Juego 1 en Sandbox/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/Abrir Juego 1 en Sandbox/i.test(b.textContent))`);
  const backToSandbox = await waitFor(`document.querySelectorAll('#decision-center').length === 1 && !!document.querySelector('[data-testid="sandbox-prep-strip"]')`, 5000);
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
  await sleep(300);
  await click(`document.querySelector('[data-testid="sandbox-prep-strip"] button[title^="Guardar el estado actual"]')`);
  await sleep(300);

  // Abrir Draft Prep -> Juego 2 -> Abrir Juego 2 en Sandbox
  await click(`[...document.querySelectorAll('[data-testid="sandbox-prep-strip"] button')].find(b=>/Draft Prep/i.test(b.textContent))`);
  await waitFor(`/Juego 2/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Juego 2 /i.test(b.textContent.trim()))`);
  await waitFor(`/Abrir Juego 2 en Sandbox/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/Abrir Juego 2 en Sandbox/i.test(b.textContent))`);
  const g2FearlessLoaded = await waitFor(`/2 bloqueados por Fearless/i.test(document.querySelector('[data-testid="sandbox-prep-strip"]')?.innerText || '')`, 5000);

  // Comprobar bloqueo visual/funcional de Ornn tanto en PICK como en BAN
  await setInput('input[placeholder^="Buscar camp"]', 'Ornn');
  await sleep(200);
  const ornnDisabledPick = await ev(`(()=>{const img=[...document.querySelectorAll('img')].find(i=>i.alt==='Ornn'&&!i.closest('#decision-center'));return !!img?.closest('.cursor-not-allowed')})()`);
  await click(`[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>28&&r.width<64&&r.height>28&&r.height<64&&r.y<150&&r.x>360&&r.x<700})[0]`);
  await sleep(200);
  const ornnDisabledBan = await ev(`(()=>{const img=[...document.querySelectorAll('img')].find(i=>i.alt==='Ornn'&&!i.closest('#decision-center'));return !!img?.closest('.cursor-not-allowed')})()`);
  await setInput('input[placeholder^="Buscar camp"]', '');
  await click(slotExpr('BLUE', 'TOP'));
  const tFearlessDc = await analyze('s14b_fearless');
  const recNotLocked = !/RECOMENDACIÓN\s+(Ornn|Aatrox)\b/i.test(tFearlessDc) && /Fearless activo:/i.test(tFearlessDc);

  // Desvincular serie y comprobar limpieza de bloqueos
  await click(`document.querySelector('[data-testid="detach-series-btn"]')`);
  await sleep(300);
  await setInput('input[placeholder^="Buscar camp"]', 'Ornn');
  await sleep(200);
  const ornnUnlockedAfterDetach = await ev(`(()=>{const img=[...document.querySelectorAll('img')].find(i=>i.alt==='Ornn'&&!i.closest('#decision-center'));return !!img && !img.closest('.cursor-not-allowed')})()`);
  await shot('11_fearless_sandbox');
  step(
    '14b. Fearless J1->J2 bloquea PICK y BAN, informa DecisionCenter y limpia al desvincular serie',
    g2FearlessLoaded && ornnDisabledPick && ornnDisabledBan && recNotLocked && ornnUnlockedAfterDetach,
    `g2=${g2FearlessLoaded}, disPick=${ornnDisabledPick}, disBan=${ornnDisabledBan}, dc=${recNotLocked}, detach=${ornnUnlockedAfterDetach}`
  );

  // Escenario 14c: Match History sin duplicados y promoción explícita SAVED_DRAFT -> PLAYED_MATCH
  await click(`document.querySelector('#secondary-menu-trigger')`);
  await waitFor(`!!document.querySelector('#secondary-nav-drawer')`, 3000);
  await click(`document.querySelector('[data-testid="nav-match_history"]')`);
  await waitFor(`/Draft guardado \\(sin resultado\\)/i.test(document.body.innerText)`, 4000);
  const savedDraftCount = await ev(`(document.body.innerText.match(/Draft guardado \\(sin resultado\\)/gi) || []).length`);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/Reg\\. WIN/i.test(b.textContent))`);
  const promotedOk = await waitFor(`/Partida disputada/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Stats$/i.test(b.textContent.trim()))`);
  await waitFor(`/Partidas disputadas/i.test(document.body.innerText)`, 3000);
  await click(`[...document.querySelectorAll('[data-testid="team-prep-workspace"] button')].find(b=>/^Matches$/i.test(b.textContent.trim()))`);
  const statsMatchesOk = await waitFor(`/Partidas disputadas/i.test(document.body.innerText) && /1W - 0L/i.test(document.body.innerText)`, 3000);
  step(
    '14c. Match History evita duplicados de Sandbox, separa SAVED_DRAFT y actualiza Stats solo tras promoción',
    savedDraftCount === 1 && promotedOk && statsMatchesOk,
    `savedDrafts=${savedDraftCount}, promoted=${promotedOk}, stats=${statsMatchesOk}`
  );
} catch (e) {
  step('ERROR fatal del script E2E', false, e.message);
}

step('15. Errores de consola o excepciones JS', logs.length === 0, logs.length ? logs.slice(0, 6).join(' | ') : 'ninguno');
fs.writeFileSync('/tmp/e2e/result.txt', out.join('\n') + '\n');
chrome.kill();
process.exit(failures > 0 ? 1 : 0);
