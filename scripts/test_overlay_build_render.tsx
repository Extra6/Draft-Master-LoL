/**
 * T7 — Test de render SSR real de OverlayBuild y BuildAdvisorCard sobre 12 campeones representativos
 * cubriendo DATOS, MUESTRA_BAJA, FALLBACK, SIN_BUILD_FIABLE, lowSampleRunes y cambios de parche.
 * No agrega dependencias: usa react-dom/server (ya instalado).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseItemJson, parseRunes } from '../src/builds/itemCatalog';
import OverlayBuild from '../src/companion/OverlayBuild';
import BuildAdvisorCard from '../src/builds/BuildAdvisorCard';
import type { Role } from '../src/types';
import { getLadderBuild, resolveBuildSource } from '../src/builds/ladderBuilds';
import { recommendRunes, situationNeeds, teamProfile } from '../src/builds/draftBuildReasoner';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES } from '../src/utils/championRoles';

/**
 * Par con runa rescatada por `lowSampleRunes` (n≥8 y cuota≥30 % sin keystone ≥25), elegido de los datos vigentes:
 * un par fijo deja de cumplir la condición cuando el refresh la supera con más partidas (Akshan@SUPPORT lo hizo).
 */
function findRescuedRunePair(): { id: string; role: Role } | null {
  const needs = situationNeeds('x', teamProfile(['Ornn', 'LeeSin', 'Orianna', 'Jinx', 'Lulu']), teamProfile(['Aatrox', 'Viego', 'Ahri', 'Kaisa', 'Nautilus']));
  for (const c of OFFICIAL_173_CHAMPIONS) for (const r of ALL_ROLES) {
    const b = getLadderBuild(c.id, r);
    if (!b || b.n < 30) continue;
    if (recommendRunes(b, RUNES, needs, 4).length === 0 && recommendRunes(b, RUNES, needs, 4, { lowSampleRunes: true }).length > 0) return { id: c.id, role: r };
  }
  return null;
}

const ITEMS = parseItemJson('16.24.1', JSON.parse(fs.readFileSync(path.resolve('public/data/item.fallback.json'), 'utf8')));
const RUNES = parseRunes('16.24.1', JSON.parse(fs.readFileSync(path.resolve('public/data/en_US/runesReforged.json'), 'utf8')));

const CASES: { id: string; role: Role; expectState: string; expectTestId?: string; label: string }[] = [
  { id: 'Jinx', role: 'ADC', expectState: 'DATOS', label: 'DATOS estándar' },
  { id: 'Aatrox', role: 'TOP', expectState: 'DATOS', label: 'DATOS con opciones partial' },
  { id: 'Ornn', role: 'TOP', expectState: 'DATOS', label: 'DATOS tanque' },
  { id: 'Mel', role: 'MID', expectState: 'DATOS', expectTestId: 'overlay-build-patchchange', label: 'Cambio grande en patchChanges' },
  { id: 'Ryze', role: 'MID', expectState: 'DATOS', expectTestId: 'overlay-build-patchchange', label: 'Cambio en 26.24' },
  { id: 'KogMaw', role: 'SUPPORT', expectState: 'DATOS', label: 'Sin runa >=30% (aviso honesto)' },
  { id: 'Lulu', role: 'MID', expectState: 'MUESTRA_BAJA', expectTestId: 'overlay-build-lowsample', label: 'Build MUESTRA_BAJA (<30)' },
  { id: 'Talon', role: 'SUPPORT', expectState: 'SIN_BUILD_FIABLE', expectTestId: 'overlay-build-nodata', label: 'SIN_BUILD_FIABLE letalidad→SUPPORT' },
  { id: 'Khazix', role: 'SUPPORT', expectState: 'SIN_BUILD_FIABLE', expectTestId: 'overlay-build-nodata', label: 'SIN_BUILD_FIABLE jungle letalidad→SUPPORT' },
];

/** Primer par (orden estable) cuyo estado vigente es `state`, distinto de `exclude`: los pares fijos dejaban de representar el estado al refrescar datos. */
function findStatePair(state: string, exclude: string[] = []): { id: string; role: Role } | null {
  for (const c of OFFICIAL_173_CHAMPIONS) for (const r of ALL_ROLES) {
    if (exclude.includes(`${c.id}@${r}`)) continue;
    if (resolveBuildSource(c.id, r, undefined, undefined, ITEMS).state === state) return { id: c.id, role: r };
  }
  return null;
}
for (const [state, testId, label] of [['MUESTRA_BAJA', 'overlay-build-lowsample', 'Build MUESTRA_BAJA (dinámica)'], ['FALLBACK', 'overlay-build-fallback', 'FALLBACK al rol principal (dinámico)']] as const) {
  const pair = findStatePair(state);
  assert.ok(pair, `debe existir al menos un par en estado ${state} en los datos vigentes`);
  CASES.push({ id: pair.id, role: pair.role, expectState: state, expectTestId: testId, label });
}
const RESCUED = findRescuedRunePair();
if (RESCUED) CASES.push({ id: RESCUED.id, role: RESCUED.role, expectState: 'DATOS', expectTestId: 'overlay-rune-lowsample', label: 'Runa rescatada (lowSampleRunes)' });
let passed = 0;
for (const c of CASES) {
  const htmlOvl = renderToStaticMarkup(
    React.createElement(OverlayBuild, {
      championId: c.id,
      championName: c.id,
      role: c.role,
      allies: ['Ornn', 'LeeSin', 'Orianna', 'Jinx', 'Lulu'],
      enemies: ['Aatrox', 'Viego', 'Ahri', 'Kaisa', 'Nautilus'],
      itemsCatalog: ITEMS,
      runesCatalog: RUNES,
    }),
  );
  const htmlAdv = renderToStaticMarkup(
    React.createElement(BuildAdvisorCard, {
      champion: c.id,
      role: c.role,
      enemies: ['Soraka', 'Vladimir', 'Malphite', 'Leona', 'Zed'],
      catalog: ITEMS,
    }),
  );

  assert.ok(htmlOvl.includes(`data-testid="overlay-build-state-${c.expectState}"`), `${c.id}@${c.role} (${c.label}): falta badge overlay-build-state-${c.expectState}`);
  assert.ok(htmlAdv.includes(`data-testid="build-advisor-state-${c.expectState}"`), `${c.id}@${c.role} (${c.label}): falta badge build-advisor-state-${c.expectState}`);
  if (c.expectTestId) {
    assert.ok(htmlOvl.includes(`data-testid="${c.expectTestId}"`), `${c.id}@${c.role} (${c.label}): falta ${c.expectTestId}`);
  }
  assert.ok(!/\bundefined\b/.test(htmlOvl) && !/\bNaN\b/.test(htmlOvl), `${c.id}@${c.role}: OverlayBuild contiene undefined/NaN`);
  assert.ok(!/\bundefined\b/.test(htmlAdv) && !/\bNaN\b/.test(htmlAdv), `${c.id}@${c.role}: BuildAdvisorCard contiene undefined/NaN`);
  passed++;
  console.log(`  PASS: ${c.id}@${c.role} → ${c.expectState} (${c.label})`);
}

console.log(`\ntest_overlay_build_render: ${passed}/${CASES.length} renders SSR OK (0 undefined, 0 NaN).`);
