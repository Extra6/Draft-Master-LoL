/**
 * Snapshot dorado del motor: valores de referencia sobre drafts fijos (semilla fija, ladder APAGADO para no depender
 * de la meta semanal). Detecta cambios involuntarios de comportamiento al refactorizar (p. ej. al partir archivos del motor).
 *
 *   npx tsx scripts/test_engine_golden.ts            → compara contra scripts/fixtures/engine_golden.json
 *   npx tsx scripts/test_engine_golden.ts --update   → regenera la referencia (SOLO tras un cambio de motor intencional y revisado)
 */
process.env.DM_DISABLE_LADDER = '1';
import fs from 'node:fs';

const FILE = 'scripts/fixtures/engine_golden.json';
const update = process.argv.includes('--update');
const { applyAction, availableChampions, getActiveTurn, resolveRoster, openRolesOf } = await import('../src/engines/decision/draftModel');
const { realizedValue } = await import('../src/engines/decision/evaluator');
const { recommendDecision } = await import('../src/engines/decision');
type DraftState = import('../src/types').DraftState;
type Role = import('../src/types').Role;

let seed = 20261203;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const roster = resolveRoster();
const empty = (): DraftState => ({
  bluePicks: ROLES.map((role) => ({ championId: null, role, isAssigned: false })),
  redPicks: ROLES.map((role) => ({ championId: null, role, isAssigned: false })),
  blueBans: [], redBans: [], turnIndex: 0, playerSide: 'BLUE',
} as DraftState);
const r3 = (x: number) => Math.round(x * 1000) / 1000;

function randomDraft(stopAt: number): DraftState {
  let d = empty();
  for (let t = 0; t < stopAt; t++) {
    const turn = getActiveTurn(d);
    if (!turn) break;
    const c = pick(availableChampions(d, roster));
    const next = turn.type === 'BAN'
      ? applyAction(d, { kind: 'BAN', side: turn.side, championId: c.id })
      : applyAction(d, { kind: 'PICK', side: turn.side, championId: c.id, role: pick(openRolesOf(d, turn.side)) });
    if (!next) break;
    d = next;
  }
  return d;
}

const current: Record<string, unknown> = {};
for (let i = 0; i < 300; i++) {
  const d = randomDraft(20); // drafts completos (10 bans + 10 picks)
  const rv = realizedValue(d, 'BLUE');
  current[`full_${i}`] = { overall: r3(rv.overall), lane: r3(rv.lane), comp: r3(rv.comp) };
}
for (let i = 0; i < 60; i++) {
  const d = randomDraft(4 + Math.floor(rnd() * 14));
  const turn = getActiveTurn(d);
  if (!turn) continue;
  try {
    const rep = recommendDecision(d, roster, { overrides: { timeLimitMs: 0 } });
    current[`rec_${i}`] = { turn: d.turnIndex, best: rep.best?.championName ?? null, value: r3(rep.best?.searchValue ?? 0), cur: r3(rep.currentValue.overall) };
  } catch (e) { current[`rec_${i}`] = { turn: d.turnIndex, error: String((e as Error).message).slice(0, 60) }; }
}

if (update || !fs.existsSync(FILE)) {
  fs.mkdirSync('scripts/fixtures', { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(current, null, 0) + '\n');
  console.log(`Referencia ${update ? 'regenerada' : 'creada'}: ${Object.keys(current).length} casos → ${FILE}`);
  process.exit(0);
}
const ref = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const diffs: string[] = [];
for (const k of Object.keys(ref)) if (JSON.stringify(ref[k]) !== JSON.stringify(current[k])) diffs.push(`${k}: esperado ${JSON.stringify(ref[k])} · actual ${JSON.stringify(current[k])}`);
if (diffs.length) {
  console.error(`❌ El motor cambió en ${diffs.length}/${Object.keys(ref).length} casos (ejemplos):\n  ` + diffs.slice(0, 8).join('\n  '));
  console.error('Si el cambio es intencional y revisado: npx tsx scripts/test_engine_golden.ts --update');
  process.exit(1);
}
console.log(`✅ Snapshot del motor idéntico (${Object.keys(ref).length} casos)`);
