/**
 * T3 — Test de invariantes de runas (R-a, R-b, R-c) sobre los 173 campeones × roles viables
 * y 6 situaciones reales (aliado tanque/poke/engage, enemigo burst/sostenido/CC).
 * También audita runeTraits() sobre TODO el catálogo runesReforged.json del repo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { parseRunes } from '../src/builds/itemCatalog';
import { getLadderBuild } from '../src/builds/ladderBuilds';
import { recommendRunes, runeTraits, situationNeeds, teamProfile, TRAITS } from '../src/builds/draftBuildReasoner';
import { validateRunePage, buildRunePagePayload } from '../src/companion/buildImport';

const SHARD_IDS = new Set([5001, 5002, 5003, 5005, 5007, 5008, 5010, 5011, 5013]);
const runesRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/en_US/runesReforged.json'), 'utf8'));
const RUNES = parseRunes('16.24.1', runesRaw);

const SITUATIONS: { id: string; allies: string[]; enemies: string[] }[] = [
  { id: 'aliado-tanque', allies: ['Ornn', 'Sejuani', 'Orianna', 'Jinx', 'Braum'], enemies: ['Aatrox', 'Viego', 'Ahri', 'Kaisa', 'Nautilus'] },
  { id: 'aliado-poke', allies: ['Jayce', 'Nidalee', 'Xerath', 'Ezreal', 'Karma'], enemies: ['Sion', 'Maokai', 'Galio', 'Sivir', 'Leona'] },
  { id: 'aliado-engage', allies: ['Malphite', 'JarvanIV', 'Diana', 'Samira', 'Rell'], enemies: ['Gnar', 'Graves', 'Viktor', 'Jinx', 'Lulu'] },
  { id: 'enemigo-burst', allies: ['Shen', 'LeeSin', 'Azir', 'Ashe', 'Lulu'], enemies: ['Riven', 'Khazix', 'Zed', 'Tristana', 'Pyke'] },
  { id: 'enemigo-sostenido', allies: ['KSante', 'Vi', 'Syndra', 'Jinx', 'Nami'], enemies: ['Ornn', 'Zac', 'Cassio', 'Vayne', 'Braum'].map((x) => (x === 'Cassio' ? 'Cassiopeia' : x)) },
  { id: 'enemigo-cc', allies: ['Aatrox', 'Viego', 'Ahri', 'Kaisa', 'Janna'], enemies: ['Ornn', 'Sejuani', 'Lissandra', 'Ashe', 'Leona'] },
];

// 1. Auditoría de runeTraits sobre TODO el catálogo
const unclassifiedRunes: string[] = [];
const zeroDescRunes: string[] = [];
for (const info of RUNES.runes.values()) {
  const treeName = RUNES.trees.get(info.tree) ?? '';
  const tr = runeTraits(info, treeName);
  const sum = TRAITS.reduce((a, k) => a + tr[k], 0);
  const prior = treeName.toLowerCase().includes('domination') ? { burst: 0.6 }
    : treeName.toLowerCase().includes('precision') ? { sustained: 0.6 }
    : treeName.toLowerCase().includes('sorcery') ? { poke: 0.4, mobility: 0.3 }
    : treeName.toLowerCase().includes('resolve') ? { durability: 0.6 }
    : treeName.toLowerCase().includes('inspiration') ? { utility: 0.5 }
    : {};
  const priorSum = Object.values(prior).reduce((a, b) => a + (b ?? 0), 0);
  if (!info.desc.trim()) zeroDescRunes.push(`${info.id}:${info.name}`);
  if (Math.abs(sum - priorSum) < 1e-9) {
    unclassifiedRunes.push(`${treeName}/${info.name} (${info.id})`);
  }
}

// 2. Invariantes R-a, R-b, R-c sobre los 173 × roles viables × 6 situaciones
const counts: Record<string, number> = {};
const samples: Record<string, string[]> = {};
const fail = (code: string, where: string, detail: string) => {
  counts[code] = (counts[code] ?? 0) + 1;
  (samples[code] ??= []);
  if (samples[code].length < 4) samples[code].push(`${where}: ${detail}`);
};

let checkedPairs = 0;
let checkedOptions = 0;
let withEmptyRunes = 0;
let missingPageOptions = 0;

for (const champ of OFFICIAL_173_CHAMPIONS) {
  for (const role of ALL_ROLES) {
    if (getRoleViabilityAssessment(champ.id, role, champ.tags).tier === 'NON_VIABLE') continue;
    const b = getLadderBuild(champ.id, role);
    if (!b) continue;
    checkedPairs++;

    for (const sit of SITUATIONS) {
      const needs = situationNeeds(champ.id, teamProfile(sit.allies), teamProfile(sit.enemies));
      const opts = recommendRunes(b, RUNES, needs, 4);
      if (opts.length === 0) {
        if (sit.id === SITUATIONS[0].id) withEmptyRunes++;
        continue;
      }

      for (const o of opts) {
        checkedOptions++;
        const where = `${champ.id}@${role}[${sit.id}] ${o.keystone}`;

        // R-a: existencia y estructura legal
        const ks = RUNES.runes.get(o.keystoneId);
        if (!ks) fail('RA_UNKNOWN_KEYSTONE', where, `id=${o.keystoneId}`);
        else if (ks.slot !== 0) fail('RA_NOT_SLOT0', where, `slot=${ks.slot}`);

        if (o.pageIds) {
          const { primary, secondary, main, sub } = o.pageIds;
          if (!RUNES.trees.has(primary) || !RUNES.trees.has(secondary)) fail('RA_UNKNOWN_TREE', where, `${primary}/${secondary}`);
          if (primary === secondary) fail('RA_SAME_TREE', where, `${primary}`);
          if (main.length !== 4) fail('RA_MAIN_LEN', where, `len=${main.length}`);
          if (sub.length !== 2) fail('RA_SUB_LEN', where, `len=${sub.length}`);

          const mainSlots = new Set<number>();
          for (const id of main) {
            const r = RUNES.runes.get(id);
            if (!r) fail('RA_MAIN_MISSING', where, `id=${id}`);
            else {
              if (r.tree !== primary) fail('RA_MAIN_WRONG_TREE', where, `${r.name} in ${r.tree}!=${primary}`);
              if (mainSlots.has(r.slot)) fail('RA_MAIN_DUP_SLOT', where, `${r.name} slot=${r.slot}`);
              mainSlots.add(r.slot);
            }
          }
          const subSlots = new Set<number>();
          for (const id of sub) {
            const r = RUNES.runes.get(id);
            if (!r) fail('RA_SUB_MISSING', where, `id=${id}`);
            else {
              if (r.tree !== secondary) fail('RA_SUB_WRONG_TREE', where, `${r.name} in ${r.tree}!=${secondary}`);
              if (r.slot === 0) fail('RA_SUB_KEYSTONE', where, `${r.name}`);
              if (subSlots.has(r.slot)) fail('RA_SUB_DUP_SLOT', where, `${r.name} slot=${r.slot}`);
              subSlots.add(r.slot);
            }
          }
          const built = buildRunePagePayload(o.pageIds, o.shards, champ.id);
          const vErr = validateRunePage(built.payload);
          if (vErr) fail('RA_IMPORT_INVALID', where, vErr);
        } else {
          missingPageOptions++;
          if (o.main.length > 0 || o.sub.length > 0) {
            fail('RA_INVENTED_RUNES_WITHOUT_PAGE', where, `main=${o.main.length} sub=${o.sub.length}`);
          }
        }

        if (o.shards && (o.shards.length !== 3 || !o.shards.every((s) => SHARD_IDS.has(s)))) {
          fail('RA_BAD_SHARDS', where, JSON.stringify(o.shards));
        }

        // R-c: WhyCode, métricas válidas y aviso de muestra baja
        if (!Array.isArray(o.why) || o.why.length === 0) fail('RC_NO_WHY', where, 'why vacío');
        if (!o.why.some((w) => w.code === 'evidence' && Number(w.params?.n) > 0)) fail('RC_NO_EVIDENCE', where, 'sin evidence');
        if (o.games < 40 && !o.why.some((w) => w.code === 'lowSample')) fail('RC_MISSING_LOWSAMPLE', where, `games=${o.games}`);
        if (!Number.isFinite(o.winRate) || !Number.isFinite(o.pickRate) || !Number.isFinite(o.score)) fail('RC_NAN', where, 'NaN');
        if (o.keystone.startsWith('#') || o.main.some((m) => m.startsWith('#')) || o.sub.some((s) => s.startsWith('#'))) {
          fail('RA_UNRESOLVED_NAME', where, 'nombre #id');
        }
      }
    }
  }
}

console.log(`test_rune_sanity_all: ${checkedPairs} pares con ladderBuild | ${checkedOptions} opciones validadas | ${withEmptyRunes} pares sin opción de runas (ninguna keystone ≥25 partidas) | ${missingPageOptions} opciones sin página completa en ladder (degradadas honestamente, sin inventar runas)`);
console.log(`Catálogo runas: ${RUNES.runes.size} runas en ${RUNES.trees.size} árboles | sin desc: ${zeroDescRunes.length} | solo prior (sin regex): ${unclassifiedRunes.length}`);
if (unclassifiedRunes.length > 0) {
  console.log(`  [INFO] Runas que solo recibieron prior de árbol (${unclassifiedRunes.length}): ${unclassifiedRunes.join(', ')}`);
}
const totalFails = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`Total violaciones detectadas: ${totalFails}`);
for (const [k, v] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
  console.log(`  - ${k}: ${v}  (ej: ${(samples[k] ?? []).join(' | ')})`);
}
if (totalFails > 0) process.exitCode = 1;
