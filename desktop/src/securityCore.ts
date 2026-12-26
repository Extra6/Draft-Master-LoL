/** Comprobaciones de seguridad puras (sin Electron) del servidor local y del IPC. */
import path from 'node:path';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** Resuelve una ruta pedida dentro de `root`; devuelve null si intenta salir (../, hermanos con prefijo común, bytes nulos, % inválido). */
export function resolveStaticPath(root: string, urlPath: string): string | null {
  let decoded: string;
  try { decoded = decodeURIComponent(urlPath); } catch { return null; }
  if (decoded.includes('\0')) return null;
  const file = path.resolve(root, '.' + path.posix.normalize('/' + decoded.replace(/\\/g, '/')));
  const rel = path.relative(root, file);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return file;
}

/** El servidor local solo atiende pedidos cuyo Host es 127.0.0.1:<puerto> o localhost:<puerto> (evita DNS rebinding desde otras webs). */
export function isAllowedHost(host: string | undefined, port: number): boolean {
  return host === `127.0.0.1:${port}` || host === `localhost:${port}`;
}

/** Un mensaje IPC solo se acepta si viene de una página de un origen propio. */
export function isTrustedSender(url: string | undefined, allowedOrigins: string[]): boolean {
  try { return allowedOrigins.includes(new URL(url ?? '').origin); } catch { return false; }
}

/** Manejador del servidor estático local: solo GET/HEAD, Host propio, rutas contenidas en `root`, SPA con index.html. */
export function createStaticHandler(root: string, getPort: () => number, mime: Record<string, string>) {
  return (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if ((req.method !== 'GET' && req.method !== 'HEAD') || !isAllowedHost(req.headers.host, getPort())) { res.statusCode = 403; return res.end(); }
    const urlPath = (req.url || '/').split('?')[0];
    let file = resolveStaticPath(root, urlPath);
    if (!file) { res.statusCode = 400; return res.end(); }
    let isFile = false;
    try { isFile = fs.statSync(file).isFile(); } catch { isFile = false; }
    if (!isFile) {
      if (urlPath.startsWith('/api/')) { res.statusCode = 404; return res.end(); }
      file = path.join(root, 'index.html');
    }
    res.setHeader('Content-Type', mime[path.extname(file).toLowerCase()] || 'application/octet-stream');
    if (req.method === 'HEAD') { res.statusCode = 200; return res.end(); }
    fs.createReadStream(file).on('error', () => {
      if (!res.headersSent) res.statusCode = 500;
      res.end();
    }).pipe(res);
  };
}
