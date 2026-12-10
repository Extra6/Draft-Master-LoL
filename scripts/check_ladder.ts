import fs from 'node:fs';
const p = 'src/data/ladderMeta.json';
const d = JSON.parse(fs.readFileSync(p, 'utf8'));
console.log(`archivo: ${(fs.statSync(p).size / 1024).toFixed(0)} KB, modificado ${fs.statSync(p).mtime.toLocaleString()}`);
console.log(`partidas: ${d.meta.games} · regiones: ${d.meta.region ?? '-'} · campeones: ${Object.keys(d.champions).length} · rango: ${d.meta.dateRange?.join(' → ') ?? '-'}`);
if (!d.meta.games) console.log('⚠ Es el archivo vacío de ejemplo: el script no llegó a escribir el final.');
console.log(d.meta.masterPlus?.verified
  ? `rango: verificado (≥${d.meta.masterPlus.minPlayers}/10 jugadores en ligas Diamante 4+, lista de ${d.meta.masterPlus.listPlayers} jugadores)`
  : '⚠ rango SIN verificar: puede incluir partidas con jugadores de menor rango. Corré: npm run master:ladder -- --region <REGIONES>  y luego  npm run reprocess:ladder -- --patch latest');
