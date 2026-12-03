/**
 * Empaqueta las funciones serverless de Vercel (server/functions/*.ts) en archivos autocontenidos api/*.js.
 * Motivo: el runtime de Vercel con "type":"module" no resuelve imports relativos sin extensión entre api/ y server/ o src/.
 * Los bundles se versionan (Vercel detecta las funciones antes del build). `--check` falla si están desactualizados.
 */
import { build } from 'esbuild';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const FUNCTIONS = ['capabilities', 'health', 'client-errors', 'riot', 'gemini', 'lol', 'auth', 'workspace'];
const check = process.argv.includes('--check');
mkdirSync('api', { recursive: true });
let stale = 0;

for (const name of FUNCTIONS) {
  const result = await build({
    entryPoints: [`server/functions/${name}.ts`],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    packages: 'external',
    write: false,
    legalComments: 'none',
    logLevel: 'error',
    banner: { js: `// GENERADO por scripts/build_api.mjs desde server/functions/${name}.ts. No editar.` },
  });
  const text = result.outputFiles[0].text;
  const out = `api/${name}.js`;
  if (check) {
    const current = existsSync(out) ? readFileSync(out, 'utf8') : '';
    const h = (t) => createHash('sha256').update(t).digest('hex');
    if (h(current) !== h(text)) {
      console.error(`DESACTUALIZADO: ${out} (ejecutá npm run build:api)`);
      stale++;
    }
  } else {
    writeFileSync(out, text);
    console.log(`api/${name}.js  ${(text.length / 1024).toFixed(0)} KB`);
  }
}
if (check) {
  if (stale) process.exit(1);
  console.log('Funciones serverless al día.');
}
