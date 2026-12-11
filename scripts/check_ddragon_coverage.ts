/**
 * Cobertura y consistencia: Data Dragon 16.24.1 ↔ roster ↔ perfiles mecánicos ↔ modelos de habilidad.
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
if (DATA_DRAGON_VERSION !== '16.24.1') problems.push(`versión inesperada ${DATA_DRAGON_VERSION}`);
const rosterIds = OFFICIAL_173_CHAMPIONS.map(c => norm(c.id));
for (const r of rosterIds) if (!ddNorm.has(r)) problems.push(`roster sin DD: ${r}`);
for (const d of ddNorm.keys()) if (!rosterIds.includes(d)) problems.push(`DD fuera del roster: ${d}`);
for (const p of Object.keys(ALL_173_ABILITY_PROFILES)) if (!ddNorm.has(norm(p))) problems.push(`perfil sin DD: ${p}`);
for (const d of ddNorm.keys()) if (!ALL_173_ABILITY_PROFILES[d] && !Object.keys(ALL_173_ABILITY_PROFILES).some(k => norm(k) === d)) problems.push(`DD sin perfil: ${d}`);

let abilities = 0, withOfficial = 0, delivery = 0, dispAbilities = 0, dispWithDir = 0, selfCast = 0, zones = 0, guards = 0, untargetables = 0, invulnerables = 0, passivesWithOfficial = 0;
for (const id of ddNorm.keys()) {
  const models = getAbilityModels(id);
  const pModel = models.find(x => x.key === 'P');
  if (pModel?.official) passivesWithOfficial++;
  for (const slot of ['Q', 'W', 'E', 'R']) {
    abilities++;
    const m = models.find(x => x.key === slot);
    if (m?.official) withOfficial++; else problems.push(`sin habilidad oficial enlazada: ${id} ${slot}`);
    if (!m) continue;
    if (m.deliveryKinds?.length || m.delivery) delivery++;
    if (m.selfCast) selfCast++;
    if (m.zone) zones++;
    if (m.ccGuard) guards++;
    if (m.untargetable) untargetables++;
    if (m.invulnerable) invulnerables++;
    if (m.displacement) { dispAbilities++; if (m.displacement.direction !== 'UNKNOWN') dispWithDir++; }
  }
}
const audit = JSON.parse(fs.readFileSync('src/data/ddragonDiscrepancies.json', 'utf8'));
for (const i of audit.items) if (!i.class || !i.evidence || !i.resolution) problems.push(`discrepancia sin clasificar: ${i.champion} ${i.slot} ${i.state}`);
console.log(`Versión de origen: ${dd.version} · campeones DD ${ddIds.length} · habilidades Q/W/E/R ${abilities} · enlazadas a fuente oficial ${withOfficial} · pasivas enlazadas ${passivesWithOfficial}`);
console.log(`Cobertura mecánica: forma de aplicación ${delivery}/${abilities} · lanzamiento propio ${selfCast} · zonas ${zones} · guardias de CC ${guards} · untargetable ${untargetables} · invulnerable ${invulnerables} · desplazamientos ${dispAbilities} (con dirección ${dispWithDir})`);
console.log(`Discrepancias perfil↔Data Dragon clasificadas: ${audit.total}`, audit.byClass);
if (problems.length) { console.error('PROBLEMAS:\n' + problems.slice(0, 30).join('\n')); process.exit(1); }
console.log('Cobertura OK');
