import assert from 'node:assert/strict';
import { demoRiotMatch } from '../src/companion/demoRiotMatch';
import { toHistoryEntry } from '../src/companion/historyStore';
import { analyzePostGame } from '../src/companion/postGame';
import {
  adjacentVodMoment,
  countVodFilters,
  extractVodMoments,
  filterVodMoments,
  isMajorItem,
  type VodItemMeta,
} from '../src/vod/vodMoments';
import { addNote } from '../src/vod/vodReview';

const baseMatch = demoRiotMatch();
// Añadir una asistencia explícita del jugador propio (participantId = 1) y un Barón para cubrir todos los filtros.
const enrichedMatch = {
  ...baseMatch,
  detail: baseMatch.detail
    ? {
        ...baseMatch.detail,
        kills: [
          ...baseMatch.detail.kills,
          { timestampMs: 22 * 60_000, killerId: 3, victimId: 9, assistingIds: [baseMatch.myParticipantId] },
        ],
      }
    : null,
  timeline: baseMatch.timeline
    ? {
        ...baseMatch.timeline,
        events: [
          ...baseMatch.timeline.events,
          {
            type: 'ELITE_MONSTER_KILL' as const,
            timestampMs: 29 * 60_000,
            monsterType: 'BARON_NASHOR' as const,
            killerTeamId: 100 as const,
            killerId: 2,
            assistingIds: [1, 3],
          },
        ],
      }
    : null,
};

const analysis = analyzePostGame(enrichedMatch);
const entry = toHistoryEntry(enrichedMatch, analysis);
const notes = addNote([], 720, 'MACRO', 'Rotar al dragón', 'n1');

const itemCatalog = new Map<number, VodItemMeta>([
  [1055, { name: "Doran's Blade", goldTotal: 450, into: [] }],
  [1037, { name: 'Pickaxe', goldTotal: 875, into: ['3031'] }],
  [3006, { name: "Berserker's Greaves", goldTotal: 1100, into: [] }],
  [3072, { name: 'Bloodthirster', goldTotal: 3400, into: [] }],
  [6676, { name: 'The Collector', goldTotal: 3000, into: [] }],
]);

assert.equal(isMajorItem(itemCatalog.get(1055)), false);
assert.equal(isMajorItem(itemCatalog.get(1037)), false);
assert.equal(isMajorItem(itemCatalog.get(3072)), true);

const moments = extractVodMoments({
  entry,
  match: enrichedMatch,
  notes,
  items: itemCatalog,
  analysis,
});

// 1. Orden cronológico estricto
assert.ok(moments.length >= 10, 'debe extraer kills, muertes, asistencias, objetivos, ítems y notas');
for (let i = 1; i < moments.length; i++) {
  assert.ok(moments[i - 1].sec <= moments[i].sec, `orden cronológico roto en índice ${i}`);
}

// 2. Presencia de todos los tipos y datos de impacto/campeón
assert.ok(moments.some((m) => m.kind === 'KILL' && m.actorChamp === 'Draven' && m.targetChamp));
assert.ok(moments.some((m) => m.kind === 'COSTLY_DEATH' && m.costly && m.impactText));
assert.ok(moments.some((m) => m.kind === 'ASSIST' && m.assistingChamps?.includes('Draven')));
assert.ok(moments.some((m) => m.kind === 'TOWER'));
assert.ok(moments.some((m) => m.kind === 'ELITE' && m.eliteKind === 'DRAGON'));
assert.ok(moments.some((m) => m.kind === 'ELITE' && m.eliteKind === 'BARON_NASHOR'));
const purchases = moments.filter((m) => m.kind === 'PURCHASE');
assert.ok(purchases.length >= 2, 'debe incluir compras de ítems grandes');
assert.ok(purchases.every((p) => p.itemId === 3072 || p.itemId === 6676), 'no debe incluir ítems chicos o componentes');
assert.ok(moments.some((m) => m.kind === 'NOTE' && m.label.includes('Rotar al dragón')));

// 3. Filtros por tipo y conteos consistentes
const counts = countVodFilters(moments);
assert.equal(
  counts.DEATHS + counts.KILLS + counts.OBJECTIVES + counts.ITEMS + counts.NOTES,
  counts.ALL,
  'las categorías de filtro deben particionar exactamente todos los momentos',
);
assert.deepEqual(filterVodMoments(moments, 'ALL'), moments);
assert.ok(filterVodMoments(moments, 'DEATHS').every((m) => m.kind === 'DEATH' || m.kind === 'COSTLY_DEATH' || m.kind === 'MISTAKE'));
assert.ok(filterVodMoments(moments, 'KILLS').every((m) => m.kind === 'KILL' || m.kind === 'ASSIST'));
assert.ok(filterVodMoments(moments, 'OBJECTIVES').every((m) => m.kind === 'TOWER' || m.kind === 'ELITE'));
assert.ok(filterVodMoments(moments, 'ITEMS').every((m) => m.kind === 'PURCHASE'));
assert.ok(filterVodMoments(moments, 'NOTES').every((m) => m.kind === 'NOTE'));

// 4. Navegación anterior / siguiente (atajos , y .)
const first = adjacentVodMoment(moments, 0, 1, null);
assert.equal(first?.id, moments[0].id);
const second = adjacentVodMoment(moments, first!.sec, 1, first!.id);
assert.equal(second?.id, moments[1].id);
const backToFirst = adjacentVodMoment(moments, second!.sec, -1, second!.id);
assert.equal(backToFirst?.id, moments[0].id);

// 5. Fallback sin PostGameMatchInput (solo HistoryEntry compacto + notas)
const compactMoments = extractVodMoments({ entry, match: null, notes });
assert.ok(compactMoments.some((m) => m.kind === 'DEATH' || m.kind === 'COSTLY_DEATH'));
assert.ok(compactMoments.some((m) => m.kind === 'NOTE' && m.label.includes('Rotar al dragón')));

console.log('vodMoments tests passed');
