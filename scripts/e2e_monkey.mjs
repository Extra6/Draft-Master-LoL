// Monkey test de UI (sin dependencias): clics/teclas aleatorios con semilla fija sobre la app real en Chrome.
// Detecta excepciones JS, console.error, pantallas en blanco y bloqueos. Uso: PORT=3111 npm start & luego npm run test:monkey [pasos] [semilla]
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const STEPS = Number(process.argv[2]) || 150;
let seed = Number(process.argv[3]) || 4242;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
fs.mkdirSync('/tmp/e2e', { recursive: true });
const chromeBin = [
  process.env.CHROME_BIN,
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
  'google-chrome',
  'chromium',
  'chromium-browser',
].filter(Boolean).find(p => !p.startsWith('/') || fs.existsSync(p)) || 'google-chrome';
const port = 9444;
const chrome = spawn(chromeBin, ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1500,1000', '--user-data-dir=/tmp/e2e/monkey-profile', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0;
const pending = new Map();
const errors = [];
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? null : r.result?.result?.value; };

try {
  for (let i = 0; i < 40; i++) {
    try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const pg = t.find(x => x.type === 'page'); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r)); break; } } catch {}
    await sleep(250);
  }
  if (!ws) throw new Error('No se pudo conectar a CDP');
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      const t = m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300);
      if (!/Failed to load resource|ERR_|net::|fonts\.g|ddragon|cdn/i.test(t)) errors.push('console.error: ' + t);
    }
  };
  await send('Runtime.enable'); await send('Page.enable');
  const origin = `http://localhost:${process.env.PORT || 3111}`;
  await send('Storage.clearDataForOrigin', { origin, storageTypes: 'local_storage,indexeddb,cache_storage' }).catch(() => {});
  await send('Page.navigate', { url: origin + '/' });
  await sleep(4000);

  let clicks = 0, noTargetSince = null; const history = [];
  for (let s = 0; s < STEPS; s++) {
    // Lista de elementos clicables visibles (excluye enlaces externos, descargas y cierre de sesión).
    const targets = await ev(`(()=>{const out=[];for(const e of document.querySelectorAll('button,[role=button],input[type=checkbox],select,a[href^="#"],summary')){const r=e.getBoundingClientRect();if(r.width<8||r.height<8||r.bottom<0||r.top>innerHeight||e.disabled)continue;const t=(e.innerText||e.title||e.ariaLabel||'').toLowerCase();if(/cerrar sesi|salir|eliminar|borrar|descargar|exportar|logout|delete|reset|limpiar todo/.test(t))continue;out.push([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]);}return out})()`);
    if (!targets || !targets.length) {
      // Sin interactivos en el viewport hay DOS situaciones distintas que no se deben confundir:
      //  (a) pantalla en blanco real (casi sin texto) ⇒ fallo explícito si persiste;
      //  (b) hay contenido pero nada clicable a la vista (página desplazada, modal sin controles, chunk lazy cargando) ⇒ se intenta
      //      recuperar (Escape + volver arriba) y solo es fallo si NO hay recuperación en una ventana de tiempo REAL (no de iteraciones).
      const st = await ev(`(()=>({len:(document.body?document.body.innerText:'').trim().length,y:scrollY,h:document.documentElement.scrollHeight,hash:location.hash,dialog:!!document.querySelector('[role=dialog],[aria-modal=true]'),btn:document.querySelectorAll('button').length}))()`);
      noTargetSince ??= Date.now();
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' });
      await ev('window.scrollTo(0,0)');
      await sleep(200);
      const waited = Date.now() - noTargetSince;
      if (st && st.len <= 20 && waited > 5000) { errors.push(`Pantalla en blanco (texto=${st.len}) durante ${waited} ms tras el paso ${s}. Últimas acciones: ${JSON.stringify(history)}`); break; }
      if (waited > 15000) { errors.push(`Sin elementos interactivos visibles durante ${waited} ms aun tras Escape y scroll arriba (estado=${JSON.stringify(st)}). Últimas acciones: ${JSON.stringify(history)}`); break; }
      continue;
    }
    noTargetSince = null;
    const [x, y] = targets[Math.floor(rnd() * targets.length)];
    const roll = rnd();
    history.push(`${s}:${Math.round(roll * 100)}@${x},${y}`); if (history.length > 8) history.shift();
    if (roll < 0.06) { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' }); }
    else if (roll < 0.12) { await send('Input.insertText', { text: ['a', 'Ahri', 'zz', "K'Sante", ' '][Math.floor(rnd() * 5)] }); }
    else { for (const t of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', clickCount: 1 }); clicks++; }
    await sleep(120);
    if (s % 10 === 0) {
      // Invariantes funcionales: la UI nunca muestra valores rotos ni desborda horizontalmente (estado correcto, no solo "sin excepciones").
      const inv = await ev(`(()=>{const t=document.body?document.body.innerText:'';const m=t.match(/\\bNaN\\b|\\bundefined\\b|\\[object Object\\]|\\bInfinity\\b/);return{bad:m?m[0]:null,ctx:m?t.slice(Math.max(0,m.index-30),m.index+30):'',over:document.documentElement.scrollWidth>innerWidth+1,sw:document.documentElement.scrollWidth,iw:innerWidth}})()`);
      if (inv?.bad) errors.push(`Invariante: texto roto "${inv.bad}" visible tras el paso ${s}: …${String(inv.ctx).replace(/\s+/g, ' ')}…`);
      if (inv?.over) errors.push(`Invariante: desborde horizontal (${inv.sw}>${inv.iw}) tras el paso ${s}`);
    }
    if (s % 25 === 0) {
      const alive = await ev(`document.body && document.body.innerText.trim().length > 20`);
      if (!alive) errors.push(`Pantalla en blanco tras el paso ${s}`);
    }
  }
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('/tmp/e2e/monkey_final.png', Buffer.from(r.result.data, 'base64'));
  const uniq = [...new Set(errors)];
  console.log(uniq.length ? `FAIL | Monkey: ${uniq.length} error(es) distintos tras ${clicks} clics\n` + uniq.slice(0, 15).join('\n') : `PASS | Monkey: ${clicks} clics aleatorios sin excepciones ni errores de consola`);
  process.exitCode = uniq.length ? 1 : 0;
} catch (e) { console.log('FAIL | Monkey: ' + e.message); process.exitCode = 1; }
finally { try { ws?.close(); } catch {} chrome.kill(); }
