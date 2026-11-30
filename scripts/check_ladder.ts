import fs from 'node:fs';
const p = 'src/data/ladderMeta.json';
const d = JSON.parse(fs.readFileSync(p, 'utf8'));
console.log(`archivo: ${(fs.statSync(p).size / 1024).toFixed(0)} KB, modificado ${fs.statSync(p).mtime.toLocaleString()}`);
console.log(`partidas: ${d.meta.games} · regiones: ${d.meta.region ?? '-'} · campeones: ${Object.keys(d.champions).length} · rango: ${d.meta.dateRange?.join(' → ') ?? '-'}`);
if (!d.meta.games) console.log('⚠ Es el archivo vacío de ejemplo: el script no llegó a escribir el final.');
