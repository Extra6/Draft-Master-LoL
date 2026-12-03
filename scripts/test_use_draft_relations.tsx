/**
 * Pruebas unitarias de `useDraftRelations`:
 *  - teammateIds según lado del jugador (BLUE / RED)
 *  - gridChampSynergies activado vs desactivado y consistencia con relationshipEngine
 *  - getBanRelations (PROTECTION vs DENIAL y casos borde)
 */
import { JSDOM } from 'jsdom';
import type { DraftState, Role } from '../src/types';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { evaluateChampionRelation } from '../src/utils/relationshipEngine';

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed++;
};

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

function makeDraft(
  blue: Partial<Record<Role, string>>,
  red: Partial<Record<Role, string>>,
  playerSide: 'BLUE' | 'RED' = 'BLUE'
): DraftState {
  return {
    bluePicks: ROLES.map((role) => ({
      championId: blue[role] ?? null,
      role,
      isAssigned: Boolean(blue[role]),
    })),
    redPicks: ROLES.map((role) => ({
      championId: red[role] ?? null,
      role,
      isAssigned: Boolean(red[role]),
    })),
    blueBans: [],
    redBans: [],
    turnIndex: 10,
    playerSide,
  };
}

async function run() {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/' });
  const g = globalThis as Record<string, unknown>;
  g.window = dom.window;
  g.document = dom.window.document;
  g.IS_REACT_ACT_ENVIRONMENT = true;

  const React = (await import('react')).default;
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { useDraftRelations } = await import('../src/hooks/useDraftRelations');

  let latest: ReturnType<typeof useDraftRelations> | null = null;

  function Harness({
    draft,
    showSynergyOverlay,
  }: {
    draft: DraftState | null;
    showSynergyOverlay: boolean;
  }) {
    latest = useDraftRelations(draft, OFFICIAL_173_CHAMPIONS, showSynergyOverlay);
    return null;
  }

  const root = createRoot(document.getElementById('root')!);

  // Buscar pares deterministas reales del motor para evitar suposiciones frágiles
  const findChamp = (id: string) => OFFICIAL_173_CHAMPIONS.find((c) => c.id === id)!;
  const yasuo = findChamp('Yasuo');
  const allySynergyPartner = OFFICIAL_173_CHAMPIONS.find(
    (c) => c.id !== 'Yasuo' && evaluateChampionRelation(c, yasuo, 'ALLY').type === 'SYNERGY'
  )!;
  const denialPartner = OFFICIAL_173_CHAMPIONS.find((c) => {
    const rel = evaluateChampionRelation(c, yasuo, {
      relationshipType: 'ALLY',
      roleA: undefined,
      roleB: 'MID',
      sideA: 'RED',
      sideB: 'RED',
    });
    return rel.type === 'SYNERGY' && rel.intensity >= 3;
  })!;

  const jinx = findChamp('Jinx');
  const protectionThreat = OFFICIAL_173_CHAMPIONS.find((c) => {
    const rel = evaluateChampionRelation(c, jinx, {
      relationshipType: 'ENEMY',
      roleA: undefined,
      roleB: 'ADC',
      sideA: 'RED',
      sideB: 'BLUE',
    });
    return rel.type === 'COUNTER' && (rel.category === 'MATCHUP' || rel.category === 'THREAT');
  })!;

  // 1. Draft null
  await act(async () => {
    root.render(React.createElement(Harness, { draft: null, showSynergyOverlay: true }));
  });
  ok(latest!.teammateIds.length === 0, 'Con draft null, teammateIds es vacío');
  ok(Object.keys(latest!.gridChampSynergies).length === 0, 'Con draft null, gridChampSynergies es vacío');
  ok(latest!.getBanRelations('Yasuo', 'BLUE').length === 0, 'Con draft null, getBanRelations retorna []');

  // 2. Draft BLUE con Yasuo + Jinx y RED con Yasuo, overlay desactivado
  const blueDraft = makeDraft({ MID: 'Yasuo', ADC: 'Jinx' }, { MID: 'Yasuo' }, 'BLUE');
  await act(async () => {
    root.render(React.createElement(Harness, { draft: blueDraft, showSynergyOverlay: false }));
  });
  ok(
    latest!.teammateIds.join(',') === 'Yasuo,Jinx',
    'teammateIds refleja únicamente picks del lado del jugador (BLUE)'
  );
  ok(
    Object.keys(latest!.gridChampSynergies).length === 0,
    'Con showSynergyOverlay=false, gridChampSynergies permanece vacío'
  );

  // 3. Overlay activado + teammateIds al cambiar a RED
  await act(async () => {
    root.render(React.createElement(Harness, { draft: blueDraft, showSynergyOverlay: true }));
  });
  const partnerEntries = latest!.gridChampSynergies[allySynergyPartner.id] || [];
  ok(
    partnerEntries.some((entry) => entry.teammate.id === 'Yasuo' && entry.intensity > 0 && entry.description.length > 0),
    `gridChampSynergies detecta sinergia real (${allySynergyPartner.id} + Yasuo)`
  );

  // 4. getBanRelations PROTECTION y DENIAL
  const protImpacts = latest!.getBanRelations(protectionThreat.id, 'BLUE');
  ok(
    protImpacts.some((imp) => imp.impactType === 'PROTECTION' && imp.champ.id === 'Jinx'),
    `getBanRelations identifica ban de PROTECTION (${protectionThreat.id} protege a Jinx)`
  );

  const denialImpacts = latest!.getBanRelations(denialPartner.id, 'BLUE');
  ok(
    denialImpacts.some((imp) => imp.impactType === 'DENIAL' && imp.champ.id === 'Yasuo'),
    `getBanRelations identifica ban de DENIAL (${denialPartner.id} deniega combo con Yasuo)`
  );
  ok(latest!.getBanRelations('NoExisteChamp', 'BLUE').length === 0, 'Campeón inexistente en ban retorna []');

  // 5. Cambio de lado a RED cambia teammateIds
  const redDraft = makeDraft({ TOP: 'Ornn' }, { JUNGLE: 'Sejuani', SUPPORT: 'Nautilus' }, 'RED');
  await act(async () => {
    root.render(React.createElement(Harness, { draft: redDraft, showSynergyOverlay: false }));
  });
  ok(
    latest!.teammateIds.join(',') === 'Sejuani,Nautilus',
    'Al cambiar playerSide a RED, teammateIds cambia a los picks rojos'
  );

  await act(async () => {
    root.unmount();
  });
}

run()
  .catch((err: unknown) => {
    console.error(err);
    ok(false, `test_use_draft_relations sin excepciones: ${err instanceof Error ? err.message : String(err)}`);
  })
  .finally(() => {
    console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas pasaron');
    process.exit(failed ? 1 : 0);
  });
