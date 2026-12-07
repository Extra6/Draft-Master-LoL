/**
 * Pruebas de las funciones serverless de Vercel usando los bundles REALES generados (api/*.js), servidos con un
 * http.Server que reproduce la semántica de Vercel (rewrites de vercel.json → query `__*Path`).
 * No llaman a Riot/Gemini/Data Dragon: validan enrutamiento, métodos, validación de entrada, límites y no-fuga de secretos.
 * También verifica que el frontend solo use endpoints /api/* que existen y estén enrutados en vercel.json.
 */
import http from 'node:http';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

let failed = 0;
const assert = (c: boolean, m: string) => {
  console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`);
  if (!c) failed++;
};

const SECRET_RIOT = 'RGAPI-SECRET-DO-NOT-LEAK-123456';
const SECRET_GEMINI = 'GEMINI-SECRET-DO-NOT-LEAK-654321';
process.env.RIOT_API_KEY = SECRET_RIOT;
delete process.env.GEMINI_API_KEY; // sin clave: el servicio usa su motor determinista, nunca una respuesta de IA falsa

const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
type Rewrite = { source: string; destination: string };
const rewrites: Rewrite[] = vercel.rewrites;

/** Aplica el primer rewrite de vercel.json que matchee (subset suficiente: :param y :path*). */
function applyRewrite(urlStr: string): { fn: string | null; url: string } {
  const u = new URL(urlStr, 'http://x');
  for (const rw of rewrites) {
    const names: string[] = [];
    const rx = new RegExp(
      '^' +
        rw.source.replace(/:([a-zA-Z]+)\*/g, (_m, n) => (names.push(n), '(.*)')).replace(/:([a-zA-Z]+)/g, (_m, n) => (names.push(n), '([^/]+)')) +
        '$'
    );
    const m = rx.exec(u.pathname);
    if (!m) continue;
    if (rw.destination === '/index.html') return { fn: null, url: urlStr };
    let dest = rw.destination;
    names.forEach((n, i) => (dest = dest.replace(`:${n}*`, m[i + 1] ?? '').replace(`:${n}`, m[i + 1] ?? '')));
    const d = new URL(dest, 'http://x');
    u.searchParams.forEach((v, k) => d.searchParams.append(k, v));
    return { fn: d.pathname.replace(/^\/api\//, ''), url: d.pathname + d.search };
  }
  const direct = u.pathname.match(/^\/api\/([a-z-]+)$/);
  return { fn: direct ? direct[1] : null, url: urlStr };
}

async function main() {
  type ServerlessReq = http.IncomingMessage & { query?: Record<string, string>; body?: unknown };
  const handlers: Record<string, (req: ServerlessReq, res: http.ServerResponse) => unknown> = {};
  for (const n of ['capabilities', 'health', 'client-errors', 'riot', 'gemini', 'lol', 'auth', 'workspace']) {
    assert(existsSync(`api/${n}.js`), `Existe el bundle api/${n}.js`);
    handlers[n] = (await import(pathToFileURL(join(process.cwd(), `api/${n}.js`)).href)).default;
    assert(typeof handlers[n] === 'function', `api/${n}.js exporta un handler por defecto`);
  }

  const server = http.createServer(async (req, res) => {
    const { fn, url } = applyRewrite(req.url || '/');
    if (!fn || !handlers[fn]) {
      res.statusCode = 404;
      res.end('no function');
      return;
    }
    const parsed = new URL(url, 'http://x');
    const sreq = req as ServerlessReq;
    sreq.query = Object.fromEntries(parsed.searchParams.entries());
    req.url = url;
    // Vercel entrega el cuerpo ya parseado en req.body para JSON
    if (req.method === 'POST') {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const raw = Buffer.concat(chunks).toString('utf8');
      try {
        sreq.body = raw ? JSON.parse(raw) : undefined;
      } catch {
        sreq.body = raw;
      }
    }
    await handlers[fn](sreq, res);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const call = async (method: string, path: string, body?: unknown) => {
    const r = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
    const text = await r.text();
    let json: Record<string, unknown> | null = null;
    try {
      const parsed: unknown = JSON.parse(text);
      json = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch { /* no JSON */ }
    return { status: r.status, text, json, headers: r.headers };
  };

  // capabilities
  let r = await call('GET', '/api/capabilities');
  assert(r.status === 200 && r.json?.riotApiConfigured === true && !r.text.includes(SECRET_RIOT), '/api/capabilities informa configuración sin exponer la clave');
  assert(r.headers.get('cache-control') === 'no-store', '/api/capabilities no se cachea');
  assert((await call('POST', '/api/capabilities', {})).status === 405, '/api/capabilities rechaza POST (405)');

  // health & client-errors
  r = await call('GET', '/api/health');
  assert(r.status === 200 && r.json?.ok === true && r.json?.database !== undefined, '/api/health devuelve estado operativo');
  assert((await call('POST', '/api/health', {})).status === 405, '/api/health rechaza POST (405)');
  r = await call('POST', '/api/client-errors', { type: 'error', message: 'Test UI error', route: '/' });
  assert(r.status === 202 && r.json?.accepted === true, 'POST /api/client-errors acepta reporte válido (202)');
  r = await call('POST', '/api/client-errors', { type: 'invalid', message: 'oops' });
  assert(r.status === 400 && r.json?.code === 'INVALID_CLIENT_ERROR_TYPE', 'POST /api/client-errors valida tipo');

  // auth & workspace (rutas reescritas)
  r = await call('POST', '/api/auth/me', {});
  assert(r.status === 405, 'POST /api/auth/me → 405');
  r = await call('GET', '/api/auth/noExiste');
  assert(r.status === 404 && r.json?.code === 'AUTH_ROUTE_NOT_FOUND', 'Ruta auth inexistente → 404');
  r = await call('GET', '/api/workspace');
  assert(r.status === 401 && r.json?.code === 'AUTH_REQUIRED', 'GET /api/workspace sin sesión → 401');
  r = await call('GET', '/api/user/state');
  assert(r.status === 401 && r.json?.code === 'AUTH_REQUIRED', 'GET /api/user/state sin sesión → 401');

  // riot (rutas reescritas)
  r = await call('POST', '/api/riot/resolve-account', { gameName: 'a/b', tagLine: 'LAS', region: 'LA2' });
  assert(r.status === 400 && r.json?.code === 'RIOT_INVALID_INPUT', 'POST /api/riot/resolve-account valida gameName antes de tocar la red');
  r = await call('POST', '/api/riot/resolve-account', { gameName: 'Faker', tagLine: 'KR1', region: 'ATLANTIS' });
  assert(r.status === 400 && r.json?.code === 'RIOT_INVALID_REGION', 'Región inválida → 400 RIOT_INVALID_REGION');
  r = await call('GET', '/api/riot/resolve-account');
  assert(r.status === 405, 'GET /api/riot/resolve-account → 405');
  r = await call('GET', '/api/riot/mastery/LA2/not-a-puuid');
  assert(r.status === 400 && r.json?.code === 'RIOT_INVALID_PUUID', 'GET /api/riot/mastery con PUUID inválido → 400');
  r = await call('GET', '/api/riot/matches/LA2/not-a-puuid?count=5');
  assert(r.status === 400, 'GET /api/riot/matches conserva el querystring tras el rewrite y valida PUUID');
  r = await call('GET', '/api/riot/match-analysis/LA2/LA2_1234567890');
  assert(r.status === 400 && r.json?.code === 'RIOT_INVALID_PUUID', 'GET /api/riot/match-analysis exige PUUID válido en query');
  r = await call('GET', '/api/riot/match-analysis/LA2/bad-match?puuid=' + 'a'.repeat(78));
  assert(r.status === 400 && r.json?.code === 'RIOT_INVALID_MATCH_ID', 'GET /api/riot/match-analysis valida formato de matchId');
  r = await call('POST', '/api/riot/match-analysis/LA2/LA2_1234567890?puuid=' + 'a'.repeat(78), {});
  assert(r.status === 405, 'POST /api/riot/match-analysis rechaza método con 405');
  r = await call('GET', '/api/riot/nada');
  assert(r.status === 404 && r.json?.code === 'RIOT_ROUTE_NOT_FOUND', 'Ruta Riot inexistente → 404');
  r = await call('POST', '/api/riot/sync-player', '{no json');
  assert(r.status === 400, 'Cuerpo JSON inválido → 400 (sin 500)');

  // lol
  r = await call('GET', '/api/lol/champions/abc');
  assert(r.status === 400, 'GET /api/lol/champions/:version valida formato de versión');
  r = await call('GET', '/api/lol/img/champion/16.1.1/..%2Fetc');
  assert(r.status === 400 || r.status === 404, 'Proxy de imágenes no resuelve ids con path traversal');
  r = await call('GET', '/api/lol/img/splash/Aa$');
  assert(r.status === 400, 'Proxy de splash valida id');
  r = await call('GET', '/api/lol/otra');
  assert(r.status === 404, 'Ruta lol inexistente → 404');
  r = await call('POST', '/api/lol/versions', {});
  assert(r.status === 405, '/api/lol/* solo admite GET');

  // gemini
  r = await call('GET', '/api/gemini/evaluateBan');
  assert(r.status === 405, 'GET /api/gemini/* → 405');
  r = await call('POST', '/api/gemini/noExiste', {});
  assert(r.status === 404, 'Endpoint Gemini inexistente → 404');
  r = await call('POST', '/api/gemini/constructor', {});
  assert(r.status === 404, 'Endpoint "constructor" no resuelve a prototipos de Object');
  r = await call('POST', '/api/gemini/evaluateDraft', { goal: 'x'.repeat(501) });
  assert(r.status === 400, 'evaluateDraft rechaza goal > 500 caracteres');
  r = await call('POST', '/api/gemini/handleDebate', { userDefense: 'x'.repeat(301) });
  assert(r.status === 400, 'handleDebate rechaza userDefense > 300 caracteres');
  r = await call('POST', '/api/gemini/analyzeComposition', { state: null });
  assert((r.status === 200 || r.status === 500) && !r.text.includes(SECRET_GEMINI) && !r.text.includes(SECRET_RIOT), 'Gemini con entrada inválida responde 200/500 controlado sin fugas');
  assert(r.status !== 500 || typeof r.json?.error === 'string', 'Un fallo del backend se devuelve como error real (sin respuesta inventada)');

  server.close();

  // Frontend ↔ rutas
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) && files.push(p); } };
  walk('src');
  const prefixes = new Set<string>();
  for (const f of files) {
    for (const m of readFileSync(f, 'utf8').matchAll(/['"`](\/api\/[a-zA-Z-]+)/g)) prefixes.add(m[1]);
  }
  const routable = (prefix: string) => {
    const isDirect =
      prefix === '/api/capabilities' ||
      prefix === '/api/health' ||
      prefix === '/api/client-errors';
    const probe = isDirect ? prefix : `${prefix}/x`;
    const rw = applyRewrite(probe);
    return rw.fn !== null && existsSync(`api/${rw.fn.split('?')[0]}.js`);
  };
  const missing = [...prefixes].filter((p) => !routable(p));
  assert(prefixes.size >= 4 && missing.length === 0, `Todo endpoint usado por el frontend (${[...prefixes].join(', ')}) está enrutado a una función de Vercel${missing.length ? ' — faltan: ' + missing.join(', ') : ''}`);

  // Secretos fuera del cliente
  const clientSrc = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  assert(!/process\.env\.(RIOT_API_KEY|GEMINI_API_KEY)/.test(clientSrc) || files.filter((f) => /process\.env\.(RIOT_API_KEY|GEMINI_API_KEY)/.test(readFileSync(f, 'utf8'))).every((f) => !f.startsWith('src/components') && !f.startsWith('src/services/riotClient')), 'El código de cliente no lee claves de entorno');
  assert(!/VITE_(RIOT|GEMINI)/i.test(clientSrc + readFileSync('.env.example', 'utf8')), 'Ninguna clave usa prefijo VITE_ (que Vite expondría al navegador)');
  if (existsSync('dist/assets')) {
    const leaked = readdirSync('dist/assets').filter((f) => f.endsWith('.js') && /RGAPI-[0-9a-f]{8}-[0-9a-f]{4}-|RGAPI-SECRET-DO-NOT-LEAK|process\.env\.(RIOT_API_KEY|GEMINI_API_KEY)|AIza[0-9A-Za-z_-]{20,}/.test(readFileSync(join('dist/assets', f), 'utf8')));
    assert(leaked.length === 0, 'El bundle del cliente (dist/assets) no contiene valores de claves ni lecturas de process.env de claves');
  }

  console.log(failed ? `\n${failed} prueba(s) serverless fallaron` : '\nTodas las pruebas serverless pasaron');
  process.exit(failed ? 1 : 0);
}
main();
