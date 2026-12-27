// Capturas del overlay en modo demo para revisar el diseño: node scripts/shot_overlay.mjs <ancho> <alto> <nombre>=<query> ...
// Requiere el servidor en PORT (por defecto 3111). Escribe /tmp/shots/<nombre>.png
import { spawn } from 'node:child_process';
import fs from 'node:fs';
fs.mkdirSync('/tmp/shots', { recursive: true });
const [w, h, ...jobs] = process.argv.slice(2);
const bin = process.env.CHROME_BIN || ['/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell'].find((p) => fs.existsSync(p)) || 'chromium';
const port = 9444;
const chrome = spawn(bin, ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, `--window-size=${w},${h}`, '--user-data-dir=/tmp/shots/profile', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
for (let i = 0; i < 40 && !ws; i++) { try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const pg = t.find((x) => x.type === 'page'); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); } } catch {} await sleep(250); }
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Emulation.setDeviceMetricsOverride', { width: Number(w), height: Number(h), deviceScaleFactor: 1, mobile: false });
for (const j of jobs) {
  const k = j.indexOf('='); const name = j.slice(0, k); const q = j.slice(k + 1);
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/${q}` });
  await sleep(Number(process.env.WAIT || 4000));
  if (process.env.CLICK) { await send('Runtime.evaluate', { expression: `(() => { const el = document.querySelector(${JSON.stringify(process.env.CLICK)}); if (el) el.click(); })()` }); await sleep(Number(process.env.CLICK_WAIT || 1500)); }
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`/tmp/shots/${name}.png`, Buffer.from(r.result.data, 'base64'));
  console.log('ok', name);
}
chrome.kill();
process.exit(0);
