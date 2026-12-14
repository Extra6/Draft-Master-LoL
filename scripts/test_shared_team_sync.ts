import assert from 'node:assert/strict';
import { createInitialWorkspaceState, createBlankTeamProfile } from '../src/teamPrep/storage';
import { applySharedPack, buildSharedPack, linkLocalTeamToShared, sharedLocalId, unlinkSharedTeam } from '../src/teamPrep/sharedTeamSync';
import type { SeriesPrep, TeamPrepWorkspaceState } from '../src/teamPrep/types';

const mkSeries = (id: string, own: string, rival: string): SeriesPrep => ({ id, title: id, ownTeamId: own, rivalTeamId: rival, bestOf: 3, mode: 'STANDARD', scoutingSummary: '', games: [], updatedAt: 't' });

// Ana tiene un equipo local con una serie y un rival; lo comparte
let a: TeamPrepWorkspaceState = createInitialWorkspaceState();
const own = createBlankTeamProfile({ name: 'Los Pibes', tag: 'LP', sideType: 'OWN', region: 'LA2' });
const rival = createBlankTeamProfile({ name: 'Rival', tag: 'RV', sideType: 'RIVAL', region: 'LA2' });
a = { ...a, teams: [own, rival], activeOwnTeamId: own.id, series: [mkSeries('s1', own.id, rival.id)], calendar: [{ id: 'c1', title: 'Scrim', type: 'Scrim', date: '2026-12-20' }] };
a.teams[0].roster[0].displayName = 'Ana';
const linked = linkLocalTeamToShared(a, own.id, 'abc', 'Owner', 1);
const localId = sharedLocalId('abc');
assert.equal(linked.activeOwnTeamId, localId);
assert.equal(linked.series[0].ownTeamId, localId);
const pack = buildSharedPack(linked, localId)!;
assert.equal(pack.series.length, 1); assert.equal(pack.rivals.length, 1); assert.equal(pack.calendar.length, 1);

// Beto entra con un workspace propio: recibe lo compartido sin perder lo privado
let b: TeamPrepWorkspaceState = createInitialWorkspaceState();
const privateTeam = createBlankTeamProfile({ name: 'Privado', tag: 'PV', sideType: 'OWN', region: 'LA1' });
b = { ...b, teams: [privateTeam], activeOwnTeamId: privateTeam.id, series: [mkSeries('sp', privateTeam.id, 'x')] };
b = applySharedPack(b, 'abc', { name: 'Los Pibes', tag: 'LP', region: 'LA2', revision: 3, role: 'Analyst' }, pack);
const shared = b.teams.find((t) => t.id === localId)!;
assert.equal(shared.sharedTeamId, 'abc'); assert.equal(shared.sharedRevision, 3); assert.equal(shared.sharedRole, 'Analyst');
assert.equal(shared.roster.find((p) => p.position === 'TOP')?.displayName, 'Ana');
assert.ok(b.teams.some((t) => t.id === privateTeam.id), 'el equipo privado se conserva');
assert.ok(b.series.some((s) => s.id === 'sp') && b.series.some((s) => s.id === 's1'));
assert.equal(buildSharedPack(b, localId)!.series.length, 1, 'el paquete no incluye series privadas');

// Una serie borrada por otro miembro desaparece al aplicar la nueva revisión
const packNoSeries = { ...pack, series: [], calendar: [] };
b = applySharedPack(b, 'abc', { name: 'Los Pibes', tag: 'LP', region: 'LA2', revision: 4, role: 'Analyst' }, packNoSeries);
assert.ok(!b.series.some((s) => s.id === 's1') && b.series.some((s) => s.id === 'sp'));
assert.equal(b.calendar.length, 0);

// Salir deja copia local sin vínculo
b = unlinkSharedTeam(b, 'abc');
assert.equal(b.teams.find((t) => t.id === localId)!.sharedTeamId, undefined);
console.log('PASS  sincronización de equipo compartido (paquete, aplicar, desvincular)');
