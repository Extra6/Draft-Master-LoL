/** Artefacto BT: el cargador es inocuo sin archivo, y entrenar→empaquetar→cargar→consultar funciona. */
import fs from 'node:fs';
import type { EvalDraftEntry } from '../src/research/recommenderEval';
import { trainBradleyTerrySelectLambda } from '../src/research/bradleyTerry';
import { btBetaOf, getBtArtifact, packBtArtifact, setBtArtifact } from '../src/utils/btArtifact';
import { loadBtArtifactOnce } from '../src/utils/btArtifactLoader';

import { EVAL_ROLES as ROLES } from '../src/research/recommenderEval';
let fails = 0;
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++; };

loadBtArtifactOnce(); // en node no hay import.meta.glob: no debe lanzar
const hadFile = fs.existsSync('src/data/btArtifact.json');
check(hadFile || getBtArtifact() === null, 'sin artefacto en disco (o fuera de Vite) no hay artefacto activo');

const raw = JSON.parse(fs.readFileSync('src/data/ladderDrafts.json', 'utf8')) as { drafts: Array<{ b: string[]; r: string[]; w: 'B' | 'R'; t?: number }> };
const entries: EvalDraftEntry[] = raw.drafts.slice(0, 300).map((d, i) => ({
  id: `d${i}`,
  blue: ROLES.map((role, k) => ({ championId: d.b[k], role })),
  red: ROLES.map((role, k) => ({ championId: d.r[k], role })),
  blueBans: [], redBans: [], blueWon: d.w === 'B', timestampMs: d.t ?? i, patch: 'x', support: 0,
}));
const bt = trainBradleyTerrySelectLambda(entries, [20, 80], {});
const art = packBtArtifact({
  meta: { trainedAt: 'test', trainMatches: entries.length, recencyHalfLifeDays: 0, lamChamp: bt.model.lambda, lamPair: null, gamma: bt.model.gamma },
  beta: bt.model.beta,
  maxPairs: 10,
});
setBtArtifact(art);
const c = entries[0].blue[0];
const v = btBetaOf(c.championId, c.role);
check(v !== null && Number.isFinite(v as number), `btBetaOf devuelve un número finito para ${c.championId}`);
setBtArtifact(null);
check(btBetaOf(c.championId, c.role) === null, 'sin artefacto btBetaOf devuelve null');
console.log(fails ? `${fails} FALLAS` : 'OK');
process.exit(fails ? 1 : 0);
