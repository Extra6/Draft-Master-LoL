// Empaqueta la companion app: web (vite) → desktop/web, proceso principal y preload (esbuild) → desktop/build.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');
const desktop = path.join(root, 'desktop');
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });

if (!process.argv.includes('--skip-web')) run('npx vite build');
fs.rmSync(path.join(desktop, 'web'), { recursive: true, force: true });
fs.cpSync(path.join(root, 'dist'), path.join(desktop, 'web'), { recursive: true });
// El service worker de la PWA no aporta nada dentro de Electron.
for (const f of fs.readdirSync(path.join(desktop, 'web'))) if (/^(sw|workbox-.*)\.js(\.map)?$/.test(f)) fs.rmSync(path.join(desktop, 'web', f));

for (const entry of ['main', 'preload']) {
  await build({
    entryPoints: [path.join(desktop, 'src', `${entry}.ts`)],
    outfile: path.join(desktop, 'build', `${entry}.cjs`),
    bundle: true, platform: 'node', format: 'cjs', target: 'node22', external: ['electron'], logLevel: 'info',
  });
}
console.log('Companion lista en desktop/ (npm run desktop:start para abrirla)');
