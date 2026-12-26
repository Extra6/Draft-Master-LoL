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
  const stab: number[] = []; const perDraft: { st: number[]; ad: number[] }[] = [];
  let sd = 99; const rnd = () => (sd = (sd * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const pool = [...new Set(drafts.flatMap((d) => [...d.b, ...d.r]))];
  for (const d of drafts.slice(0, LIMIT)) { const pd = { st: [] as number[], ad: [] as number[] }; perDraft.push(pd); for (const side of [[d.b, d.r], [d.r, d.b]] as const) {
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
      // Mismo draft, cambia EXACTAMENTE un rival (no el de la misma línea) por un campeón real que no está en el draft; semilla fija.
      const alt = theirs.slice(); const j = (i + 1 + Math.floor(rnd() * 4)) % 5;
      let rep = pool[Math.floor(rnd() * pool.length)]; while ([...mine, ...theirs].includes(rep)) rep = pool[Math.floor(rnd() * pool.length)];
      alt[j] = rep;
      const o2 = run(mine[i], ROLES[i], mine, alt);
      if (o2?.length) { const v = jac(sig(first), sig(o2[0])); stab.push(v); pd.st.push(v); }
      pd.ad.push(first.key === 'adapted' ? 1 : 0);
    }
  } }
  const mean = stab.reduce((a, c) => a + c, 0) / (stab.length || 1);
  // IC95 bootstrap por PARTIDA (los 10 jugadores de un draft no son independientes).
  const boot = (f: (d: { st: number[]; ad: number[] }) => number[]) => { const m: number[] = []; for (let r = 0; r < 600; r++) { let t = 0, c = 0; for (let k = 0; k < perDraft.length; k++) { const v = f(perDraft[Math.floor(rnd() * perDraft.length)]); for (const x of v) { t += x; c++; } } m.push(t / (c || 1)); } m.sort((a, b) => a - b); return [+m[15].toFixed(3), +m[584].toFixed(3)]; };
  const ciStab = boot((d) => d.st), ciAd = boot((d) => d.ad);
  const res = { adaptadaPrincipal: adaptedFirst / n, estabilidad: mean };
  if (process.env.ASSERT) { assert.ok(res.adaptadaPrincipal > 0.05 && res.adaptadaPrincipal < 0.5, `adaptada principal fuera de rango: ${res.adaptadaPrincipal}`); assert.ok(res.estabilidad >= 0.85, `estabilidad baja: ${res.estabilidad}`); console.log('test_build_real_drafts OK', JSON.stringify(res)); return; }
  console.log(JSON.stringify({ jugadoresConBuild: n, sinDatos: noOpts, adaptadaPrincipal: +(adaptedFirst / n).toFixed(3), itemsCambiados: swapHist,
    sustitucionesConVentajaLadder: anyLift, sustitucionesSoloPorNecesidadDelKit: onlyNeed,
    estabilidadJaccardCambiandoUnRival: +mean.toFixed(3), ic95Estabilidad: ciStab, ic95AdaptadaPrincipal: ciAd, metrica: 'Jaccard a nivel de ítems del build principal; un rival no-línea sustituido por campeón real ausente del draft, semilla fija', pctIdenticoTrasCambioMenor: +(stab.filter((x) => x === 1).length / stab.length).toFixed(3) }, null, 1));
})();
