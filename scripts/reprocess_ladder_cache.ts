/**
 * Reprocesa SOLO la caché local (.cache/ladder/<REGION>/*.json). Cero llamadas a Riot; no modifica la caché.
 *
 *   npm run reprocess:ladder -- --inspect                 ← diagnóstico: formatos reales y motivos de descarte
 *   npm run reprocess:ladder -- --patch 26.23 --dry-run   ← calcula y valida, no escribe nada
 *   npm run reprocess:ladder -- --patch 26.23             ← escribe src/data/ladderMeta.json y ladderDrafts.json
 *
 * --patch acepta el nombre de temporada (26.23) o la versión interna (16.23): Match-V5 devuelve gameVersion "16.23.x".
 * Solo escribe si hay ≥200 partidas válidas (y, con --patch, ningún parche ajeno); la escritura es atómica.
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveDraftmasterChampionId } from '../src/utils/championNumericKeys';
import { latestPatch, patchForms } from '../src/ladder/aggregate';
import { buildOutputs, processMatches } from '../src/ladder/process';
import type { LadderMatch } from '../src/ladder/aggregate';

const flag = (n: string) => process.argv.includes(`--${n}`);
const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const dir = arg('dir', '.cache/ladder');
const patches = arg('patch', '').split(',').map((x) => x.trim()).filter(Boolean);
if (!fs.existsSync(dir)) { console.error(`No existe ${dir}. Corré este comando en la carpeta del proyecto donde está la caché.`); process.exit(1); }

const regions: string[] = []; const files: string[] = [];
for (const r of fs.readdirSync(dir).sort()) {
  const d = path.join(dir, r);
  if (!fs.statSync(d).isDirectory()) continue;
  const fs_ = fs.readdirSync(d).filter((f) => f.endsWith('.json'));
  if (fs_.length) { regions.push(r); for (const f of fs_) files.push(path.join(d, f)); }
}
console.log(`Caché: ${files.length} archivos en ${regions.length} regiones (${regions.join(', ')})`);

let unreadable = 0;
function* load(): Generator<LadderMatch> {
  for (const f of files) { try { yield JSON.parse(fs.readFileSync(f, 'utf8')) as LadderMatch; } catch { unreadable++; } }
}
const resolve = (p: any) => resolveDraftmasterChampionId({ numericKey: p.championId, riotChampionName: p.championName });

if (flag('inspect')) {
  const count = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  const versions = new Map<string, number>(), queues = new Map<string, number>(), parts = new Map<string, number>(), pos = new Map<string, number>(), miss = new Map<string, number>();
  const keys = new Map<string, number>();
  let n = 0, noInfo = 0;
  for (const m of load()) {
    n++;
    if (!m.info) { noInfo++; continue; }
    for (const k of Object.keys(m.info)) count(keys, k);
    count(versions, String(m.info.gameVersion ?? '(ausente)').split('.').slice(0, 2).join('.') + '  ← ' + JSON.stringify(m.info.gameVersion ?? null).slice(0, 30));
    count(queues, String(m.info.queueId));
    count(parts, String(m.info.participants?.length));
    for (const p of m.info.participants ?? []) { count(pos, String(p.teamPosition || '(vacío)')); if (!resolve(p)) count(miss, `${p.championName}/${p.championId}`); }
  }
  const top = (m: Map<string, number>, k = 8) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => `${a}: ${b}`).join('\n    ');
  console.log(`\nArchivos leídos: ${n} (ilegibles: ${unreadable}, sin "info": ${noInfo})`);
  console.log(`Campos de info más comunes:\n    ${top(keys, 14)}`);
  console.log(`gameVersion (ejemplos reales, parche → valor crudo):\n    ${top(versions)}`);
  console.log(`  → formas de parche que acepta el filtro para el primer valor: ${patchForms([...versions.keys()][0]?.split('  ')[0] + '.0.0')}`);
  console.log(`queueId:\n    ${top(queues)}\nparticipantes por partida:\n    ${top(parts)}\nteamPosition:\n    ${top(pos)}`);
  console.log(`Campeones sin resolver: ${miss.size ? '\n    ' + top(miss, 10) : 'ninguno'}`);
  process.exit(0);
}

const now = Date.now();
if (patches.length === 1 && patches[0] === 'latest') { const lp = latestPatch(load()); patches.splice(0, 1, ...(lp ? [lp] : [])); console.log('Parche más reciente detectado:', lp ?? '(ninguno)'); }
const r = processMatches(load(), resolve, now, patches);
const out = buildOutputs(r, { regions, now, patches });
const champs = Object.keys(out.meta.champions).length;
const roleCells = Object.values(out.meta.champions).reduce((a, c) => a + Object.keys(c.roles).length, 0);
console.log(`\nPartidas: ${r.total} leídas · ${r.valid} válidas · ${unreadable} ilegibles`);
console.log('Motivos de descarte:', JSON.stringify(r.stats));
console.log('Distribución por parche (válidas):', JSON.stringify(out.meta.meta.patches));
console.log(`Campeones: ${champs} · combinaciones campeón+rol: ${roleCells} · cruces de línea: ${Object.keys(out.meta.lane).length} · pares: ${Object.keys(out.meta.pairs).length}`);
console.log(`Rango de fechas: ${out.meta.meta.dateRange.join(' → ')} · muestra de drafts: ${out.drafts.meta.count}`);
if (out.errors.length) { console.error('\nNO se escribió nada:\n - ' + out.errors.join('\n - ')); process.exit(2); }
if (flag('dry-run')) { console.log('\n(dry-run) Validación OK: no se escribió nada.'); process.exit(0); }
const writeAtomic = (f: string, data: unknown) => { const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, f); };
writeAtomic('src/data/ladderMeta.json', out.meta);
writeAtomic('src/data/ladderDrafts.json', out.drafts);
console.log('\nEscritos: src/data/ladderMeta.json y src/data/ladderDrafts.json (caché intacta, sin llamadas a Riot).');
