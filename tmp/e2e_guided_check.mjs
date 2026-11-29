import { spawn } from 'node:child_process';
import fs from 'node:fs';

const chromeCandidates = [
  process.env.CHROME_BIN,
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
  'google-chrome',
  'chromium',
  'chromium-browser',
].filter(Boolean);
const chromeBin = chromeCandidates.find(p => !p.startsWith('/') || fs.existsSync(p)) || 'google-chrome';

const port = 9334;
fs.mkdirSync('/tmp/e2e_guided', { recursive: true });
const chrome = spawn(
  chromeBin,
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    `--remote-debugging-port=${port}`,
    '--window-size=1500,1000',
    '--user-data-dir=/tmp/e2e_guided/profile',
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
  throw new Error(`No CDP (${chromeBin})`);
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

const waitFor = async (expr, ms = 25000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const res = await ev(expr);
    if (res && !(typeof res === 'string' && res.startsWith('ERR '))) return res;
    await sleep(250);
  }
  return false;
};

const click = async expr => {
  const okScroll = await ev(`(()=>{const e=(${expr});if(!e)return false;e.scrollIntoView({block:'center'});return true})()`);
  if (!okScroll || typeof okScroll === 'string') return false;
  await sleep(120);
  const r = await ev(`(()=>{const e=(${expr});if(!e)return null;const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
  if (!r || typeof r === 'string') return false;
  for (const t of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type: t, x: r[0], y: r[1], button: 'left', clickCount: 1 });
  }
  await sleep(220);
  return true;
};

let failed = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${msg}`);
  if (!cond) failed++;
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
  await send('Storage.clearDataForOrigin', { origin: 'http://localhost:3112', storageTypes: 'local_storage,indexeddb,cache_storage' }).catch(() => {});
  await send('Page.navigate', { url: 'http://localhost:3112/' });

  ok(await waitFor(`!!document.querySelector('[data-testid="sandbox-mode-switcher"]')`, 30000), '01. Sandbox cargado');

  // Switch to Modo Guiado / vs IA
  const clickedGuided = await click(`[...document.querySelectorAll('[data-testid="sandbox-mode-switcher"] button')].find(b => /Guiado/i.test(b.textContent || ''))`);
  ok(clickedGuided, '02. Click en botón Guiado / vs IA');

  const dcMounted = await waitFor(`!!document.querySelector('#decision-center') && /Asistente Guiado en Tiempo Real/i.test(document.querySelector('#decision-center').innerText)`, 15000);
  ok(Boolean(dcMounted), '03. DecisionCenter montado en Modo Guiado');

  const dcText = await ev(`document.querySelector('#decision-center')?.innerText || ''`);
  ok(/Foco rol propio/i.test(dcText) && /Profundidad máxima activa/i.test(dcText), '04. DecisionCenter muestra Foco rol propio y profundidad máxima');

  // Wait for initial analysis to finish before toggling focus
  await waitFor(`!/Analizando|Iniciando búsqueda|Profundidad \\d+\\/\\d+/i.test(document.querySelector('#decision-center')?.innerText || '')`, 15000);

  // Check role focus button changes recommendation behavior without crashing
  const clickedMidFocus = await click(`[...document.querySelectorAll('#decision-center button')].find(b => b.textContent?.trim() === 'MID')`);
  await sleep(600);
  const clickedAllFocus = await click(`[...document.querySelectorAll('#decision-center button')].find(b => b.textContent?.trim() === 'Todos')`);
  ok(clickedMidFocus && clickedAllFocus, '05. Foco rol propio interactivo (MID -> Todos)');

  // Play through all player turns (10 user actions across 20 total turns)
  let sawEnemyFlexOrDeduced = false;
  let stepCount = 0;
  while (stepCount < 25) {
    stepCount++;
    const done = await ev(`/Resumen de Aprendizaje|Valor Global|Aprendizaje del Draft/i.test(document.body.innerText)`);
    if (done) { console.log('DONE detected at step', stepCount); break; }

    // Wait for either draft completion OR active player turn
    const ready = await waitFor(`(() => {
      if (/Resumen de Aprendizaje|Valor Global|Aprendizaje del Draft/i.test(document.body.innerText)) return 'DONE';
      const statusText = document.body.innerText;
      const isPlayerTurn = /TU TURNO/i.test(statusText) && !/RIVAL PENSANDO|IA PENSANDO/i.test(statusText);
      const hasGridCard = !![...document.querySelectorAll('div.aspect-square.rounded-lg')].find(d => !d.classList.contains('cursor-not-allowed') && !!d.querySelector('img[alt]'));
      return isPlayerTurn && hasGridCard ? 'TURN' : false;
    })()`, 25000);

    if (ready === 'DONE') { console.log('ready DONE at step', stepCount); break; }
    if (!ready) { console.log('ready TIMEOUT at step', stepCount, await ev(`document.body.innerText.slice(0,300)`)); break; }

    const boardTxt = await ev(`document.body.innerText`);
    if (/FLEX \(|DEDUCIDO:|SIN CONFIRMAR/i.test(boardTxt)) {
      sawEnemyFlexOrDeduced = true;
    }

    // Pick first available non-disabled champion card in main grid
    const picked = await click(`[...document.querySelectorAll('div.aspect-square.rounded-lg')].find(d => !d.classList.contains('cursor-not-allowed') && !!d.querySelector('img[alt]'))`);
    await sleep(250);
    const locked = await click(`[...document.querySelectorAll('button')].find(b => /^(LOCK IN|BAN)$/i.test((b.textContent || '').trim()))`);
    console.log('step', stepCount, 'picked=', picked, 'locked=', locked);
    await sleep(600);
  }

  const summaryVisible = await waitFor(`/\\d+\\/100/.test(document.body.innerText) && /Resumen|Aprendizaje|Fortalezas|Lo que hiciste bien|Valor Global/i.test(document.body.innerText)`, 15000);
  ok(summaryVisible, '06. Draft completo abre evaluación/resumen con puntaje X/100');
  ok(sawEnemyFlexOrDeduced, '07. Durante el draft la IA mostró roles flexibles/dinámicos antes de cerrar las 5 posiciones');

  // Dismiss modal/summary if covering board, then inspect all 10 slot cards for unique roles & coherent portraits
  await click(`[...document.querySelectorAll('button')].find(b => /Ver Tablero|Cerrar/i.test((b.textContent || '').trim()))`);
  await sleep(400);

  const auditBoard = await ev(`(() => {
    const cards = [...document.querySelectorAll('div')].filter(e => {
      const r = e.getBoundingClientRect();
      const t = (e.innerText || '').trim().toUpperCase();
      return r.width > 140 && r.width < 320 && r.height > 45 && r.height < 260 && /^(TOP|JUNGLE|MID|ADC|SUPPORT)\\b/.test(t) && !!e.querySelector('img');
    });
    const left = cards.filter(e => e.getBoundingClientRect().x < 450);
    const right = cards.filter(e => e.getBoundingClientRect().x > 950);
    const extractRole = t => (t.trim().toUpperCase().match(/^(TOP|JUNGLE|MID|ADC|SUPPORT)/) || [])[1] || '?';
    const leftRoles = left.map(e => extractRole(e.innerText));
    const rightRoles = right.map(e => extractRole(e.innerText));
    const mismatchImgs = cards.filter(e => {
      const img = e.querySelector('img');
      if (!img) return true;
      const alt = (img.getAttribute('alt') || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const src = (img.getAttribute('src') || '').toLowerCase();
      const textNorm = (e.innerText || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      // Check alt appears in card text and src (if champ icon url) corresponds when not custom fallback
      const altInText = alt.length > 0 && textNorm.includes(alt);
      const srcHasFallbackMismatch = img.dataset?.fallbackAppliedFor && img.dataset.fallbackAppliedFor.toLowerCase() !== alt;
      return !altInText || !!srcHasFallbackMismatch;
    }).map(e => ({ text: e.innerText.slice(0, 60), alt: e.querySelector('img')?.alt, src: e.querySelector('img')?.src?.slice(0, 60) }));
    return {
      leftCount: left.length,
      rightCount: right.length,
      leftUnique: new Set(leftRoles).size,
      rightUnique: new Set(rightRoles).size,
      leftRoles,
      rightRoles,
      mismatchImgs,
    };
  })()`);

  ok(
    auditBoard && auditBoard.leftCount === 5 && auditBoard.leftUnique === 5 && auditBoard.rightCount === 5 && auditBoard.rightUnique === 5,
    `08. Los 10 slots finales tienen exactamente 5 roles únicos por lado (${JSON.stringify(auditBoard)})`,
  );
  ok(
    auditBoard && Array.isArray(auditBoard.mismatchImgs) && auditBoard.mismatchImgs.length === 0,
    `09. Coherencia de retratos/nombres en todas las tarjetas (mismatches=${auditBoard?.mismatchImgs?.length ?? 'ERR'})`,
  );
  ok(logs.length === 0, `10. Cero errores de consola o excepciones JS (${logs.length ? logs.slice(0, 4).join(' | ') : 'ninguno'})`);
} catch (err) {
  ok(false, `Fatal: ${err.message}`);
} finally {
  chrome.kill();
}

process.exit(failed > 0 ? 1 : 0);
