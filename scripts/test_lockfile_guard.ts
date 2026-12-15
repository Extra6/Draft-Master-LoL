/**
 * Guarda del lockfile: protobufjs < 7.6.6 tiene una vulnerabilidad conocida y una herramienta externa
 * (el commit automático de metadatos) la reintrodujo dos veces. Este test falla si vuelve a pasar.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';

const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8')) as { packages: Record<string, { version?: string }> };
const cmp = (a: string, b: string) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0); return 0; };
const MIN: Record<string, string> = { protobufjs: '7.6.6' };
for (const [name, min] of Object.entries(MIN)) {
  const found = Object.entries(lock.packages).filter(([k]) => k.endsWith(`node_modules/${name}`));
  assert.ok(found.length > 0, `${name} no está en el lockfile`);
  for (const [k, v] of found) assert.ok(cmp(v.version ?? '0.0.0', min) >= 0, `${k} ${v.version} < ${min}: no revertir el lockfile (npm update ${name} --package-lock-only)`);
}
console.log('PASS  lockfile: dependencias con vulnerabilidad conocida en versión segura');
