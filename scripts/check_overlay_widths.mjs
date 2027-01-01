// Verifica, con datos DEMO (identificados por ?overlay=1), que cada pantalla del overlay no desborda horizontalmente
// ni deja texto cortado en 340, 480, 768 y 1440 px. Uso: PORT=3111 node scripts/check_overlay_widths.mjs  (servidor en marcha)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const bin = process.env.CHROME_BIN || ['/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell'].find((p) => fs.existsSync(p)) || 'chromium';
const port = 9447, base = `http://localhost:${process.env.PORT || 3111}/`;
const screens = ['?overlay=1', '?overlay=1&build=1', '?overlay=1&vs=1', '?overlay=1&idle=1', '?overlay=1&live=1', '?overlay=1&postgame=1', '?overlay=1&scout=1', '?overlay=1&scout=1&full=1'];
const widths = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [340, 480, 768, 820, 1440];
// Se repite con la arquitectura heredada y con v2 (lista RankedRecList + chips de contexto/viabilidad), para detectar desbordes de v2.
const archs = process.env.ARCHS ? process.env.ARCHS.split(',') : ['legacy', 'v2'];
const chrome = spawn(bin, ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=1440,900', '--user-data-dir=/tmp/chk_widths', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
for (let i = 0; i < 40 && !ws; i++) { try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const pg = t.find((x) => x.type === 'page'); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); } } catch { ws = null; await sleep(250); } }
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const bad = []; let n = 0;
for (const arch of archs) {
const prev = globalThis.__scriptId;
if (prev) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: prev });
const reg = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('dm_overlay_settings_v1',JSON.stringify({recommendArchitecture:'${arch}'}))}catch(e){}` });
globalThis.__scriptId = reg.result?.identifier;
for (const w of widths) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
  for (const s of screens) {
    await send('Page.navigate', { url: base + s + (arch === 'v2' ? '&rec=v2' : '') }); await sleep(3500);
    if (process.env.STRESS) { // estrés: cada hoja de texto recibe una palabra larguísima sin espacios y cada chip/etiqueta se triplica
      await send('Runtime.evaluate', { expression: `(() => { const LONG = 'NombreExtremadamenteLargoSinEspaciosParaForzarDesbordeHorizontal0123456789'.slice(0, ${Number(process.env.STRESS_LEN || 70)}); for (const el of document.querySelectorAll('body *')) { if (${process.env.STRESS_SEL ? `el.closest(${JSON.stringify(process.env.STRESS_SEL)}) && ` : ''}${process.env.STRESS_SKIP_CHROME ? "!el.closest('button,[class*=tracking-],[class*=tabular-nums],[class*=font-mono]') && /[A-Za-zÀ-ÿ]{4,}/.test(el.textContent) && " : ''}el.children.length === 0 && el.textContent && el.textContent.trim().length > 0 && !['SCRIPT','STYLE'].includes(el.tagName)) { el.textContent = el.textContent + ' ' + LONG; if (/chip|badge|tag|pill|rec-v2/.test(el.className?.toString() || '')) el.textContent = el.textContent + ' ' + LONG; } } })()` }); await sleep(400);
    }
    const r = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const de = document.documentElement; const over = []; for (const el of document.querySelectorAll('body *')) { const b = el.getBoundingClientRect(); if (b.width > 0 && (b.right > innerWidth + 1 || b.left < -1)) { const cs = getComputedStyle(el); if (cs.position !== 'fixed' && !el.closest('[class*=overflow-x-auto],[class*=overflow-auto]')) over.push(el.tagName + '.' + String(el.className).slice(0, 50)); } } return { sw: de.scrollWidth, iw: innerWidth, text: document.body.innerText.length, over: over.slice(0, 3) }; })()` });
    const v = r.result?.result?.value; n++;
    if (!v || v.sw > v.iw + 1 || v.text < 10 || v.over.length) bad.push(`[${arch}] ${w}px ${s}: ${JSON.stringify(v)}`);
  }
}
}
chrome.kill();
if (bad.length) { console.log(`FAIL ${bad.length}/${n}`); bad.forEach((b) => console.log('  ' + b)); process.exit(1); }
console.log(`PASS${process.env.STRESS ? ' (ESTRÉS: textos largos)' : ''} | overlay demo sin desborde horizontal ni pantalla vacía: ${n} combinaciones (${archs.join('+')} × ${widths.join('/')} px × ${screens.length} pantallas)`);
