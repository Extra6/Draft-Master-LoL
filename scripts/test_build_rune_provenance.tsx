/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * U6 — Prueba de procedencia visible en builds y runas + estados vacíos explícitos.
 * Recorre los 796 pares campeón×rol que evalúa audit_coverage.ts:
 *  - Ningún par carece de etiqueta de procedencia (items y runas) ni produce undefined/NaN.
 *  - Todos los pares SIN_BUILD_FIABLE (actualmente 7) muestran estado vacío explícito y NUNCA una build inventada.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES, getChampionRoleProfile, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { ladderRoleViable, ladderRoleWeight } from '../src/utils/ladderMeta';
import { parseItemJson, parseRunes } from '../src/builds/itemCatalog';
import { getLadderBuild, resolveBuildSource } from '../src/builds/ladderBuilds';
import { recommendRunes, situationNeeds, teamProfile } from '../src/builds/draftBuildReasoner';
import OverlayBuild, { getBuildProvenance, getRuneProvenance } from '../src/companion/OverlayBuild';
import { LanguageProvider, LOCALE_STORAGE_KEY, type SupportedLocale } from '../src/i18n';
import type { Role } from '../src/types';

const itemRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/item.fallback.json'), 'utf8'));
const runesRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/en_US/runesReforged.json'), 'utf8'));
const ITEMS = parseItemJson(String(itemRaw.version ?? '16.24.1'), itemRaw);
const RUNES = parseRunes(String(itemRaw.version ?? '16.24.1'), runesRaw);
const sampleAllies = ['Ornn', 'LeeSin', 'Orianna', 'Jinx', 'Lulu'];
const sampleEnemies = ['Aatrox', 'Viego', 'Ahri', 'Kaisa', 'Nautilus'];
const ap = teamProfile(sampleAllies);
const en = teamProfile(sampleEnemies);

function withLocale<T>(locale: SupportedLocale, fn: () => T): T {
  const prev = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => (k === LOCALE_STORAGE_KEY ? locale : null),
      setItem: () => {},
      removeItem: () => {},
    },
    location: { search: '' },
  };
  try {
    return fn();
  } finally {
    if (prev === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prev;
  }
}

let totalPairs = 0;
let sinBuildFiablePairs: Array<{ championId: string; championName: string; role: Role }> = [];
const byBuildKind = new Map<string, number>();
const byRuneKind = new Map<string, number>();

for (const champ of OFFICIAL_173_CHAMPIONS) {
  const primaryRole = getChampionRoleProfile(champ.id).primaryRole;
  const roleSet = new Set<Role>([primaryRole]);
  for (const r of ALL_ROLES) {
    const assess = getRoleViabilityAssessment(champ.id, r, champ.tags);
    if (assess.tier !== 'NON_VIABLE' || ladderRoleViable(champ.id, r) || ladderRoleWeight(champ.id, r) > 0 || getLadderBuild(champ.id, r)) {
      roleSet.add(r);
    }
  }
  for (const role of ALL_ROLES) {
    if (!roleSet.has(role)) continue;
    totalPairs++;
    const source = resolveBuildSource(champ.id, role, undefined, undefined, ITEMS);
    const bp = getBuildProvenance(source);
    assert.ok(bp.kind && bp.key, `falta procedencia de build para ${champ.id}@${role}`);
    byBuildKind.set(bp.kind, (byBuildKind.get(bp.kind) ?? 0) + 1);

    const topRune = source.build
      ? recommendRunes(source.build, RUNES, situationNeeds(champ.id, ap, en), 4, { lowSampleRunes: true })[0]
      : undefined;
    const rp = getRuneProvenance(source, topRune);
    assert.ok(rp.kind && rp.key, `falta procedencia de runas para ${champ.id}@${role}`);
    byRuneKind.set(rp.kind, (byRuneKind.get(rp.kind) ?? 0) + 1);

    if (source.state === 'SIN_BUILD_FIABLE') {
      sinBuildFiablePairs.push({ championId: champ.id, championName: champ.name, role });
      assert.equal(source.build, null, `${champ.id}@${role} SIN_BUILD_FIABLE no debe exponer build`);
    }
  }
}

// El número de pares depende del ladder vigente (796 en un refresh anterior, 808 tras 86ccf89): no se fija un valor.
// Invariantes: cada campeón aporta al menos su rol principal, ninguno supera los 5 roles, y todo par con build de ladder se evalúa.
let pairsWithLadderBuild = 0;
for (const champ of OFFICIAL_173_CHAMPIONS) for (const r of ALL_ROLES) if (getLadderBuild(champ.id, r)) pairsWithLadderBuild++;
assert.ok(totalPairs >= OFFICIAL_173_CHAMPIONS.length && totalPairs <= OFFICIAL_173_CHAMPIONS.length * ALL_ROLES.length, `pares fuera de rango: ${totalPairs}`);
assert.ok(totalPairs >= pairsWithLadderBuild, `deben evaluarse todos los pares con build de ladder (${pairsWithLadderBuild}), obtenidos ${totalPairs}`);
assert.ok(sinBuildFiablePairs.length > 0, 'debe existir al menos un par SIN_BUILD_FIABLE para verificar estado vacío');

// SSR: todos los SIN_BUILD_FIABLE deben renderizar estado vacío explícito y cero tarjetas de ítems/runas
for (const p of sinBuildFiablePairs) {
  for (const locale of ['es', 'en'] as const) {
    const html = withLocale(locale, () =>
      renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(OverlayBuild, {
            championId: p.championId,
            championName: p.championName,
            role: p.role,
            allies: sampleAllies,
            enemies: sampleEnemies,
            itemsCatalog: ITEMS,
            runesCatalog: RUNES,
          }),
        ),
      ),
    );
    assert.ok(html.includes('overlay-build-state-SIN_BUILD_FIABLE'), `${p.championId}@${p.role} (${locale}) sin badge SIN_BUILD_FIABLE`);
    assert.ok(html.includes('overlay-build-nodata'), `${p.championId}@${p.role} (${locale}) sin estado vacío explícito`);
    assert.ok(!html.includes('overlay-item-option'), `${p.championId}@${p.role} (${locale}) inventó una build!`);
    assert.ok(!html.includes('overlay-rune-option'), `${p.championId}@${p.role} (${locale}) inventó runas!`);
    assert.ok(!html.includes('undefined') && !html.includes('NaN'), `${p.championId}@${p.role} (${locale}) contiene undefined/NaN`);
  }
}

// SSR: verificar muestras de DATOS, MUESTRA_BAJA y FALLBACK muestran overlay-runes-provenance y overlay-items-provenance
const sampleHtmls = [
  { id: 'Ahri', name: 'Ahri', role: 'MID' as Role, expected: 'ladder propio' },
];
const foundLow = OFFICIAL_173_CHAMPIONS.flatMap((c) => ALL_ROLES.map((r) => ({ c, r, s: resolveBuildSource(c.id, r, undefined, undefined, ITEMS) }))).find((x) => x.s.state === 'MUESTRA_BAJA');
const foundFb = OFFICIAL_173_CHAMPIONS.flatMap((c) => ALL_ROLES.map((r) => ({ c, r, s: resolveBuildSource(c.id, r, undefined, undefined, ITEMS) }))).find((x) => x.s.state === 'FALLBACK');
if (foundLow) sampleHtmls.push({ id: foundLow.c.id, name: foundLow.c.name, role: foundLow.r, expected: 'muestra baja' });
if (foundFb) sampleHtmls.push({ id: foundFb.c.id, name: foundFb.c.name, role: foundFb.r, expected: 'fallback' });

for (const s of sampleHtmls) {
  const html = withLocale('es', () =>
    renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(OverlayBuild, {
          championId: s.id,
          championName: s.name,
          role: s.role,
          allies: sampleAllies,
          enemies: sampleEnemies,
          itemsCatalog: ITEMS,
          runesCatalog: RUNES,
        }),
      ),
    ),
  );
  assert.ok(html.includes('overlay-runes-provenance'), `${s.id}@${s.role} sin overlay-runes-provenance`);
  assert.ok(html.includes('overlay-items-provenance'), `${s.id}@${s.role} sin overlay-items-provenance`);
  assert.ok(html.toLowerCase().includes(s.expected.toLowerCase()), `${s.id}@${s.role} debe mostrar '${s.expected}'`);
  assert.ok(!html.includes('undefined') && !html.includes('NaN'), `${s.id}@${s.role} contiene undefined/NaN`);
}

console.log(`test_build_rune_provenance: PASS (${totalPairs} pares verificados; ${sinBuildFiablePairs.length} SIN_BUILD_FIABLE con estado vacío explícito).`);
console.log(`  build provenance: ${JSON.stringify(Object.fromEntries(byBuildKind))}`);
console.log(`  rune provenance:  ${JSON.stringify(Object.fromEntries(byRuneKind))}`);
console.log(`  SIN_BUILD_FIABLE: ${sinBuildFiablePairs.map((p) => `${p.championId}@${p.role}`).join(', ')}`);
