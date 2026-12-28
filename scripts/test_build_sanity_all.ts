/**
 * T2 — Test de invariantes de builds (B1–B5) sobre los 173 campeones × roles viables
 * y 10 escenarios enemigos reales. Reporta fallos reales con causa antes de arreglar nada.
 */
import fs from 'node:fs';
import path from 'node:path';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { parseItemJson, type ItemInfo } from '../src/builds/itemCatalog';
import { buildAdvice, classifyItem, enemyTraits, itemExclusiveGroup } from '../src/builds/buildAdvisor';
import { getLadderBuild, describeLadderBuild } from '../src/builds/ladderBuilds';
import { recommendBuilds } from '../src/builds/draftBuildReasoner';
import { getChampionCapabilities } from '../src/utils/championCapabilities';
import type { Role } from '../src/types';

const itemRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/item.fallback.json'), 'utf8'));
const CATALOG = parseItemJson(String(itemRaw.version ?? '16.24.1'), itemRaw);
const BY_ID = new Map<string, ItemInfo>(CATALOG.items.map((i) => [i.id, i]));

const SCENARIOS: { id: string; enemies: string[]; expectNo?: string[]; expectYes?: string[] }[] = [
  { id: 'full-AD', enemies: ['Darius', 'Khazix', 'Zed', 'Caitlyn', 'Pyke'], expectYes: ['ARMOR'], expectNo: ['MAGIC_RESIST'] },
  { id: 'full-AP', enemies: ['Mordekaiser', 'Lillia', 'Syndra', 'Ziggs', 'Karma'], expectYes: ['MAGIC_RESIST'], expectNo: ['ARMOR'] },
  { id: 'mixto', enemies: ['Aatrox', 'Viego', 'Ahri', 'Kaisa', 'Nautilus'], expectNo: ['ARMOR', 'MAGIC_RESIST'] },
  { id: 'mucha-curacion', enemies: ['Aatrox', 'Warwick', 'Vladimir', 'Draven', 'Soraka'], expectYes: ['ANTI_HEAL'] },
  { id: 'mucho-escudo', enemies: ['Shen', 'Ivern', 'Karma', 'Jinx', 'Lulu'], expectYes: ['ANTI_SHIELD'] },
  { id: 'mucho-CC', enemies: ['Ornn', 'Sejuani', 'Lissandra', 'Ashe', 'Leona'], expectYes: ['ANTI_CC'] },
  { id: 'tanques-apilados', enemies: ['Ornn', 'Maokai', 'Galio', 'Jinx', 'Nautilus'] },
  { id: 'squishies', enemies: ['Jayce', 'Khazix', 'Ahri', 'Jinx', 'Sona'], expectNo: ['ARMOR_PEN', 'MAGIC_PEN'] },
  { id: 'un-fed-carry', enemies: ['Jinx'] },
  { id: 'equipo-vacio', enemies: [], expectNo: ['ANTI_HEAL', 'ANTI_SHIELD', 'ARMOR', 'MAGIC_RESIST', 'ARMOR_PEN', 'MAGIC_PEN', 'ANTI_CC'] },
];

interface Failure { code: string; champRole: string; scenario: string; detail: string }
const failures: Failure[] = [];
const counts: Record<string, number> = {};
const record = (code: string, champRole: string, scenario: string, detail: string) => {
  counts[code] = (counts[code] ?? 0) + 1;
  failures.push({ code, champRole, scenario, detail });
};

let pairsChecked = 0;
let ladderBuildsChecked = 0;
let adviceChecked = 0;
const DAMAGE_MISMATCH_SAMPLES: string[] = [];

for (const champ of OFFICIAL_173_CHAMPIONS) {
  const cap = getChampionCapabilities(champ.id);
  const style = cap.damageProfile.primaryStyle;
  const own: 'PHYSICAL' | 'MAGIC' | 'MIXED' = style === 'PHYSICAL' ? 'PHYSICAL' : style === 'MAGIC' ? 'MAGIC' : 'MIXED';

  for (const role of ALL_ROLES) {
    const assess = getRoleViabilityAssessment(champ.id, role, champ.tags);
    if (assess.tier === 'NON_VIABLE') continue;
    pairsChecked++;
    const cr = `${champ.id}@${role}`;
    const b = getLadderBuild(champ.id, role);

    if (b) {
      ladderBuildsChecked++;
      const desc = describeLadderBuild(b, CATALOG, null, null);
      // B1 en describeLadderBuild
      const allDesc = [...(desc.boots ? [desc.boots] : []), ...desc.coreItems];
      if (allDesc.length > 6) record('B3_DESC_OVER6', cr, 'ladder', `${allDesc.length} ítems`);
      for (const it of allDesc) {
        const info = BY_ID.get(String(it.id));
        if (!info) record('B1_MISSING_ITEM', cr, 'ladder', `#${it.id}`);
        else if (!info.purchasable || !info.onSummonersRift) record('B1_UNPURCHASABLE', cr, 'ladder', `${info.name}(#${it.id}) purch=${info.purchasable} sr=${info.onSummonersRift}`);
      }
      if (new Set(allDesc.map((x) => x.id)).size !== allDesc.length) record('B3_DESC_DUP', cr, 'ladder', allDesc.map((x) => x.name).join(','));
    }

    for (const sc of SCENARIOS) {
      adviceChecked++;
      const adv = buildAdvice(champ.id, role, sc.enemies, CATALOG);

      // B1 & B2 & B3 en buildAdvice
      const seenAdv = new Set<string>();
      for (const p of adv.picks) {
        const info = BY_ID.get(p.id);
        if (!info) { record('B1_ADV_MISSING', cr, sc.id, p.id); continue; }
        if (!info.purchasable || !info.onSummonersRift) record('B1_ADV_UNPURCH', cr, sc.id, info.name);
        if (seenAdv.has(p.id)) record('B3_ADV_DUP', cr, sc.id, info.name);
        seenAdv.add(p.id);
        const cls = classifyItem(info);
        if (p.evidence.provenance === 'THEORETICAL') {
          if (adv.ownDamage === 'PHYSICAL' && cls.offense === 'MAGIC') record('B2_ADV_PHYS_AP', cr, sc.id, info.name);
          if (adv.ownDamage === 'MAGIC' && cls.offense === 'PHYSICAL') record('B2_ADV_MAG_AD', cr, sc.id, info.name);
        }
      }
      for (const [need, arr] of Object.entries(adv.alternatives)) {
        for (const p of arr ?? []) {
          const info = BY_ID.get(p.id);
          if (!info) { record('B1_ALT_MISSING', cr, sc.id, `${need}:${p.id}`); continue; }
          const cls = classifyItem(info);
          if (p.evidence.provenance === 'THEORETICAL') {
            if (adv.ownDamage === 'PHYSICAL' && cls.offense === 'MAGIC') record('B2_ALT_PHYS_AP', cr, sc.id, `${need}:${info.name}`);
            if (adv.ownDamage === 'MAGIC' && cls.offense === 'PHYSICAL') record('B2_ALT_MAG_AD', cr, sc.id, `${need}:${info.name}`);
          }
        }
      }

      // B4: provenance + expectativas proporcionales
      for (const n of adv.needs) {
        if ((n.provenance !== 'DATA' && n.provenance !== 'READING') || !n.reason?.trim()) {
          record('B4_BAD_PROV', cr, sc.id, `${n.need}: prov=${n.provenance}`);
        }
      }
      for (const forbidden of sc.expectNo ?? []) {
        if (adv.needs.some((n) => n.need === forbidden)) {
          record('B4_UNEXPECTED_NEED', cr, sc.id, `${forbidden} en ${sc.id}`);
        }
      }
      for (const expected of sc.expectYes ?? []) {
        if (expected === 'ARMOR_PEN' && own === 'MAGIC') continue;
        if (expected === 'MAGIC_PEN' && own === 'PHYSICAL') continue;
        if (!adv.needs.some((n) => n.need === expected)) {
          record('B4_MISSING_NEED', cr, sc.id, `${expected} falta en ${sc.id}`);
        }
      }

      // B1, B2, B3 en recommendBuilds (si hay datos ladder)
      if (b) {
        const opts = recommendBuilds(b, CATALOG, champ.id, sc.enemies, { adjustments: [] });
        for (const opt of opts) {
          const all = [...(opt.boots ? [opt.boots] : []), ...opt.items];
          if (all.length > 6) record('B3_REC_OVER6', cr, `${sc.id}:${opt.key}`, `${all.length} ítems`);
          const ids = all.map((x) => x.id);
          if (new Set(ids).size !== ids.length) record('B3_REC_DUP', cr, `${sc.id}:${opt.key}`, all.map((x) => x.name).join(','));
          const bootCount = all.filter((x) => BY_ID.get(String(x.id))?.tags.includes('Boots')).length;
          if (bootCount > 1) record('B3_REC_MULTI_BOOTS', cr, `${sc.id}:${opt.key}`, `${bootCount} botas`);

          const groups = new Map<string, string[]>();
          for (const it of all) {
            const info = BY_ID.get(String(it.id));
            if (!info) { record('B1_REC_MISSING', cr, `${sc.id}:${opt.key}`, `#${it.id}`); continue; }
            if (!info.purchasable || !info.onSummonersRift) record('B1_REC_UNPURCH', cr, `${sc.id}:${opt.key}`, info.name);
            const g = itemExclusiveGroup(info);
            if (g) {
              const list = groups.get(g) ?? [];
              list.push(info.name);
              groups.set(g, list);
            }
          }
          for (const [g, names] of groups.entries()) {
            if (names.length > 1) {
              record(`B3_REC_EXCLUSIVE_${g}`, cr, `${sc.id}:${opt.key}`, names.join(' + '));
            }
          }
          // Chequear B2 solo contra la opción adapted (si añade ítem por `need` fuera del ladder)
          if (opt.key === 'adapted') {
            const ladderSet = new Set(b.items.map(([id]) => id));
            for (const it of opt.items) {
              const info = BY_ID.get(String(it.id));
              if (!info) continue;
              const cls = classifyItem(info);
              const fromNeedOnly = !ladderSet.has(it.id);
              if (fromNeedOnly && opt.ownDamage === 'AD' && cls.offense === 'MAGIC') record('B2_REC_AD_AP', cr, `${sc.id}:adapted`, info.name);
              if (fromNeedOnly && opt.ownDamage === 'AP' && cls.offense === 'PHYSICAL') record('B2_REC_AP_AD', cr, `${sc.id}:adapted`, info.name);
            }
          }
        }
        // Registrar casos donde perfil de daño de capabilities y ladder difieren (informativo)
        if (sc.id === 'mixto' && opts[0]) {
          const ld = opts[0].ownDamage;
          if ((own === 'PHYSICAL' && ld === 'AP') || (own === 'MAGIC' && ld === 'AD')) {
            DAMAGE_MISMATCH_SAMPLES.push(`${cr} (cap=${own}, ladder=${ld}, n=${Math.round(b.n)})`);
          }
        }
      }
    }
  }
}

// Resumen
console.log(`test_build_sanity_all: ${pairsChecked} pares viables | ${ladderBuildsChecked} con ladderBuild | ${adviceChecked} evaluaciones buildAdvice`);
console.log(`Catálogo: ${CATALOG.version} (${CATALOG.items.length} ítems) | Escenarios: ${SCENARIOS.length}`);
const totalFails = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`Total violaciones detectadas: ${totalFails}`);
for (const [k, v] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
  const sample = failures.filter((f) => f.code === k).slice(0, 4).map((f) => `${f.champRole} [${f.scenario}]: ${f.detail}`).join(' | ');
  console.log(`  - ${k}: ${v}  (ej: ${sample})`);
}
if (DAMAGE_MISMATCH_SAMPLES.length > 0) {
  console.log(`  [INFO] Perfil cap vs ladder difiere (${DAMAGE_MISMATCH_SAMPLES.length}): ${DAMAGE_MISMATCH_SAMPLES.slice(0, 12).join(', ')}`);
}
// Verificar rasgos de escenario tanques-apilados para transparencia
const tankTr = enemyTraits(SCENARIOS.find((s) => s.id === 'tanques-apilados')!.enemies);
console.log(`  [INFO] Escenario tanques-apilados: ${tankTr.tanks.length} tanques detectados (${tankTr.tanks.join(', ')})`);

if (totalFails > 0) process.exitCode = 1;
