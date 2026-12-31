/**
 * Validación TEMPORAL a nivel agregado (desarrollo, no sellada) de la contracción competitiva.
 * Predice el winrate observado en el parche más nuevo (26.24) de cada campeón×rol a partir SOLO de los parches anteriores
 * (26.22+26.23) y compara el error cuadrático ponderado de distintos K. Usa los conteos por parche de `ladderBuilds.json`.
 * Límites: el parche objetivo ya está incluido en los agregados de producción (no es el holdout sellado ni evidencia
 * fuera de muestra del sistema completo); el objetivo es ruidoso (binomial) pero ese ruido es igual para todos los predictores.
 * Uso: npx tsx scripts/validate_shrinkage_temporal.ts
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { estimateRoleShrinkage } from '../src/recommend/shrinkage';
import type { Role } from '../src/types';
import { usageDelta } from '../src/recommend/viability';
const builds = JSON.parse(fs.readFileSync('src/data/ladderBuilds.json', 'utf8')).builds as Record<string, { patches: Record<string, [number, number]> }>;
const metaChamps = JSON.parse(fs.readFileSync('src/data/ladderMeta.json', 'utf8')).champions as Record<string, { n: number; roles?: Record<string, number> }>;
const rows: { own: number; key: string; role: string; nOld: number; wOld: number; nNew: number; wNew: number }[] = [];
const patchKeys = new Set<string>();
for (const [key, b] of Object.entries(builds)) {
  const p = b.patches ?? {}; Object.keys(p).forEach((k) => patchKeys.add(k));
  const ks = Object.keys(p).sort(); if (ks.length < 2) continue;
  const last = ks[ks.length - 1]; let nOld = 0, wOld = 0;
  for (const k of ks.slice(0, -1)) { nOld += p[k][0]; wOld += p[k][1]; }
  rows.push({ own: ((metaChamps[key.split('|')[0]]?.roles?.[key.split('|')[1]] ?? 0) / (metaChamps[key.split('|')[0]]?.n || 1)), key, role: key.split('|')[1], nOld, wOld, nNew: p[last][0], wNew: p[last][1] });
}
const usable = rows.filter((r) => r.nOld >= 1 && r.nNew >= 30);
const mse = (pred: (r: (typeof rows)[number]) => number, sel = usable) => { let s = 0, W = 0; for (const r of sel) { const e = pred(r) - r.wNew / r.nNew; s += r.nNew * e * e; W += r.nNew; } return s / W; };
console.log(`parches: ${[...patchKeys].sort().join(',')} · filas utilizables: ${usable.length} (objetivo: último parche, predictor: parches previos)`);
const base = mse(() => 0.5);
const out: Record<string, number> = { 'constante 0,5': base };
for (const K of [0, 50, 140, 300, 600, 975, 1500, 3000]) out[`K=${K}`] = mse((r) => (r.wOld + 0.5 * K) / (r.nOld + K));
const best = Object.entries(out).filter(([k]) => k.startsWith('K=')).sort((a, b) => a[1] - b[1])[0];
console.log('MSE ponderado (×1e4):'); for (const [k, v] of Object.entries(out)) console.log(`  ${k.padEnd(14)} ${(v * 1e4).toFixed(3)}${k === best[0] ? '  <= mejor K' : ''}`);
// por rol
for (const role of ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT']) {
  const sel = usable.filter((r) => r.role === role); if (sel.length < 15) continue;
  const res = [0, 140, 300, 600, 975, 1500, 3000].map((K) => [K, mse((r) => (r.wOld + 0.5 * K) / (r.nOld + K), sel)] as const);
  const b = res.slice().sort((a, c) => a[1] - c[1])[0];
  console.log(`  ${role.padEnd(8)} n=${sel.length} mejor K=${b[0]} (MSE ${(b[1] * 1e4).toFixed(2)}; K=140: ${(res[1][1] * 1e4).toFixed(2)}; K=975: ${(res[4][1] * 1e4).toFixed(2)}; crudo: ${(res[0][1] * 1e4).toFixed(2)})`);
}
// muestras chicas del período previo: ¿el winrate alto se mantiene?
const small = usable.filter((r) => r.nOld < 150 && r.nOld >= 20 && r.wOld / r.nOld > 0.55);
if (small.length >= 10) { const a = small.reduce((s, r) => s + r.nNew * (r.wNew / r.nNew), 0) / small.reduce((s, r) => s + r.nNew, 0); const o = small.reduce((s, r) => s + r.nOld * (r.wOld / r.nOld), 0) / small.reduce((s, r) => s + r.nOld, 0); console.log(`muestras chicas (20–150 partidas previas) con WR previo >55 %: ${small.length} pares · WR previo ${(o * 100).toFixed(1)} % → siguiente parche ${(a * 100).toFixed(1)} %`); }

// K empírico-Bayes estimado SOLO con los parches previos (sin ver el objetivo) y evaluado en el parche nuevo.
const oldRows = rows.map((r) => ({ championId: r.key.split('|')[0], role: r.role as Role, games: r.nOld, wins: r.wOld }));
const kByRole = new Map((['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as Role[]).map((role) => [role, estimateRoleShrinkage(oldRows, role).kappa]));
const mseEB = mse((r) => { const K = kByRole.get(r.role as Role) ?? 140; return (r.wOld + 0.5 * K) / (r.nOld + K); });
console.log(`EB por rol (solo parches previos): K=${[...kByRole].map(([r, k]) => `${r}:${Math.round(k)}`).join(' ')} · MSE ${(mseEB * 1e4).toFixed(3)}`);
const mseEBU = mse((r) => { const K = kByRole.get(r.role as Role) ?? 140; return (r.wOld + (0.5 - usageDelta(r.own)) * K) / (r.nOld + K); });
console.log(`EB + prior de uso fuera de rol (δ(own)): MSE ${(mseEBU * 1e4).toFixed(3)} (ajustada con validación cruzada por campeones; parches 26.22–26.24, no es el holdout sellado)`);
for (const [lo, hi] of [[0, 0.02], [0.02, 0.05], [0.05, 0.1], [0.1, 1.01]]) {
  const sel = usable.filter((r) => r.own >= lo && r.own < hi);
  const res = (f: (r: (typeof rows)[number]) => number) => sel.reduce((t, r) => t + r.nNew * (r.wNew / r.nNew - f(r)), 0) / sel.reduce((t, r) => t + r.nNew, 0) * 100;
  console.log(`  own ${lo}–${hi}: residual sin prior ${res((r) => { const K = kByRole.get(r.role as Role) ?? 140; return (r.wOld + 0.5 * K) / (r.nOld + K); }).toFixed(2)} pp · con prior ${res((r) => { const K = kByRole.get(r.role as Role) ?? 140; return (r.wOld + (0.5 - usageDelta(r.own)) * K) / (r.nOld + K); }).toFixed(2)} pp (${sel.length} pares)`);
}
if (process.argv.includes('--assert')) {
  assert.ok(mseEBU < mseEB, 'la prior de uso fuera de rol debe mejorar el error fuera de tiempo');
  assert.ok(mseEB < out['K=0'], 'EB debe mejorar al winrate crudo fuera de tiempo');
  assert.ok(mseEB < out['K=140'], 'EB debe mejorar a la contracción heredada K=140 fuera de tiempo');
  assert.ok(mseEB < base, 'EB debe mejorar a la constante 0,5');
  console.log('ASSERT OK: el K empírico-Bayes estimado con parches previos supera fuera de tiempo al crudo, a K=140 y a 0,5.');
}
