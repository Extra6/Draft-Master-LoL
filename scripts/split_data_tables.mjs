/**
 * Divide las tablas de datos enormes en partes (idempotente; no cambia los datos).
 *   node scripts/split_data_tables.mjs [capabilities|codex|profiles|all]
 * Lo llaman automáticamente los generadores (generate_all_profiles.py/.ts, generate_codex_data.py) después de escribir
 * el archivo monolítico, para que la salida siga la estructura dividida del repo.
 * Espera el formato que producen los generadores: `export const X: Record<string, T> = {` con entradas `  "clave": {` a 2 espacios.
 */
import fs from 'node:fs';
import path from 'node:path';

const TABLES = {
  capabilities: { file: 'src/utils/championCapabilities.ts', constName: 'CAPABILITY_REGISTRY', type: 'ChampionCapabilities', dir: 'src/utils/championCapabilitiesData', prefix: 'capabilities', parts: 5, varPrefix: 'CAPABILITIES', typeImport: "import type { ChampionCapabilities } from '../championCapabilities';" },
  codex: { file: 'src/utils/codexData.ts', constName: 'CANONICAL_CHAMPION_DETAILS', type: 'ChampionDetails', dir: 'src/utils/codexDataParts', prefix: 'codex', parts: 4, varPrefix: 'CODEX', typeImport: "import type { ChampionDetails } from '../codexData';" },
  profiles: { file: 'src/utils/abilityProfilesData.ts', constName: 'ALL_173_ABILITY_PROFILES', type: 'AbilityEffectProfile', dir: 'src/utils/abilityProfilesParts', prefix: 'abilityProfiles', parts: 3, varPrefix: 'ABILITY', typeImport: 'import type { AbilityEffectProfile } from "../abilityEffectProfiles";' },
};

export function splitTable(t) {
  const L = fs.readFileSync(t.file, 'utf8').split('\n');
  const s = L.findIndex((l) => l.startsWith(`export const ${t.constName}`));
  if (s < 0) throw new Error(`${t.file}: no encuentro ${t.constName}`);
  if (L[s + 1]?.includes(`...${t.varPrefix}_PART_`) || L.slice(Math.max(0, s - 8), s).some((l) => l.includes(`_PART_`))) return 'ya dividido';
  const e = L.findIndex((l, i) => i > s && l === '};');
  const body = L.slice(s + 1, e);
  const starts = body.map((l, i) => (/^  "[^"]+": \{/.test(l) ? i : -1)).filter((i) => i >= 0);
  const entries = starts.map((a, k) => body.slice(a, starts[k + 1] ?? body.length));
  if (entries.reduce((n, x) => n + x.length, 0) !== body.length) throw new Error(`${t.file}: hay líneas fuera de entradas con el formato esperado`);
  const per = Math.ceil(entries.length / t.parts);
  fs.mkdirSync(t.dir, { recursive: true });
  const names = [];
  for (let p = 0; p < t.parts; p++) {
    const chunk = entries.slice(p * per, (p + 1) * per); if (!chunk.length) continue;
    const name = `${t.prefix}${p + 1}`, v = `${t.varPrefix}_PART_${p + 1}`; names.push([name, v]);
    fs.writeFileSync(path.join(t.dir, `${name}.ts`), `/** Parte ${p + 1}/${t.parts} de ${t.constName} (extraída de ${path.basename(t.file)}, datos sin cambios). */\n${t.typeImport}\n\nexport const ${v}: Record<string, ${t.type}> = {\n${chunk.map((x) => x.join('\n')).join('\n')}\n};\n`);
  }
  const rel = path.relative(path.dirname(t.file), t.dir).replaceAll('\\', '/');
  const imports = names.map(([n, v]) => `import { ${v} } from './${rel}/${n}';`);
  fs.writeFileSync(t.file, [...L.slice(0, s), ...imports, '', `export const ${t.constName}: Record<string, ${t.type}> = {`, ...names.map(([, v]) => `  ...${v},`), '};', ...L.slice(e + 1)].join('\n'));
  return `dividido en ${names.length} partes`;
}

// Los imports deben ir arriba del archivo: se reubican tras dividir.
function hoistImports(file) {
  const L = fs.readFileSync(file, 'utf8').split('\n');
  const imps = L.filter((l) => /^import \{ \w+_PART_\d+ \} from /.test(l));
  if (!imps.length) return;
  const rest = L.filter((l) => !imps.includes(l));
  const lastImport = rest.map((l, i) => (/^import /.test(l) || /^\} from /.test(l) ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
  rest.splice(lastImport + 1, 0, ...imps);
  fs.writeFileSync(file, rest.join('\n'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const which = process.argv[2] ?? 'all';
  for (const [k, t] of Object.entries(TABLES)) {
    if (which !== 'all' && which !== k) continue;
    const r = splitTable(t); if (r !== 'ya dividido') hoistImports(t.file);
    console.log(`${k}: ${r}`);
  }
}
