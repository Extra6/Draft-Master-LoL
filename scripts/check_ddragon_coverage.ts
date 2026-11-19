/**
 * Cobertura y consistencia: Data Dragon 16.23.1 ↔ roster ↔ perfiles mecánicos ↔ modelos de habilidad.
 * Sale con código 1 si hay campeones faltantes, duplicados, claves inconsistentes o versiones mezcladas.
 */
import fs from 'node:fs';
import { ALL_173_ABILITY_PROFILES } from '../src/utils/abilityProfilesData';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { getAbilityModels, DATA_DRAGON_VERSION } from '../src/engines/interactions/abilityModels';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const dd = JSON.parse(fs.readFileSync('src/data/ddragonAbilityFacts.json', 'utf8'));
const problems: string[] = [];
const ddIds = Object.keys(dd.champions);
const ddNorm = new Map(ddIds.map(i => [norm(i), i]));
const keys = ddIds.map(i => dd.champions[i].key);

if (new Set(ddIds).size !== ddIds.length) problems.push('ids DD duplicados');
if (new Set(keys).size !== keys.length) problems.push('keys numéricas duplicadas');
if (DATA_DRAGON_VERSION !== '16.23.1') problems.push(`versión inesperada ${DATA_DRAGON_VERSION}`);
const rosterIds = OFFICIAL_173_CHAMPIONS.map(c => norm(c.id));
for (const r of rosterIds) if (!ddNorm.has(r)) problems.push(`roster sin DD: ${r}`);
for (const d of ddNorm.keys()) if (!rosterIds.includes(d)) problems.push(`DD fuera del roster: ${d}`);
for (const p of Object.keys(ALL_173_ABILITY_PROFILES)) if (!ddNorm.has(norm(p))) problems.push(`perfil sin DD: ${p}`);
for (const d of ddNorm.keys()) if (!ALL_173_ABILITY_PROFILES[d] && !Object.keys(ALL_173_ABILITY_PROFILES).some(k => norm(k) === d)) problems.push(`DD sin perfil: ${d}`);

let abilities = 0, withOfficial = 0, statusBoth = 0, statusProfileOnly = 0, statusDdOnly = 0;
const discrepancies: string[] = [];
for (const id of ddNorm.keys()) {
  const models = getAbilityModels(id);
  for (const slot of ['Q', 'W', 'E', 'R']) {
    abilities++;
    const m = models.find(x => x.key === slot);
    if (m?.official) withOfficial++; else problems.push(`sin habilidad oficial enlazada: ${id} ${slot}`);
    if (!m) continue;
    const prof = new Set(m.facts.filter(f => f.source === 'PERFIL_MECANICO').map(f => f.value));
    const ddS = new Set(m.facts.filter(f => f.source === 'DATA_DRAGON' && f.prop === 'STATUS' && !f.condition).map(f => f.value));
    for (const v of prof) (ddS.has(v) ? statusBoth++ : (statusProfileOnly++, discrepancies.push(`${id} ${slot}: perfil dice ${v}, DD no lo marca`)));
    for (const v of ddS) if (!prof.has(v)) statusDdOnly++;
  }
}
console.log(`Versión de origen: ${dd.version} · campeones DD ${ddIds.length} · habilidades Q/W/E/R ${abilities} · enlazadas a fuente oficial ${withOfficial}`);
console.log(`Estados: confirmados por ambas fuentes ${statusBoth} · solo perfil ${statusProfileOnly} · solo DD ${statusDdOnly}`);
fs.writeFileSync('src/data/ddragonDiscrepancies.json', JSON.stringify({ version: dd.version, note: 'Estados del perfil mecánico que Data Dragon (tags <status>) no marca. No implica que sean falsos: requieren validación adicional.', items: discrepancies }, null, 1));
console.log(`Discrepancias registradas: ${discrepancies.length} → src/data/ddragonDiscrepancies.json`);
if (problems.length) { console.error('PROBLEMAS:\n' + problems.slice(0, 30).join('\n')); process.exit(1); }
console.log('Cobertura OK');
