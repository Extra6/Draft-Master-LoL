import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { extractRecentErrors, formatLine, MAX_RECENT_ERRORS, MAX_TAIL_BYTES, shouldRotate } from './logCore';

export const logDir = () => path.join(app.getPath('userData'), 'logs');
const logFile = () => path.join(logDir(), 'companion.log');

/** Registro local en %APPDATA%/…/logs/companion.log (se rota a 1 MB, con secretos ocultos). Nunca lanza errores. */
export function log(level: 'info' | 'warn' | 'error', ...args: unknown[]): void {
  try {
    fs.mkdirSync(logDir(), { recursive: true });
    const f = logFile();
    try { if (shouldRotate(fs.statSync(f).size)) fs.renameSync(f, path.join(logDir(), 'companion.old.log')); } catch { /* aún no existe */ }
    fs.appendFileSync(f, formatLine(level, args));
  } catch { /* sin permisos: se ignora */ }
}

/**
 * Lee solo la cola del registro local (`companion.log`) y devuelve las últimas líneas de error/aviso ya saneadas.
 * Nunca acepta rutas del renderer ni lanza excepciones.
 */
export function readRecentErrors(limit = MAX_RECENT_ERRORS): string[] {
  try {
    const f = logFile();
    if (!fs.existsSync(f)) return [];
    const st = fs.statSync(f);
    if (!st.isFile() || st.size <= 0) return [];
    const readLen = Math.min(st.size, MAX_TAIL_BYTES);
    const start = Math.max(0, st.size - readLen);
    const buf = Buffer.alloc(readLen);
    const fd = fs.openSync(f, 'r');
    try {
      fs.readSync(fd, buf, 0, readLen, start);
    } finally {
      fs.closeSync(fd);
    }
    return extractRecentErrors(buf.toString('utf8'), limit);
  } catch {
    return [];
  }
}

