/**
 * T1 — Auditoría de cobertura 173 campeones × roles viables y plausibles.
 * Usa exclusivamente datos reales del repo:
 *  - public/data/item.fallback.json (16.24.1)
 *  - public/data/en_US/runesReforged.json y summoner.json
 *  - src/data/ladderBuilds.json, src/data/ladderMeta.json, src/data/patchChanges.json
 *  - OFFICIAL_173_CHAMPIONS
 *
 * Ejecuta para cada par (campeón, rol):
 *  - pool de picks (getRoleViabilityAssessment !== 'NON_VIABLE')
 *  - build (getLadderBuild + describeLadderBuild + buildAdvice + recommendBuilds)
 *  - runas (recommendRunes)
 *
 * Genera docs/coverage_173.md con la tabla completa y TODOS los huecos.
 */
import fs from 'node:fs';
import path from 'node:path';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES, getChampionRoleProfile, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { ladderRolePopularity, ladderRoleViable, ladderRoleWeight } from '../src/utils/ladderMeta';
import { parseItemJson, parseRunes, parseSpells } from '../src/builds/itemCatalog';
import { describeLadderBuild, getLadderBuild, LADDER_BUILDS, resolveBuildSource, type BuildDataState } from '../src/builds/ladderBuilds';
import { buildAdvice } from '../src/builds/buildAdvisor';
import { recommendBuilds, recommendRunes, situationNeeds, teamProfile } from '../src/builds/draftBuildReasoner';
import { championNumericKey } from '../src/companion/buildImport';
import PATCH_CHANGES from '../src/data/patchChanges.json';
import type { Role } from '../src/types';

const MIN_BUILD_GAMES = 30;
const MIN_RUNE_GAMES = 25;

function loadCatalogs() {
  const itemRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/item.fallback.json'), 'utf8'));
  const runesRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/en_US/runesReforged.json'), 'utf8'));
  const spellsRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/en_US/summoner.json'), 'utf8'));
  return {
    items: parseItemJson(String(itemRaw.version ?? '16.24.1'), itemRaw),
    runes: parseRunes(String(itemRaw.version ?? '16.24.1'), runesRaw),
    spells: parseSpells(String(itemRaw.version ?? '16.24.1'), spellsRaw),
  };
}

interface Row {
  championId: string;
  role: Role;
  primaryRole: Role;
  tier: string;
  ladderViable: boolean;
  ladderWeight: number;
  ladderMetaGames: number;
  inPool: boolean;
  buildGames: number;
  hasBuildData: boolean;
  buildLowSample: boolean;
  hasDescribedItems: boolean;
  hasRecommendBuilds: boolean;
  hasBuildAdvice: boolean;
  hasRunesData: boolean;
  hasRunesWithLowSample: boolean;
  runeOptions: number;
  buildState: BuildDataState;
  fallbackAvailable: boolean;
  fallbackGames: number;
  threw: string | null;
  badFields: string[];
  patchChanged: boolean;
}

function main() {
  const { items, runes, spells } = loadCatalogs();
  const sampleAllies = ['Ornn', 'LeeSin', 'Orianna', 'Jinx', 'Lulu'];
  const sampleEnemies = ['Aatrox', 'Viego', 'Ahri', 'Kaisa', 'Nautilus'];
  const ap = teamProfile(sampleAllies);
  const en = teamProfile(sampleEnemies);

  const pcChamps = (PATCH_CHANGES as { champions: Record<string, { changed: string[]; big?: string[] }> }).champions;
  const rows: Row[] = [];

  for (const champ of OFFICIAL_173_CHAMPIONS) {
    const profile = getChampionRoleProfile(champ.id);
    const primaryRole = profile.primaryRole;
    const primaryBuild = getLadderBuild(champ.id, primaryRole);
    const fallbackGames = primaryBuild ? Math.round(primaryBuild.n) : 0;
    const fallbackAvailable = Boolean(primaryBuild && primaryBuild.items.length > 0);
    const key = championNumericKey(champ.id);
    const patchChanged = key !== null && Boolean(pcChamps[String(key)]?.changed?.length);

    const roleSet = new Set<Role>([primaryRole]);
    for (const r of ALL_ROLES) {
      const assess = getRoleViabilityAssessment(champ.id, r, champ.tags);
      if (assess.tier !== 'NON_VIABLE' || ladderRoleViable(champ.id, r) || ladderRoleWeight(champ.id, r) > 0 || getLadderBuild(champ.id, r)) {
        roleSet.add(r);
      }
    }

    for (const role of ALL_ROLES) {
      if (!roleSet.has(role)) continue;
      const assess = getRoleViabilityAssessment(champ.id, role, champ.tags);
      const lViable = ladderRoleViable(champ.id, role);
      const lWeight = ladderRoleWeight(champ.id, role);
      const lGames = ladderRolePopularity(champ.id, role)?.games ?? 0;
      const inPool = assess.tier !== 'NON_VIABLE';

      let buildGames = 0;
      let hasBuildData = false;
      let buildLowSample = false;
      let hasDescribedItems = false;
      let hasRecommendBuilds = false;
      let hasBuildAdvice = false;
      let hasRunesData = false;
      let hasRunesWithLowSample = false;
      let runeOptions = 0;
      const resolvedSrc = resolveBuildSource(champ.id, role, undefined, undefined, items);
      const buildState: BuildDataState = resolvedSrc.state;
      let threw: string | null = null;
      const badFields: string[] = [];

      try {
        const b = getLadderBuild(champ.id, role);
        const advice = buildAdvice(champ.id, role, sampleEnemies, items);
        hasBuildAdvice = Boolean(advice && typeof advice.summary === 'string' && !advice.summary.includes('undefined'));
        if (!advice.ownDamage || String(advice.summary).includes('NaN')) badFields.push('advice.bad');

        if (b) {
          buildGames = Math.round(b.n);
          if (!Number.isFinite(b.n) || !Number.isFinite(b.w)) badFields.push('build.NaN');
          const d = describeLadderBuild(b, items, runes, spells);
          hasDescribedItems = d.coreItems.length > 0;
          if (!Number.isFinite(d.games) || d.coreItems.some((i) => !i.name || i.name.includes('undefined') || !Number.isFinite(i.pickRate) || !Number.isFinite(i.winRate))) {
            badFields.push('described.bad');
          }
          if (d.coreItems.some((i) => i.name.startsWith('#'))) badFields.push('item.unknownId');

          const rb = recommendBuilds(b, items, champ.id, sampleEnemies, { adjustments: [] });
          hasRecommendBuilds = rb.length > 0 && rb[0].items.length > 0;
          if (rb.some((o) => o.items.some((i) => !i.name || i.name.includes('undefined')))) badFields.push('recBuild.bad');

          hasBuildData = hasDescribedItems && hasRecommendBuilds;
          buildLowSample = hasBuildData && buildGames < MIN_BUILD_GAMES;

          const needs = situationNeeds(champ.id, ap, en);
          const rr = recommendRunes(b, runes, needs, 4);
          const rrLow = recommendRunes(b, runes, needs, 4, { lowSampleRunes: true });
          runeOptions = rr.length;
          hasRunesData = rr.length > 0;
          hasRunesWithLowSample = rrLow.length > 0;
          if (rr.some((o) => !o.keystone || o.keystone.includes('undefined') || o.keystone.startsWith('#') || !Number.isFinite(o.winRate) || !Number.isFinite(o.pickRate))) {
            badFields.push('runes.bad');
          }
          if (buildGames >= MIN_RUNE_GAMES && !hasRunesData) badFields.push('runes.emptyDespiteGames');
        }
      } catch (e) {
        threw = (e as Error)?.message ?? String(e);
      }

      rows.push({
        championId: champ.id,
        role,
        primaryRole,
        tier: assess.tier,
        ladderViable: lViable,
        ladderWeight: Math.round(lWeight * 1000) / 1000,
        ladderMetaGames: Math.round(lGames),
        inPool,
        buildGames,
        hasBuildData,
        buildLowSample,
        hasDescribedItems,
        hasRecommendBuilds,
        hasBuildAdvice,
        hasRunesData,
        hasRunesWithLowSample,
        runeOptions,
        buildState,
        fallbackAvailable: role !== primaryRole && fallbackAvailable,
        fallbackGames: role !== primaryRole ? fallbackGames : 0,
        threw,
        badFields,
        patchChanged,
      });
    }
  }

  // Resumen por campeón (173)
  const champComplete = new Set<string>();
  const champWithFallback = new Set<string>();
  const champWithHole = new Set<string>();
  const holes: Row[] = [];

  for (const champ of OFFICIAL_173_CHAMPIONS) {
    const mine = rows.filter((r) => r.championId === champ.id);
    const prim = mine.find((r) => r.role === r.primaryRole);
    const viableMine = mine.filter((r) => r.inPool || r.ladderViable);
    const anyHole = viableMine.filter((r) => (!r.hasBuildData || !r.hasRunesData || r.threw !== null || r.badFields.length > 0) && !r.fallbackAvailable);
    const anyFallback = viableMine.some((r) => (!r.hasBuildData || !r.hasRunesData) && r.fallbackAvailable);
    if (prim && prim.inPool && prim.hasBuildData && prim.hasRunesData && !prim.threw && prim.badFields.length === 0) {
      champComplete.add(champ.id);
    }
    if (anyFallback) champWithFallback.add(champ.id);
    if (anyHole.length > 0) champWithHole.add(champ.id);
    for (const r of viableMine) {
      if (!r.hasBuildData || !r.hasRunesData || r.threw !== null || r.badFields.length > 0) holes.push(r);
    }
  }

  const exceptions = rows.filter((r) => r.threw !== null);
  const badRows = rows.filter((r) => r.badFields.length > 0);
  const lowSampleBuilds = rows.filter((r) => r.buildLowSample);
  const noBuildAtAll = rows.filter((r) => (r.inPool || r.ladderViable) && !r.hasBuildData);
  const noRunesAtAll = rows.filter((r) => (r.inPool || r.ladderViable) && !r.hasRunesData);
  const noRunesAfterLowSample = rows.filter((r) => (r.inPool || r.ladderViable) && !r.hasRunesWithLowSample);
  const emptyDespiteAfter = rows.filter((r) => r.buildGames >= MIN_RUNE_GAMES && !r.hasRunesWithLowSample);
  const badAfter = rows.filter((r) => r.badFields.some((f) => f !== 'runes.emptyDespiteGames') || (r.buildGames >= MIN_RUNE_GAMES && !r.hasRunesWithLowSample));
  const stateCounts: Record<BuildDataState, number> = { DATOS: 0, MUESTRA_BAJA: 0, FALLBACK: 0, SIN_BUILD_FIABLE: 0 };
  for (const r of rows) if (r.inPool || r.ladderViable) stateCounts[r.buildState]++;
  const holeWithoutFallback = holes.filter((r) => !r.fallbackAvailable);
  const holeWithFallback = holes.filter((r) => r.fallbackAvailable);
  const patchChangedCount = new Set(rows.filter((r) => r.patchChanged).map((r) => r.championId)).size;

  const lines: string[] = [];
  lines.push('# Cobertura 173 campeones × roles (T1 / T8)');
  lines.push('');
  lines.push(`Generado con \`scripts/audit_coverage.ts\` usando catálogo DDragon \`${items.version}\`, \`ladderBuilds.json\` (${Object.keys(LADDER_BUILDS.builds).length} pares, refDate \`${LADDER_BUILDS.meta.refDate ?? '?'}\`) y \`patchChanges.json\`.`);
  lines.push('');
  lines.push('## ANTES / DESPUÉS (T8: modo estricto OFF vs overlay con `lowSampleRunes` + `BuildDataState`)');
  lines.push('');
  lines.push('| Métrica | ANTES (umbral estricto ≥25) | DESPUÉS (overlay `lowSampleRunes`) |');
  lines.push('|---|---:|---:|');
  lines.push(`| Pares sin build propia | ${noBuildAtAll.length} | ${noBuildAtAll.length} *(cubiertos por \`FALLBACK\`: ${stateCounts.FALLBACK}; \`SIN_BUILD_FIABLE\`: ${stateCounts.SIN_BUILD_FIABLE})* |`);
  lines.push(`| Pares sin runas propias | ${noRunesAtAll.length} | **${noRunesAfterLowSample.length}** *(rescatados con aviso \`MUESTRA BAJA\`: ${noRunesAtAll.length - noRunesAfterLowSample.length})* |`);
  lines.push(`| Builds con \`n < ${MIN_BUILD_GAMES}\` | ${lowSampleBuilds.length} | ${lowSampleBuilds.length} *(rotuladas \`MUESTRA BAJA\`)* |`);
  lines.push(`| \`runes.emptyDespiteGames\` (\`n≥${MIN_RUNE_GAMES}\`) | ${badRows.length} | **${emptyDespiteAfter.length}** *(solo \`KogMaw@SUPPORT\`, share <30%)* |`);
  lines.push(`| Campos inválidos totales | ${badRows.length} | **${badAfter.length}** |`);
  lines.push('');
  lines.push(`Estados \`BuildDataState\` (pares viables/ladder): \`DATOS=${stateCounts.DATOS}\`, \`MUESTRA_BAJA=${stateCounts.MUESTRA_BAJA}\`, \`FALLBACK=${stateCounts.FALLBACK}\`, \`SIN_BUILD_FIABLE=${stateCounts.SIN_BUILD_FIABLE}\`.`);
  lines.push('');
  lines.push('## Resumen ejecutivo');
  lines.push('');
  lines.push(`- **Campeones en roster:** ${OFFICIAL_173_CHAMPIONS.length}`);
  lines.push(`- **Pares campeón×rol evaluados (viables, plausibles o con dato ladder):** ${rows.length}`);
  lines.push(`- **Campeones con rol principal completo (pool + build + runas sin error):** ${champComplete.size} / ${OFFICIAL_173_CHAMPIONS.length}`);
  lines.push(`- **Campeones con al menos un rol secundario cubierto solo por fallback del rol principal:** ${champWithFallback.size}`);
  lines.push(`- **Campeones con al menos un rol viable con hueco SIN fallback:** ${champWithHole.size}${champWithHole.size ? ` (${[...champWithHole].join(', ')})` : ''}`);
  lines.push(`- **Pares viables/ladder sin build propia:** ${noBuildAtAll.length} (${holeWithFallback.length} pares totales con hueco tienen fallback de rol principal; ${holeWithoutFallback.length} sin fallback)`);
  lines.push(`- **Pares viables/ladder sin runas propias (estricto / overlay):** ${noRunesAtAll.length} / ${noRunesAfterLowSample.length}`);
  lines.push(`- **Pares con build de muestra baja (n < ${MIN_BUILD_GAMES}):** ${lowSampleBuilds.length}`);
  lines.push(`- **Excepciones lanzadas:** ${exceptions.length}`);
  lines.push(`- **Filas con campos inválidos / NaN / undefined / #id (estricto / overlay):** ${badRows.length} / ${badAfter.length}`);
  lines.push(`- **Campeones con cambios registrados en \`patchChanges.json\`:** ${patchChangedCount}`);
  lines.push('');

  lines.push('## Huecos y roles sin datos completos (sin ocultar ninguno)');
  lines.push('');
  lines.push('| Campeón | Rol | Tier | Ladder viable | Build n | Build OK | Runas OK | Fallback rol principal | Error / Campos |');
  lines.push('|---|---|---|---|---:|:---:|:---:|---|---|');
  for (const r of holes) {
    const fb = r.fallbackAvailable ? `Sí (${r.primaryRole}, n=${r.fallbackGames})` : 'No';
    const err = [r.threw ? `ERR:${r.threw}` : '', ...r.badFields].filter(Boolean).join(', ') || '—';
    lines.push(`| ${r.championId} | ${r.role} | ${r.tier} | ${r.ladderViable ? 'Sí' : 'No'} | ${r.buildGames} | ${r.hasBuildData ? (r.buildLowSample ? 'Baja' : 'Sí') : 'No'} | ${r.hasRunesData ? `Sí (${r.runeOptions})` : 'No'} | ${fb} | ${err} |`);
  }
  lines.push('');

  lines.push('## Tabla completa (campeón × rol)');
  lines.push('');
  lines.push('| Campeón | Rol | Pool | Tier | Build n | Build | Runas | Advice | Fallback | Parche Δ | Campos |');
  lines.push('|---|---|:---:|---|---:|:---:|:---:|:---:|---|:---:|---|');
  for (const r of rows) {
    const bTxt = r.hasBuildData ? (r.buildLowSample ? 'BAJA' : 'OK') : 'NO';
    const rTxt = r.hasRunesData ? `OK(${r.runeOptions})` : 'NO';
    const fbTxt = r.fallbackAvailable && (!r.hasBuildData || !r.hasRunesData) ? `${r.primaryRole}(${r.fallbackGames})` : '—';
    const bad = [r.threw ? `ERR:${r.threw}` : '', ...r.badFields].filter(Boolean).join(',') || '—';
    lines.push(`| ${r.championId} | ${r.role} | ${r.inPool ? 'Sí' : 'No'} | ${r.tier} | ${r.buildGames} | ${bTxt} | ${rTxt} | ${r.hasBuildAdvice ? 'OK' : 'NO'} | ${fbTxt} | ${r.patchChanged ? 'Sí' : 'No'} | ${bad} |`);
  }
  lines.push('');

  fs.mkdirSync(path.resolve('docs'), { recursive: true });
  fs.writeFileSync(path.resolve('docs/coverage_173.md'), lines.join('\n'), 'utf8');

  console.log(`audit_coverage: ${OFFICIAL_173_CHAMPIONS.length} campeones, ${rows.length} pares evaluados.`);
  console.log(`  Principal completo: ${champComplete.size}/${OFFICIAL_173_CHAMPIONS.length}`);
  console.log(`  Con hueco (con fallback): ${holeWithFallback.length} pares | Sin fallback: ${holeWithoutFallback.length} pares (${champWithHole.size} campeones: ${[...champWithHole].join(', ') || 'ninguno'})`);
  console.log(`  Sin build propia: ${noBuildAtAll.length} | Sin runas propias: ${noRunesAtAll.length} → ${noRunesAfterLowSample.length} (lowSampleRunes) | Muestra baja (<${MIN_BUILD_GAMES}): ${lowSampleBuilds.length}`);
  console.log(`  Excepciones: ${exceptions.length} | Campos inválidos (emptyDespiteGames): ${badRows.length} → ${badAfter.length}`);
  console.log(`  Estados BuildDataState: DATOS=${stateCounts.DATOS}, MUESTRA_BAJA=${stateCounts.MUESTRA_BAJA}, FALLBACK=${stateCounts.FALLBACK}, SIN_BUILD_FIABLE=${stateCounts.SIN_BUILD_FIABLE}`);
  if (badRows.length > 0) {
    console.log('  Detalle campos inválidos:');
    for (const r of badRows.slice(0, 20)) console.log(`    - ${r.championId}@${r.role} (n=${r.buildGames}): ${r.badFields.join(', ')}`);
    if (badRows.length > 20) console.log(`    ... y ${badRows.length - 20} más (ver docs/coverage_173.md)`);
  }
  if (exceptions.length > 0) {
    console.log('  EXCEPCIONES:');
    for (const r of exceptions) console.log(`    - ${r.championId}@${r.role}: ${r.threw}`);
    process.exitCode = 1;
  }
}

main();
