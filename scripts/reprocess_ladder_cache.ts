/**
 * Reprocesa SOLO la caché local (.cache/ladder/<REGION>/*.json). Cero llamadas a Riot; no modifica la caché.
 *
 *   npm run reprocess:ladder -- --inspect                 ← diagnóstico: formatos reales y motivos de descarte
 *   npm run reprocess:ladder -- --patch 26.23 --dry-run   ← calcula y valida, no escribe nada
 *   npm run reprocess:ladder -- --patch 26.23             ← escribe src/data/ladderMeta.json y ladderDrafts.json
 *
 *
 *   npm run reprocess:ladder -- --train-frac 0.7 --out-dir .cache/holdout   ← meta SOLO con el 70% más antiguo (no toca src/data);
 *     deja .cache/holdout/ladderMeta.json y cut.json para el backtest sin fuga (ver backtest:ladder --holdout-dir).
 *
 * --patch acepta el nombre de temporada (26.23) o la versión interna (16.23): Match-V5 devuelve gameVersion "16.23.x".
 * Solo escribe si hay ≥200 partidas válidas (y, con --patch, ningún parche ajeno); la escritura es atómica.
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveDraftmasterChampionId } from '../src/utils/championNumericKeys';
import { splitByInclusiveCut } from '../src/research/sealedCut';
import { latestPatch, patchForms, patchMatches } from '../src/ladder/aggregate';
import { loadMasterUnion, DEFAULT_MIN_MASTER } from './_masterList';
import { buildOutputs, processMatches } from '../src/ladder/process';
import type { LadderMatch } from '../src/ladder/aggregate';
import type { PatchChanges } from '../src/ladder/patchChanges';
import { LADDER_MAX_AGE_DAYS } from '../src/ladder/aggregate';

const flag = (n: string) => process.argv.includes(`--${n}`);
const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const dir = arg('dir', '.cache/ladder');
// Cambios de parche (Data Dragon entre parches): invalidan parcialmente partidas anteriores al cambio. Opcional.
const changes: PatchChanges | undefined = (() => { try { const f = 'src/data/patchChanges.json'; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) as PatchChanges : undefined; } catch { return undefined; } })();
if (changes) console.log(`Cambios de parche: ${Object.keys(changes.champions).length} campeones y ${Object.keys(changes.items).length} ítems con cambios en ${changes.patches.join(', ')}`);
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
const resolve = (p: import('../src/ladder/aggregate').LadderParticipant) => resolveDraftmasterChampionId({ numericKey: p.championId, riotChampionName: p.championName });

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

const explicitCutArg = Number(arg('cut-ms', '0')) || 0;
if (process.argv.includes('--cut-ms') && !(explicitCutArg > 0)) { console.error('--cut-ms inválido (epoch ms > 0).'); process.exit(1); }
if (explicitCutArg > 0 && !arg('out-dir', '')) { console.error('--cut-ms requiere --out-dir (nunca escribe en src/data).'); process.exit(1); }
// --cut-ms fuerza SIEMPRE la rama de holdout (antes, sin --train-frac caía a la ruta de producción y escribía src/data con TODAS las partidas).
const trainFrac = explicitCutArg > 0 ? 0.5 : Number(arg('train-frac', '0'));
// El parche se resuelve antes de ramificar (antes, 'latest' llegaba sin resolver al modo --train-frac). Sin --patch en --train-frac se usa el más reciente.
if (trainFrac > 0 && trainFrac < 1 && !patches.length && !(explicitCutArg > 0)) {
  // El parche más reciente puede ser muy nuevo (pocas partidas → backtest sin poder estadístico): si tiene < MIN, se suma el anterior(es).
  const MIN = Number(arg('min-backtest-games', '6000')); const counts = new Map<string, number>();
  for (const m of load()) { const v = m.info?.gameVersion?.split('.').slice(0, 2).join('.'); if (v) counts.set(v, (counts.get(v) ?? 0) + 1); }
  const order = [...counts.keys()].sort((a, b) => { const [x1, x2] = a.split('.').map(Number), [y1, y2] = b.split('.').map(Number); return (y1 - x1) || (y2 - x2); });
  let acc = 0; const pick: string[] = [];
  for (const v of order) { pick.push(v); acc += counts.get(v)!; if (acc >= MIN) break; }
  if (pick.length) console.log(`Backtest sobre parche(s) ${pick.join(', ')} (${acc} partidas en caché)`);
  patches.push(...pick.length ? pick : ['latest']);
}
// Por defecto se usan TODAS las partidas de la caché, de cualquier parche (hasta 1 año de antigüedad; las recientes pesan más).
// --patch 26.23 filtra a un parche; --patch latest, al más reciente.
if (patches.length === 1 && patches[0] === 'all') patches.splice(0, 1);
if (patches.length === 1 && patches[0] === 'latest') { const lp = latestPatch(load()); patches.splice(0, 1, ...(lp ? [lp] : [])); console.log('Parche más reciente detectado:', lp ?? '(ninguno)'); }
if (trainFrac > 0 && trainFrac < 1) {
  const outDir = arg('out-dir', '');
  if (!outDir) { console.error('--train-frac requiere --out-dir (nunca escribe en src/data).'); process.exit(1); }
  const tsOf = (m: LadderMatch) => m.info?.gameEndTimestamp ?? m.info?.gameCreation ?? 0;
  const stamped: { f: string; t: number }[] = [];
  for (const f of files) { try { const m = JSON.parse(fs.readFileSync(f, 'utf8')) as LadderMatch; const t = tsOf(m); if (t && patchMatches(patches, m.info?.gameVersion)) stamped.push({ f, t }); /* el corte 70/30 se hace dentro del parche pedido */ } catch { unreadable++; } }
  stamped.sort((a, b) => a.t - b.t);
  // --cut-ms <epochMs>: corte temporal EXPLÍCITO (evaluación sellada): entrena solo con partidas con ts <= cut-ms (INCLUSIVO, igual que el protocolo).
  // Sin parches => TODOS los parches. Sin timestamp / id duplicado => excluidas y contadas. cut.json.cutMs = frontera EXCLUSIVA (cut+1) para el evaluador.
  const explicitCut = explicitCutArg;
  let cutIdx: number, cutMs: number, trainFiles: string[]; let cutCounts: unknown = null;
  if (explicitCut > 0) {
    const items = stamped.map((x) => { let id = ''; try { id = String((JSON.parse(fs.readFileSync(x.f, 'utf8')) as LadderMatch).metadata?.matchId ?? ''); } catch { /* */ } return { id, t: x.t }; });
    const r0 = splitByInclusiveCut(items, explicitCut);
    cutCounts = { ...r0.counts, unreadable, noTimestampFiles: files.length - stamped.length - unreadable };
    trainFiles = r0.trainIdx.map((i) => stamped[i].f); cutIdx = trainFiles.length; cutMs = r0.exclusiveBoundaryMs;
    console.log('Corte explícito (inclusivo ≤ ' + new Date(explicitCut).toISOString() + '):', JSON.stringify(cutCounts));
  } else {
    cutIdx = Math.floor(stamped.length * trainFrac); cutMs = stamped[cutIdx]?.t ?? 0; trainFiles = stamped.slice(0, cutIdx).map((x) => x.f);
  }
  function* loadTrain(): Generator<LadderMatch> { for (const f of trainFiles) { try { yield JSON.parse(fs.readFileSync(f, 'utf8')) as LadderMatch; } catch { /* ya contado */ } } }
  const now0 = Date.now();
  const mlT = loadMasterUnion(regions); const masterT = { puuids: mlT.puuids, min: Number(arg('min-master', String(DEFAULT_MIN_MASTER))) };
  const rt = processMatches(loadTrain, resolve, now0, patches, masterT, changes);
  const ot = buildOutputs(rt, { regions, now: now0, patches, master: masterT });
  console.log(`Entrenamiento (70% más antiguo): ${rt.total} leídas · ${rt.valid} válidas · motivos de descarte: ${JSON.stringify(rt.stats)}`);
  if (ot.errors.length) { console.error('NO se escribió nada:\n - ' + ot.errors.join('\n - ')); process.exit(2); }
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'ladderMeta.json'), JSON.stringify(ot.meta));
  fs.writeFileSync(path.join(outDir, 'ladderRelations.json'), JSON.stringify(ot.relations));
  fs.writeFileSync(path.join(outDir, 'cut.json'), JSON.stringify({ cutMs, trainMatches: rt.valid, trainFrac: explicitCut > 0 ? (stamped.length ? cutIdx / stamped.length : 0) : trainFrac, explicitCut: explicitCut > 0, lastTrainMs: explicitCut > 0 ? explicitCut : null, boundary: explicitCut > 0 ? 'train<=lastTrainMs; cutMs exclusivo=lastTrainMs+1' : 'train<cutMs', counts: cutCounts }));
  console.log(`Entrenamiento: ${rt.valid} partidas válidas anteriores a ${new Date(cutMs).toISOString()} → ${outDir}/ladderMeta.json (src/data intacto).`);
  console.log(`Backtest sin fuga:  $env:DM_LADDER_META_FILE="${path.join(outDir, 'ladderMeta.json')}"; npm run backtest:ladder -- --holdout-dir ${outDir}`);
  process.exit(0);
}
const now = Date.now();
const minMaster = Number(arg('min-master', String(DEFAULT_MIN_MASTER)));
const ml = loadMasterUnion(regions);
const master = { puuids: ml.puuids, min: minMaster };
console.log(`Verificación Diamante 4+: mínimo ${minMaster}/10 en liga Diamante 4+ · listas: ${ml.found.join(', ') || '(ninguna)'} (${ml.puuids.size} jugadores)${ml.missing.length ? ' · FALTAN: ' + ml.missing.join(', ') : ''}`);
if (minMaster > 0 && !ml.puuids.size) { console.error('No hay listas Diamante 4+ en .cache/master/. Corré primero: npm run master:ladder -- --region ' + regions.join(',') + '  (3 llamadas por región, sin bajar partidas).'); process.exit(3); }
const r = processMatches(load, resolve, now, patches, master, changes);
const out = buildOutputs(r, { regions, now, patches, master });
const champs = Object.keys(out.meta.champions).length;
const roleCells = Object.values(out.meta.champions).reduce((a, c) => a + Object.keys(c.roles).length, 0);
console.log(`\nPartidas: ${r.total} leídas · ${r.valid} válidas · ${unreadable} ilegibles`);
console.log('Motivos de descarte:', JSON.stringify(r.stats));
console.log('Distribución por parche (válidas):', JSON.stringify(out.meta.meta.patches));
console.log(`Campeones: ${champs} · combinaciones campeón+rol: ${roleCells} · cruces de línea: ${Object.keys(out.meta.lane).length} · pares: ${Object.keys(out.meta.pairs).length}`);
console.log(`Rango de fechas: ${out.meta.meta.dateRange.join(' → ')} · muestra de drafts: ${out.drafts.meta.count}`);
if (out.errors.length) { console.error('\nNO se escribió nada:\n - ' + out.errors.join('\n - ')); process.exit(2); }
if (flag('dry-run')) { console.log('\n(dry-run) Validación OK: no se escribió nada.'); process.exit(0); }
// Qué cambió respecto de la actualización anterior: partidas nuevas = archivos de la caché descargados después de la generación previa.
let prevMeta: any = null; try { prevMeta = JSON.parse(fs.readFileSync('src/data/ladderMeta.json', 'utf8')).meta ?? null; } catch { /* primera vez */ }
const prevAt = prevMeta?.generatedAt ? Date.parse(prevMeta.generatedAt) : NaN;
let added: number | null = null;
if (Number.isFinite(prevAt)) {
  function* loadSince(): Generator<LadderMatch> { for (const f of files) { try { if (fs.statSync(f).mtimeMs > prevAt) yield JSON.parse(fs.readFileSync(f, 'utf8')) as LadderMatch; } catch { /* ilegible */ } } }
  added = processMatches(loadSince(), resolve, now, patches, master).valid;
}
const prevGames = typeof prevMeta?.games === 'number' ? prevMeta.games : null;
(out.meta as any).meta = {
  ...out.meta.meta, generatedAt: new Date(now).toISOString(),
  update: { added, previousGames: prevGames, previousPatch: prevMeta?.patches ? Object.entries(prevMeta.patches as Record<string, number>).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null : null, previousAt: prevMeta?.generatedAt ?? prevMeta?.refDate ?? null },
};
console.log(`Actualización: ${added === null ? 'primera con registro' : `+${added} partidas nuevas`}${prevGames !== null ? ` (antes ${prevGames}, ahora ${out.meta.meta.games})` : ''}`);
if (flag('prune')) {
  // Borra de la caché las partidas más viejas que el máximo (no entran al ladder); así la caché no crece sin límite.
  let pruned = 0; const cutoff = now - LADDER_MAX_AGE_DAYS * 86_400_000;
  for (const f of files) { try { const m = JSON.parse(fs.readFileSync(f, 'utf8')) as LadderMatch; const t = m.info?.gameEndTimestamp ?? m.info?.gameCreation ?? 0; if (t && t < cutoff) { fs.unlinkSync(f); pruned++; } } catch { /* ilegible */ } }
  console.log(`Caché podada: ${pruned} partidas de más de ${LADDER_MAX_AGE_DAYS} días eliminadas.`);
}
const writeAtomic = (f: string, data: unknown) => { const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, f); };
writeAtomic('src/data/ladderMeta.json', out.meta);
writeAtomic('src/data/ladderDrafts.json', out.drafts);
writeAtomic('src/data/ladderBuilds.json', out.builds);
writeAtomic('src/data/ladderRelations.json', out.relations);
writeAtomic('src/data/ladderItemContext.json', out.itemContext);
console.log('\nEscritos: src/data/ladderMeta.json y src/data/ladderDrafts.json (caché intacta, sin llamadas a Riot).');
