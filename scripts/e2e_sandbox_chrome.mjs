// Verificación E2E opcional con Chrome real (sin dependencias): npm run build && PORT=3111 npm start & luego npm run test:e2e
// Requiere google-chrome en PATH. Escribe capturas y resultado en /tmp/e2e.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const port = 9333;
const chrome = spawn('google-chrome', ['--headless=new','--no-sandbox','--disable-gpu',`--remote-debugging-port=${port}`,'--window-size=1500,1000','--user-data-dir=/tmp/e2e/profile','about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pending = new Map(); const logs = [];
async function connect() {
  for (let i = 0; i < 40; i++) { try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const pg = t.find(x => x.type === 'page'); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); break; } } catch {} await sleep(250); }
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push('console.error: ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 200)); };
}
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) return 'ERR ' + r.result.exceptionDetails.text; return r.result?.result?.value; };
const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`/tmp/e2e/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const waitFor = async (expr, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(expr)) return true; await sleep(300); } return false; };
const out = [];
const step = (n, v) => { out.push(`${n}: ${v}`); console.log(`${n}: ${v}`); };
try {
  await connect(); await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: `http://localhost:${process.env.PORT || 3111}/` });
  step('home carga botón Sandbox', await waitFor(`!!document.querySelector('#start-sandbox-btn')`, 45000));
  await shot('01_home');
  step('labs en <details> colapsado', await ev(`(()=>{const d=document.querySelector('#secondary-labs');return !!d && !d.open})()`));
  step('botón sandbox habilitado', await ev(`!document.querySelector('#start-sandbox-btn').disabled`));
  await ev(`document.querySelector('#start-sandbox-btn').click()`);
  step('entra al Sandbox (Decision Center)', await waitFor(`!!document.querySelector('#decision-center') || [...document.querySelectorAll('h3,h4,span')].some(e=>/Decision Center|Centro de Decisi/i.test(e.textContent))`, 20000));
  await sleep(800); await shot('02_sandbox_vacio');
  step('un solo panel de decisión', await ev(`document.querySelectorAll('#decision-center').length`));
  step('sin panel duplicado ai-strategic-counsel', await ev(`!document.querySelector('#ai-strategic-counsel')`));
  step('sin "Sugerencias Tácticas"', await ev(`!document.body.innerText.includes('Sugerencias Tácticas')`));
  const btn = `[...document.querySelectorAll('button')].find(b=>/Analizar/i.test(b.textContent))`;
  step('botón Analizar presente', await ev(`!!(${btn})`));
  await ev(`(${btn}).click()`);

  const click = async expr => { const r = await ev(`(()=>{const e=(${expr});if(!e)return null;e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); if (!r || r === null || typeof r === 'string') return false; for (const t of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent', { type: t, x: r[0], y: r[1], button: 'left', clickCount: 1 }); await sleep(250); return true; };
  const setSearch = v => ev(`(()=>{const i=document.querySelector('input[placeholder^="Buscar camp"]');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,${JSON.stringify(v)});i.dispatchEvent(new Event('input',{bubbles:true}));return !!i})()`);
  const slotExpr = (side, role) => `[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();const t=(e.innerText||'');return r.width>150&&r.width<260&&r.height>40&&r.height<300&&(${side==='BLUE'?'r.x<260':'r.x>1240'})&&t.trim().toUpperCase().startsWith(${JSON.stringify(role)})}).sort((a,b)=>a.getBoundingClientRect().width*a.getBoundingClientRect().height-b.getBoundingClientRect().width*b.getBoundingClientRect().height)[0]`;
  const pickChamp = async (name) => { await setSearch(name); await sleep(500); return click(`document.querySelector('img[alt="${name}"]')`); };
  const place = async (side, role, name) => { const a = await click(slotExpr(side, role)); const b = await pickChamp(name); await sleep(500); return a && b; };
  const text = () => ev(`document.body.innerText`);
  const analyze = async () => { await click(`[...document.querySelectorAll('button')].find(b=>/^\\s*Analizar\\s*$/i.test(b.textContent))`); await sleep(1500); await waitFor(`!/Analizando|Profundidad \\d/.test(document.body.innerText)`, 30000); return text(); };
  const slotDump = () => ev(`[...document.querySelectorAll('div')].filter(e=>{const r=e.getBoundingClientRect();return r.width>150&&r.width<260&&r.height>40&&r.height<120&&(r.x<260||r.x>1240)}).map(e=>e.innerText.replace(/\\n+/g,' ').slice(0,40)).filter((v,i,a)=>a.indexOf(v)===i).slice(0,12)`);

  // 2. Primeros picks
  step('1er pick: Malphite TOP azul', await place('BLUE','TOP','Malphite'));
  let t = await text(); step('slot azul TOP muestra Malphite', /MALPHITE/i.test(t));
  // 3. draft parcial con interacción de nivel 1: Yasuo MID azul
  step('Yasuo MID azul', await place('BLUE','MID','Yasuo'));
  step('Fiora TOP rojo', await place('RED','TOP','Fiora'));
  step('Veigar ADC rojo', await place('RED','ADC','Veigar'));
  await sleep(800); await shot('06_parcial');
  t = await text();
  step('panel Interacciones relevantes visible (sandbox sin slot activo)', await waitFor(`!!document.querySelector('#interactions-panel')`, 5000));
  t = await text();
  step('Malphite+Yasuo: interacción confirmada (nivel 1)', /Confirmada[\s\S]{0,160}en el aire/i.test(t));
  step('texto panel', JSON.stringify(await ev(`document.querySelector('#interactions-panel')?.innerText.slice(0,400)`)));
  // seleccionar JUNGLE azul y analizar
  await click(slotExpr('BLUE','JUNGLE'));
  t = await analyze(); await shot('07_analisis_parcial');
  step('análisis de pick JUNGLE azul', /Pick Azul/i.test(t) && /JUNGLE/i.test(t));
  step('evidencia mecánica mencionada o declarada sin efecto', /Mecánica|mecánica/i.test(t) || await (async()=>{ await click(`[...document.querySelectorAll('summary')].find(s=>/Evidencia/i.test(s.textContent))`); return /mecánica/i.test(await text()); })());
  step('confianza separada del score', /Confianza (BAJA|MEDIA|ALTA)/i.test(t));
  // comparación de alternativas
  const cmpBtns = await ev(`document.querySelectorAll('button[title*="omparar"], button[aria-label*="omparar"]').length`);
  step('botones de comparar', cmpBtns);
  // consecuencias / respuesta rival
  await shot('07b_consecuencias'); step('botones DC', JSON.stringify(await ev(`[...document.querySelectorAll('#decision-center button')].map(b=>b.textContent.trim().slice(0,30))`)));
  step('dbg showCons', JSON.stringify(await ev(`(()=>{const t=document.querySelector('#decision-center').innerText;const i=t.search(/CONSECUENCIAS/i);return t.slice(i,i+500)})()`)));
  t = await text(); step('respuestas rivales plausibles visibles', /Respuestas rivales plausibles/i.test(t));
  step('aclara que son probabilidades del modelo', /no predicciones/i.test(t));
  // cambio de rol: Malphite a JUNGLE con botón J del slot TOP azul
  const roleBtn = await click(`[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()==='J'&&b.getBoundingClientRect().x<260).sort((a,b)=>a.getBoundingClientRect().y-b.getBoundingClientRect().y)[0]`);
  await sleep(600); const sd = await slotDump(); step('cambio de rol (botón J) ejecutado', roleBtn); step('slots tras cambio', JSON.stringify(sd));
  await shot('08_cambio_rol');
  // ban
  const banOk = await click(`[...document.querySelectorAll('div,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>30&&r.width<60&&r.height>30&&r.height<60&&r.y<140&&r.x>380&&r.x<700})[0]`);
  await pickChamp('Ahri'); await sleep(600); step('ban azul colocado (Ahri)', banOk);
  t = await analyze(); step('análisis tras ban responde sin romper', /Decision Center/i.test(t));
  await shot('09_ban');
  // autocompletar → draft completo
  await click(`[...document.querySelectorAll('button')].find(b=>/Autocompletar/i.test(b.textContent))`); await sleep(6000);
  t = await text(); await shot('10_completo');
  step('draft completo: aparece evaluación post-draft', /Evaluación del Draft|VALOR GLOBAL/i.test(t));
} catch (e) { step('ERROR del script', e.message); }
step('errores de consola/excepciones', logs.length ? logs.slice(0, 6).join(' | ') : 'ninguno');
fs.writeFileSync('/tmp/e2e/result.txt', out.join('\n'));
chrome.kill(); process.exit(0);
