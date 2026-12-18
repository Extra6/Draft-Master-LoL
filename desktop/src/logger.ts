import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { formatLine, shouldRotate } from './logCore';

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
