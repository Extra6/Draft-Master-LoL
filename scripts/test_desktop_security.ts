import assert from 'node:assert/strict';
import path from 'node:path';
import { resolveStaticPath, isAllowedHost, isTrustedSender, createStaticHandler } from '../desktop/src/securityCore';

const root = path.resolve('/app/web');
assert.equal(resolveStaticPath(root, '/index.html'), path.join(root, 'index.html'));
assert.equal(resolveStaticPath(root, '/assets/a.js'), path.join(root, 'assets', 'a.js'));
assert.equal(resolveStaticPath(root, '/'), root);
// Recorridos con ../ nunca salen de la raíz (quedan contenidos dentro de ella); % inválido y bytes nulos se rechazan.
for (const trav of ['/../secret', '/..%2fsecret', '/%2e%2e/secret', '/a/../../x', '/..\\..\\x', '/../web-evil/x']) { const r = resolveStaticPath(root, trav); assert.ok(r === null || r === root || r.startsWith(root + path.sep), `contiene ${trav} → ${r}`); }
for (const bad of ['/%E0%A4%A', '/a%00.js']) assert.equal(resolveStaticPath(root, bad), null, `rechaza ${bad}`);
assert.notEqual(resolveStaticPath(root, '/a/../b.js'), null, 'subir y bajar dentro de la raíz es válido');
assert.ok(resolveStaticPath(root, '/a/../b.js')!.startsWith(root + path.sep));
// carpeta hermana con prefijo común: /app/web-evil no es /app/web
assert.equal(isAllowedHost('127.0.0.1:5123', 5123), true);
assert.equal(isAllowedHost('localhost:5123', 5123), true);
assert.equal(isAllowedHost('evil.com:5123', 5123), false);
assert.equal(isAllowedHost('127.0.0.1:9999', 5123), false);
assert.equal(isAllowedHost(undefined, 5123), false);
const ok = ['https://draftmaster-five.vercel.app', 'http://127.0.0.1:5123'];
assert.equal(isTrustedSender('https://draftmaster-five.vercel.app/#overlay', ok), true);
assert.equal(isTrustedSender('http://127.0.0.1:5123/', ok), true);
assert.equal(isTrustedSender('https://draftmaster-five.vercel.app.evil.com/', ok), false);
assert.equal(isTrustedSender('https://evil.com/', ok), false);
assert.equal(isTrustedSender(undefined, ok), false);
assert.equal(isTrustedSender('not a url', ok), false);

// Servidor real: archivos, SPA, 403 por Host ajeno y por método, contención de rutas.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dmweb-')); const web = path.join(dir, 'web'); fs.mkdirSync(web);
fs.writeFileSync(path.join(web, 'index.html'), '<h1>spa</h1>'); fs.writeFileSync(path.join(web, 'a.js'), 'x=1'); fs.writeFileSync(path.join(dir, 'secret.txt'), 'TOP-SECRET'); fs.mkdirSync(path.join(dir, 'web-evil')); fs.writeFileSync(path.join(dir, 'web-evil', 'x.txt'), 'EVIL');
const srv = http.createServer(createStaticHandler(web, () => (srv.address() as { port: number }).port, { '.html': 'text/html', '.js': 'text/javascript' }));
await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r)); const port = (srv.address() as { port: number }).port;
const get = (p: string, o: http.RequestOptions = {}) => new Promise<{ s: number; b: string }>((res) => { const rq = http.request({ host: '127.0.0.1', port, path: p, ...o }, (r) => { let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => res({ s: r.statusCode!, b })); }); rq.end(); });
assert.deepEqual(await get('/a.js'), { s: 200, b: 'x=1' });
assert.equal((await get('/ruta/spa')).b, '<h1>spa</h1>');
assert.equal((await get('/api/x')).s, 404);
assert.equal((await get('/a.js', { headers: { Host: 'evil.com' } })).s, 403);
assert.equal((await get('/a.js', { method: 'POST' })).s, 403);
assert.equal((await get('/%E0%A4%A')).s, 400);
for (const p of ['/../secret.txt', '/..%2fsecret.txt', '/%2e%2e/secret.txt', '/../web-evil/x.txt']) { const r = await get(p); assert.ok(!r.b.includes('TOP-SECRET') && !r.b.includes('EVIL'), `no filtra ${p}`); }
srv.close(); fs.rmSync(dir, { recursive: true, force: true });
console.log('PASS  seguridad del escritorio: rutas del servidor local, Host y origen del IPC');
