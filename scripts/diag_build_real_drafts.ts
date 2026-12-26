/**
 * Auditoría del build principal con DRAFTS REALES (ladderDrafts.json, 400 partidas Diamante 4+; picks en orden TOP,JG,MID,ADC,SUP).
 * Mide: tasa de adaptada como principal, cuántos ítems cambia, de qué tipo es la evidencia de cada sustitución
 * (necesidad del kit rival vs ventaja medida en el ladder) y estabilidad ante un cambio pequeño de contexto (un rival distinto).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseItemJson } from '../src/builds/itemCatalog';
import { getLadderBuild } from '../src/builds/ladderBuilds';
import { recommendBuilds, teamProfile } from '../src/builds/draftBuildReasoner';
import { ladderItemAdjustments, ladderVs, loadLadderRelations } from '../src/utils/ladderRelations';
import type { Role } from '../src/types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const raw = JSON.parse(fs.readFileSync(path.resolve('public/data/item.fallback.json'), 'utf8'));
const CAT = parseItemJson(String(raw.version ?? '16.24.1'), raw);
const drafts: { b: string[]; r: string[] }[] = JSON.parse(fs.readFileSync('src/data/ladderDrafts.json', 'utf8')).drafts;
const mix = (p: ReturnType<typeof teamProfile>): 'AP' | 'AD' | 'MIX' => (p.ap >= 0.65 ? 'AP' : p.ad >= 0.65 ? 'AD' : 'MIX');

function run(champ: string, role: Role, allies: string[], enemies: string[]) {
  const b = getLadderBuild(champ, role); if (!b || b.n < 150) return null;
  const ap = teamProfile(allies), en = teamProfile(enemies);
  let laneOpp: string | undefined; let best = 0;
  for (const e of enemies) { const s = ladderVs(champ, role, e, role); if (s && s.raw >= 8 && s.raw > best) { best = s.raw; laneOpp = e; } }
  const adj = ladderItemAdjustments(champ, role, { enemies, allies, laneOpponent: laneOpp, enemyMix: mix(en), allyMix: mix(ap) }).filter((a) => a.ctx.raw >= 15);
  return recommendBuilds(b, CAT, champ, enemies, { adjustments: adj.map((a) => ({ key: a.key, label: a.label, up: a.up, down: a.down, raw: a.ctx.raw })) });
}
const sig = (o: { items: { id: number }[] }) => new Set(o.items.map((i) => i.id));
const jac = (a: Set<number>, c: Set<number>) => { let i = 0; for (const x of a) if (c.has(x)) i++; return i / (a.size + c.size - i || 1); };

const LIMIT = Number(process.env.DRAFT_LIMIT ?? drafts.length);
(async () => {
  await loadLadderRelations();
  let n = 0, adaptedFirst = 0, swapHist: Record<number, number> = {}, onlyNeed = 0, anyLift = 0, noOpts = 0;
  const stab: number[] = [];
  for (const d of drafts.slice(0, LIMIT)) for (const side of [[d.b, d.r], [d.r, d.b]] as const) {
    const [mine, theirs] = side;
    for (let i = 0; i < 5; i++) {
      const opts = run(mine[i], ROLES[i], mine, theirs);
      if (!opts) { noOpts++; continue; }
      if (!opts.length) continue;
      n++;
      const std = opts.find((o) => o.key === 'standard')!; const first = opts[0];
      if (first.key === 'adapted') {
        adaptedFirst++;
        const stdIds = sig(std);
        const swapped = first.items.filter((x) => !stdIds.has(x.id));
        swapHist[swapped.length] = (swapHist[swapped.length] ?? 0) + 1;
        const lift = swapped.some((x) => x.why.some((w) => w.code === 'ctxLift'));
        if (lift) anyLift++; else onlyNeed++;
      }
      // Estabilidad: cambiar UN rival (no el de línea) por otro campeón real del mismo draft rival-opuesto.
      const alt = theirs.slice(); const j = (i + 2) % 5; alt[j] = mine[(i + 3) % 5];
      const o2 = run(mine[i], ROLES[i], mine, alt);
      if (o2?.length) stab.push(jac(sig(first), sig(o2[0])));
    }
  }
  const mean = stab.reduce((a, c) => a + c, 0) / (stab.length || 1);
  const res = { adaptadaPrincipal: adaptedFirst / n, estabilidad: mean };
  if (process.env.ASSERT) { assert.ok(res.adaptadaPrincipal > 0.05 && res.adaptadaPrincipal < 0.5, `adaptada principal fuera de rango: ${res.adaptadaPrincipal}`); assert.ok(res.estabilidad >= 0.85, `estabilidad baja: ${res.estabilidad}`); console.log('test_build_real_drafts OK', JSON.stringify(res)); return; }
  console.log(JSON.stringify({ jugadoresConBuild: n, sinDatos: noOpts, adaptadaPrincipal: +(adaptedFirst / n).toFixed(3), itemsCambiados: swapHist,
    sustitucionesConVentajaLadder: anyLift, sustitucionesSoloPorNecesidadDelKit: onlyNeed,
    estabilidadJaccardCambiandoUnRival: +mean.toFixed(3), pctIdenticoTrasCambioMenor: +(stab.filter((x) => x === 1).length / stab.length).toFixed(3) }, null, 1));
})();
