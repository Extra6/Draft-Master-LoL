/**
 * Inventario reproducible de lo que contienen realmente los datos versionados (solo lectura).
 * Distingue filas, partidas reales, partidas ponderadas y lo que NO se puede reconstruir.  npx tsx scripts/data_inventory.ts
 */
import fs from 'node:fs';
const j = (f: string) => JSON.parse(fs.readFileSync(`src/data/${f}.json`, 'utf8'));
const meta = j('ladderMeta'); const m = meta.meta;
const champs = Object.keys(meta.champions);
let roleRows = 0; let roleGames = 0; for (const c of Object.values<any>(meta.champions)) for (const r of Object.keys(c.roles ?? {})) { roleRows++; roleGames += c.roles[r]; }
const drafts = j('ladderDrafts'); const bt = j('btArtifact'); const builds = j('ladderBuilds'); const rel = j('ladderRelations');
const out = {
  ladderMeta: { partidasReales: m.games, partidasPonderadasRecencia: Math.round(m.weightedGames), parches: m.patches, ventana: m.dateRange, campeones: champs.length, filasCampeonRol: roleRows, sumaPonderadaPorRol: Math.round(roleGames), pares: { lane: Object.keys(meta.lane).length, sinergia: Object.keys(meta.pairs).length }, nota: 'agregados por campeón+rol; sin Σw², sin conteos por parche por campeón, sin orden de picks ni bans, sin partida individual' },
  ladderDrafts: { drafts: drafts.drafts.length, campos: Object.keys(drafts.drafts[0]), nota: 'muestra de 400 drafts reales (equipos+ganador+timestamp); sin orden de picks ni bans; ya incluidos en los agregados de ladderMeta (no sirven como test independiente)' },
  btArtifact: { partidasDeEntrenamiento: bt.meta.trainMatches, coeficientesCampeonRol: Object.keys(bt.beta).length, sinergiasAliadas: Object.keys(bt.ally).length, cruces: Object.keys(bt.cross).length, nota: 'solo coeficientes: el modelo se entrenó por partida, pero las partidas no se pueden reconstruir' },
  ladderBuilds: { pares: Object.keys(builds.builds).length },
  ladderRelationsKeys: Object.keys(rel).slice(0, 6),
  noDisponibleEnElSandbox: ['cachés de partidas (.cache/matches)', 'shards de evaluación (artefactos de Actions)', 'PUUID/jugadores'],
};
console.log(JSON.stringify(out, null, 1));
