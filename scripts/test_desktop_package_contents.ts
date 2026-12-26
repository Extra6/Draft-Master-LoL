/**
 * Verifica que la configuración de empaquetado de escritorio (`desktop/package.json`)
 * solo incluya archivos de producción y excluya archivos de desarrollo, pruebas,
 * secretos (.env), sourcemaps (.map) y rutas locales absolutas.
 * Sin dependencias nuevas.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const desktopDir = path.join(root, 'desktop');
const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf8')) as {
  main?: string;
  build?: { files?: string[]; publish?: unknown[] };
};

assert.equal(pkg.main, 'build/main.cjs', 'desktop main entry debe ser build/main.cjs');
const files = pkg.build?.files ?? [];
assert.ok(files.length > 0, 'desktop/package.json build.files no puede estar vacío');

const ALLOWED = new Set(['build/**', 'web/**', 'assets/icon.png', 'package.json']);
const FORBIDDEN_PATTERN = /(\.env|src\/|scripts\/|test_|spec\.|\.map|\.\.\/|node_modules|data\/|\.git)/i;

for (const entry of files) {
  assert.ok(!FORBIDDEN_PATTERN.test(entry), `Entrada prohibida en build.files: ${entry}`);
  assert.ok(ALLOWED.has(entry), `Entrada inesperada en build.files (revisar allowlist): ${entry}`);
}

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

const buildScript = fs.readFileSync(path.join(root, 'scripts', 'build_desktop.mjs'), 'utf8');
assert.ok(buildScript.includes('sourcemap: false'), 'build_desktop.mjs debe desactivar sourcemaps');
assert.ok(buildScript.includes("endsWith('.map')"), 'build_desktop.mjs debe eliminar archivos .map');

// Si ya existe desktop/build o desktop/web (p. ej. tras desktop:build), verificar su contenido real.
const packagedDirs = [path.join(desktopDir, 'build'), path.join(desktopDir, 'web')];
const inspected: string[] = [];
const FORBIDDEN_ARTIFACT = /(^|[\\/])(\.env(\..+)?|test_.*\.(?:js|ts|cjs|mjs)|.*\.spec\.(?:js|ts)|sw\.js|workbox-.*\.js|.*\.map)$/i;

for (const d of packagedDirs) {
  for (const f of walkFiles(d)) {
    const rel = path.relative(desktopDir, f).replace(/\\/g, '/');
    inspected.push(rel);
    assert.ok(!FORBIDDEN_ARTIFACT.test(rel), `Archivo no permitido en paquete de escritorio: ${rel}`);
    if (rel.startsWith('build/') && rel.endsWith('.cjs')) {
      const content = fs.readFileSync(f, 'utf8');
      assert.ok(!content.includes('sourceMappingURL='), `${rel} no debe incluir sourceMappingURL`);
      assert.ok(!content.includes('/app/applet'), `${rel} no debe incluir rutas locales del workspace`);
      assert.ok(!/RGAPI-[A-Za-z0-9-]{8,}/.test(content), `${rel} no debe contener API keys`);
    }
  }
}

console.log(`PASS  desktop package contents: allowlist verificada (${files.length} entradas, ${inspected.length} artefactos inspeccionados).`);
