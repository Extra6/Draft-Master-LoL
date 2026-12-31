/**
 * Regression test suite for the structural repair of DraftMaster's item recommendation pipeline:
 *  - Summoner's Rift catalog purity & deduplication (no single-map event/mode duplicates).
 *  - Semantic item classification (flat vs % pen, lethality, 40% Wounds anti-heal, anti-shield without stale plaintext).
 *  - Functional champion profile (including utility/tank items; zero champion/role ban lists).
 *  - Absence of silent 0-game global catalog fallbacks inside adapted builds.
 *  - Per-item provenance & honest SSR rendering in BuildAdvisorCard and OverlayBuild.
 *  - Response across AD, AP, mixed compositions, low-sample/off-meta roles, and item exclusivity.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { isStandardSummonersRiftItem, parseItemJson, parseRunes } from '../src/builds/itemCatalog';
import { classifyItem, eligibleCompletedItems, eligibleSituationalComponents, itemExclusiveGroup } from '../src/builds/itemSemantics';
import { buildAdvice, computeNeeds, enemyTraits } from '../src/builds/buildAdvisor';
import { resolveChampionBuildProfile } from '../src/builds/buildEngine';
import { recommendBuilds, teamProfile } from '../src/builds/draftBuildReasoner';
import { getLadderBuild, resolveBuildSource } from '../src/builds/ladderBuilds';
import { setLadderRelationsForTest, ladderItemAdjustments, ladderVs } from '../src/utils/ladderRelations';
import BuildAdvisorCard from '../src/builds/BuildAdvisorCard';
import OverlayBuild from '../src/companion/OverlayBuild';
import { LanguageProvider, LOCALE_STORAGE_KEY, type SupportedLocale } from '../src/i18n';
import type { Role } from '../src/types';

const rawItems = JSON.parse(fs.readFileSync(path.resolve('public/data/item.fallback.json'), 'utf8'));
const ITEMS = parseItemJson(String(rawItems.version ?? '16.24.1'), rawItems);
const BY_ID = new Map(ITEMS.items.map((i) => [i.id, i]));
const RUNES = parseRunes(ITEMS.version, JSON.parse(fs.readFileSync(path.resolve('public/data/en_US/runesReforged.json'), 'utf8')));
const rawRel = JSON.parse(fs.readFileSync(path.resolve('src/data/ladderRelations.json'), 'utf8'));
const rawCtx = JSON.parse(fs.readFileSync(path.resolve('src/data/ladderItemContext.json'), 'utf8'));
setLadderRelationsForTest(rawRel, rawCtx);

function withLocale<T>(locale: SupportedLocale, fn: () => T): T {
  const prev = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: { getItem: (k: string) => (k === LOCALE_STORAGE_KEY ? locale : null), setItem: () => {}, removeItem: () => {} },
    location: { search: '' },
  };
  try { return fn(); } finally {
    if (prev === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prev;
  }
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

// 1. Catalog purity
test('Catálogo SR: sin variantes de evento/modo único ni nombres duplicados', () => {
  const eligible = eligibleCompletedItems(ITEMS);
  assert.ok(eligible.length >= 90 && eligible.length <= 120, `cantidad inesperada de ítems SR: ${eligible.length}`);
  const names = eligible.map((x) => x.it.name.toLowerCase());
  assert.equal(new Set(names).size, names.length, 'no debe haber nombres duplicados en elegibles SR');
  for (const excluded of ["Gambler's Blade", "Demon King's Crown", 'Crown of the Shattered Queen']) {
    assert.ok(!eligible.some((x) => x.it.name === excluded), `${excluded} no debe ser elegible en SR`);
  }
  // Guardian Angel solo está en 11 y 453 (no en ARAM 12) y debe seguir siendo elegible
  assert.ok(eligible.some((x) => x.it.name === 'Guardian Angel'), 'Guardian Angel debe seguir elegible');
  // Test sintético con maps: { '11': true } sin otros mapas explícitamente en false debe seguir pasando
  assert.equal(isStandardSummonersRiftItem({ maps: { '11': true } }), true);
  assert.equal(isStandardSummonersRiftItem({ maps: { '11': true, '12': false, '22': false, '30': false, '453': false } }), false);
  assert.equal(isStandardSummonersRiftItem({ maps: { '11': true }, specialRecipe: 7000 }), false);
  assert.equal(isStandardSummonersRiftItem({ maps: { '11': true }, requiredAlly: 'Ornn' }), false);
  assert.equal(isStandardSummonersRiftItem({ maps: { '11': true }, inStore: false }), false);
});

// 2. Semantic classification
test('Semántica: pen plana vs %, letalidad vs % armadura, anti-heal (40% Wounds), anti-shield limpio', () => {
  const byName = (nm: string) => eligibleCompletedItems(ITEMS).find((x) => x.it.name === nm)?.cls;

  // Flat magic pen must NOT be classified as anti-tank MAGIC_PEN_PCT / MAGIC_PEN
  for (const flatName of ['Stormsurge', 'Shadowflame']) {
    const c = byName(flatName)!;
    assert.ok(c.properties.includes('MAGIC_PEN_FLAT'), `${flatName} debe tener MAGIC_PEN_FLAT`);
    assert.ok(!c.properties.includes('MAGIC_PEN_PCT'), `${flatName} NO debe tener MAGIC_PEN_PCT`);
    assert.ok(!c.needs.includes('MAGIC_PEN'), `${flatName} NO debe cubrir necesidad anti-tanque MAGIC_PEN`);
  }

  // % magic pen / % MR shred MUST be classified as MAGIC_PEN_PCT / MAGIC_PEN
  for (const pctName of ['Void Staff', 'Cryptbloom', "Bloodletter's Curse", 'Terminus']) {
    const c = byName(pctName)!;
    assert.ok(c.properties.includes('MAGIC_PEN_PCT'), `${pctName} debe tener MAGIC_PEN_PCT`);
    assert.ok(c.needs.includes('MAGIC_PEN'), `${pctName} debe cubrir necesidad MAGIC_PEN`);
  }

  // % armor pen vs flat lethality
  for (const pctAr of ["Lord Dominik's Regards", 'Mortal Reminder', "Serylda's Grudge", 'Black Cleaver', 'Terminus']) {
    const c = byName(pctAr)!;
    assert.ok(c.properties.includes('ARMOR_PEN_PCT'), `${pctAr} debe tener ARMOR_PEN_PCT`);
    assert.ok(c.needs.includes('ARMOR_PEN'), `${pctAr} debe cubrir ARMOR_PEN`);
  }
  const youmuu = byName("Youmuu's Ghostblade")!;
  assert.ok(youmuu.properties.includes('LETHALITY'));
  assert.ok(!youmuu.needs.includes('ARMOR_PEN'), 'Youmuu (letalidad plana) NO es pen % anti-tanque');

  // Anti-heal: Thornmail and Chempunk Chainsword use "40% Wounds" without "Grievous"
  for (const ah of ['Morellonomicon', 'Mortal Reminder', 'Thornmail', 'Chempunk Chainsword']) {
    const c = byName(ah)!;
    assert.ok(c.properties.includes('ANTI_HEAL') && c.needs.includes('ANTI_HEAL'), `${ah} debe clasificarse como ANTI_HEAL`);
  }
  const comps = eligibleSituationalComponents(ITEMS);
  for (const cmp of ['Oblivion Orb', 'Bramble Vest', "Executioner's Calling"]) {
    assert.ok(comps.some((x) => x.it.name === cmp && x.cls.needs.includes('ANTI_HEAL')), `${cmp} debe detectarse como componente ANTI_HEAL`);
  }

  // Anti-shield: Serpent's Fang yes; Staff of Flowing Water / Lifeline items NO
  assert.ok(byName("Serpent's Fang")!.needs.includes('ANTI_SHIELD'));
  for (const notAs of ['Staff of Flowing Water', 'Immortal Shieldbow', 'Maw of Malmortius', "Sterak's Gage"]) {
    assert.ok(!byName(notAs)!.needs.includes('ANTI_SHIELD'), `${notAs} NO debe clasificarse como ANTI_SHIELD`);
  }
});

// 3. Functional champion profile without ban lists
test('Perfil funcional: incluye utilidad/tanque sin prohibir ítems históricos ni supports de daño', () => {
  const rakan = resolveBuildSource('Rakan', 'SUPPORT', undefined, undefined, ITEMS);
  const rakanProf = resolveChampionBuildProfile('Rakan', rakan.build, BY_ID);
  assert.equal(rakanProf.playstyle, 'UTILITY_TANK', 'Rakan support debe clasificarse como UTILITY_TANK');
  assert.ok(rakanProf.utilityTankShare >= 0.85, `Rakan utilityTankShare esperado >=0.85, got ${rakanProf.utilityTankShare}`);

  const lulu = resolveBuildSource('Lulu', 'SUPPORT', undefined, undefined, ITEMS);
  assert.equal(resolveChampionBuildProfile('Lulu', lulu.build, BY_ID).playstyle, 'UTILITY_TANK');

  const brand = resolveBuildSource('Brand', 'SUPPORT', undefined, undefined, ITEMS);
  if (brand.build) {
    assert.equal(resolveChampionBuildProfile('Brand', brand.build, BY_ID).playstyle, 'OFFENSIVE_MAGIC', 'Un soporte de daño real debe seguir siendo OFFENSIVE_MAGIC');
  }

  const ornn = resolveBuildSource('Ornn', 'TOP', undefined, undefined, ITEMS);
  assert.equal(resolveChampionBuildProfile('Ornn', ornn.build, BY_ID).playstyle, 'UTILITY_TANK');

  const ori = resolveBuildSource('Orianna', 'MID', undefined, undefined, ITEMS);
  assert.equal(resolveChampionBuildProfile('Orianna', ori.build, BY_ID).playstyle, 'OFFENSIVE_MAGIC');

  const jinx = resolveBuildSource('Jinx', 'ADC', undefined, undefined, ITEMS);
  assert.equal(resolveChampionBuildProfile('Jinx', jinx.build, BY_ID).playstyle, 'OFFENSIVE_PHYSICAL');
});

// 4. Zero silent global catalog fallbacks inside adapted items
test('recommendBuilds: adapted no inyecta ítems teóricos de 0 partidas en la lista histórica', () => {
  const comps = [
    ['Darius', 'LeeSin', 'Yasuo', 'Jinx', 'Nautilus'],
    ['Maokai', 'Lillia', 'Ahri', 'Ziggs', 'Nami'],
    ['Aatrox', 'Maokai', 'Orianna', 'Jinx', 'Lulu'],
    ['Maokai', 'Amumu', 'Syndra', 'Jinx', 'Braum'],
  ];
  const sample: [string, Role][] = [
    ['Rakan', 'SUPPORT'], ['Lulu', 'SUPPORT'], ['Ornn', 'TOP'],
    ['Orianna', 'MID'], ['Zed', 'MID'], ['Jinx', 'ADC'], ['Brand', 'SUPPORT'],
  ];
  for (const [champ, role] of sample) {
    const src = resolveBuildSource(champ, role, undefined, undefined, ITEMS);
    assert.ok(src.build);
    for (const enemies of comps) {
      const en = teamProfile(enemies);
      const mix = en.ap >= 0.65 ? 'AP' : en.ad >= 0.65 ? 'AD' : 'MIX';
      let laneOpp: string | undefined; let best = 0;
      for (const e of enemies) { const s = ladderVs(champ, src.sourceRole, e, role); if (s && s.raw >= 8 && s.raw > best) { best = s.raw; laneOpp = e; } }
      const adj = ladderItemAdjustments(champ, src.sourceRole, { enemies, allies: [], laneOpponent: laneOpp, enemyMix: mix }).filter((a) => a.ctx.raw >= 15);
      const opts = recommendBuilds(src.build!, ITEMS, champ, enemies, {
        adjustments: adj.map((a) => ({ key: a.key, label: a.label, up: a.up, down: a.down, raw: a.ctx.raw })),
        isFallbackToPrimary: src.isFallbackToPrimary,
        lowSample: src.lowSample,
      });
      const adp = opts.find((o) => o.key === 'adapted');
      if (adp) {
        for (const it of adp.items) {
          assert.ok(it.evidence, `${champ}@${role} adapted item ${it.name} sin evidence`);
          assert.notEqual(it.evidence!.provenance, 'THEORETICAL', `${champ}@${role} no debe meter ${it.name} teórico en adapted.items`);
          assert.ok(it.evidence!.itemGamesWeighted > 0, `${champ}@${role} item ${it.name} debe tener partidas observadas > 0`);
        }
        // Check exclusivity in adapted
        const groups = new Set<string>();
        for (const it of adp.items) {
          const info = BY_ID.get(String(it.id))!;
          const g = itemExclusiveGroup(info);
          if (g) { assert.ok(!groups.has(g), `${champ}@${role} grupo duplicado ${g}`); groups.add(g); }
        }
      }
    }
  }
});

// 5. Screenshot exact case: Rakan vs Maokai + 2 tanks + AP
test('Caso captura (Rakan|SUPPORT vs Maokai+Amumu+Braum): sin Stormsurge ni Banshee falsos', () => {
  const enemies = ['Maokai', 'Amumu', 'Syndra', 'Jinx', 'Braum'];
  const adv = buildAdvice('Rakan', 'SUPPORT', enemies, ITEMS);
  // Los conteos salen del ladder vigente (5442/6203 en un refresh anterior): se comparan con la fuente, no con constantes.
  const rakan = getLadderBuild('Rakan', 'SUPPORT')!;
  assert.equal(adv.champRoleGamesWeighted, Math.round(rakan.n));
  assert.equal(adv.champRoleGamesRaw, rakan.raw);
  assert.ok(!adv.picks.some((p) => p.name === 'Stormsurge'), 'Rakan utility/tank no debe recibir Stormsurge vs tanques');
  assert.ok(!adv.picks.some((p) => p.name === "Banshee's Veil"), "Rakan utility/tank no debe recibir Banshee's Veil cuando tiene Locket en historial");
  const mrPick = adv.alternatives.MAGIC_RESIST?.[0];
  assert.ok(mrPick && mrPick.evidence.provenance === 'LADDER_HISTORY', 'RM en Rakan debe usar ítem histórico');
  assert.ok(mrPick.evidence.itemGamesWeighted > 0 && mrPick.evidence.itemGamesWeighted < adv.champRoleGamesWeighted, 'soporte individual != total del rol');
});

// 6. Rakan situational Oblivion Orb (historical component!) vs carry anti-heal
test('Anti-curación: Rakan detecta Oblivion Orb histórico como componente situacional', () => {
  const enemies = ['Aatrox', 'Maokai', 'Orianna', 'Jinx', 'Lulu'];
  const src = resolveBuildSource('Rakan', 'SUPPORT', undefined, undefined, ITEMS);
  const opts = recommendBuilds(src.build!, ITEMS, 'Rakan', enemies, { adjustments: [] });
  const adp = opts.find((o) => o.key === 'adapted');
  assert.ok(adp?.situational?.some((s) => s.name === 'Oblivion Orb' && s.isComponent && s.evidence.provenance === 'LADDER_HISTORY'),
    'Rakan debe sugerir Oblivion Orb (componente con historial real) en la sección situacional');
});

// 7. Off-meta / unusual role without ladder data marks theoretical clearly
test('Rol sin historial (Talon|SUPPORT): BuildAdvisorCard marca items como teóricos y no finge respaldo', () => {
  const htmlEs = withLocale('es', () => renderToStaticMarkup(
    React.createElement(LanguageProvider, null,
      React.createElement(BuildAdvisorCard, { champion: 'Talon', role: 'SUPPORT', enemies: ['Maokai', 'Amumu', 'Syndra', 'Jinx', 'Soraka'], catalog: ITEMS }),
    ),
  ));
  assert.ok(htmlEs.includes('build-advisor-state-SIN_BUILD_FIABLE'));
  assert.ok(htmlEs.includes('data-provenance="THEORETICAL"'));
  assert.ok(htmlEs.includes('teórico (sin historial)'));
  assert.ok(!/\bundefined\b/.test(htmlEs) && !/\bNaN\b/.test(htmlEs));
});

// 8. Honest SSR rendering of OverlayBuild situational block
test('OverlayBuild SSR: muestra bloque situacional separado del core histórico (ES/EN)', () => {
  for (const locale of ['es', 'en'] as const) {
    const html = withLocale(locale, () => renderToStaticMarkup(
      React.createElement(LanguageProvider, null,
        React.createElement(OverlayBuild, {
          championId: 'Rakan', championName: 'Rakan', role: 'SUPPORT',
          allies: ['Ornn', 'LeeSin', 'Orianna', 'Jinx', 'Lulu'],
          enemies: ['Aatrox', 'Maokai', 'Orianna', 'Jinx', 'Lulu'],
          itemsCatalog: ITEMS, runesCatalog: RUNES,
        }),
      ),
    ));
    assert.ok(html.includes('overlay-item-situational'), `(${locale}) falta bloque situacional`);
    assert.ok(html.includes('Oblivion Orb'), `(${locale}) debe mostrar Oblivion Orb`);
    assert.ok(!/\bundefined\b/.test(html) && !/\bNaN\b/.test(html));
  }
});

// 9. Parity & exclusivity check: computeNeeds on low-damage utility vs offensive AP
test('computeNeeds: UTILITY_TANK no recibe pen % anti-tanque salvo historial real; OFFENSIVE_MAGIC sí', () => {
  const tr = enemyTraits(['Maokai', 'Ornn', 'Leona', 'Ahri', 'Jinx']);
  const rakanNeeds = computeNeeds('MAGIC', tr, { playstyle: 'UTILITY_TANK', hasHistoricalMagicPen: false });
  assert.ok(!rakanNeeds.some((n) => n.need === 'MAGIC_PEN'), 'UTILITY_TANK sin pen histórica no pide pen %');
  const rakanWithPen = computeNeeds('MAGIC', tr, { playstyle: 'UTILITY_TANK', hasHistoricalMagicPen: true });
  assert.ok(rakanWithPen.some((n) => n.need === 'MAGIC_PEN'), 'si el historial sí compra pen %, sí se activa');
  const oriNeeds = computeNeeds('MAGIC', tr, { playstyle: 'OFFENSIVE_MAGIC' });
  assert.ok(oriNeeds.some((n) => n.need === 'MAGIC_PEN'), 'mago ofensivo sí pide pen % vs 3 tanques');
});

// 10. Low-sample historical item still surfaces with honest uncertainty
test('Bajo soporte real (lowSample): se preserva con incertidumbre HIGH', () => {
  const low = resolveBuildSource('Lulu', 'MID', undefined, undefined, ITEMS);
  assert.equal(low.state, 'MUESTRA_BAJA');
  const adv = buildAdvice('Lulu', 'MID', ['Soraka', 'Maokai', 'Orianna', 'Jinx', 'Zed'], ITEMS, {
    build: low.build, isFallbackToPrimary: low.isFallbackToPrimary, lowSample: low.lowSample,
  });
  assert.equal(adv.profile.uncertainty, 'HIGH');
  assert.ok(adv.picks.every((p) => p.evidence.uncertainty === 'HIGH' || p.evidence.uncertainty === 'MEDIUM'));
});

console.log(`\ntest_build_semantics_and_provenance: ${passed}/${passed} checks passed.`);
