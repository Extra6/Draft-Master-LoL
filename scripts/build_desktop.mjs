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
// El service worker de la PWA y los mapas de código no aportan nada dentro de Electron.
const stripUnwanted = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) stripUnwanted(full);
    else if (/^(sw|workbox-.*)\.js(\.map)?$/.test(entry.name) || entry.name.endsWith('.map')) fs.rmSync(full);
  }
};
stripUnwanted(path.join(desktop, 'web'));

for (const entry of ['main', 'preload']) {
  await build({
    entryPoints: [path.join(desktop, 'src', `${entry}.ts`)],
    outfile: path.join(desktop, 'build', `${entry}.cjs`),
    bundle: true, platform: 'node', format: 'cjs', target: 'node22', sourcemap: false, external: ['electron', 'electron-updater'], logLevel: 'info',
  });
}
for (const f of ['main.cjs', 'preload.cjs']) {
  const file = path.join(desktop, 'build', f);
  if (!fs.existsSync(file) || fs.statSync(file).size < 1000) { console.error(`ERROR: no se generó ${file}. No se puede empaquetar la app.`); process.exit(1); }
  console.log(`OK ${path.relative(root, file)} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
}
if (!fs.existsSync(path.join(desktop, 'web', 'index.html'))) { console.error('ERROR: falta desktop/web/index.html'); process.exit(1); }
console.log('Companion lista en desktop/ (npm run desktop:start para abrirla)');
