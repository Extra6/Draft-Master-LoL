/**
 * Matriz campeón×rol (173 × 5 = hasta 865 combinaciones) con viabilidad, convencionalidad, evidencia, confianza, posición y
 * penalizaciones con su motivo. Determinista (sin marcas de tiempo): docs/research/champion_role_matrix.{json,csv}.
 * Uso: npx tsx scripts/champion_role_matrix.ts [--check]   (--check falla si los archivos versionados no coinciden)
 */
import fs from 'node:fs';
import type { Role } from '../src/types';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { createViabilityShrinkageEstimator } from '../src/recommend/viabilityEstimator';
import { ladderEvidenceRows, ladderEvidenceSource } from '../src/recommend/ladderEvidence';
import { rankRecommendations } from '../src/recommend/orchestrator';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const rows = ladderEvidenceRows();
const est = createViabilityShrinkageEstimator({ rows });
const ids = OFFICIAL_173_CHAMPIONS.map((c) => c.id);
const meta = JSON.parse(fs.readFileSync('src/data/ladderMeta.json', 'utf8')).meta;
const roleTotals: Record<string, number> = {};
for (const r of rows) roleTotals[r.role] = (roleTotals[r.role] ?? 0) + r.games;
const confidence = (w: number | null) => (w === null ? 'sin-datos' : w >= 0.7 ? 'alta' : w >= 0.35 ? 'media' : 'baja');
import { getLadderBuild } from '../src/builds/ladderBuilds';
/** Señales mecánicas OBSERVABLES (derivadas de datos, sin tabla manual): hechizos de invocador en las builds reales de ese rol. */
const mech = (id: string, role: Role) => {
  const b = getLadderBuild(id, role); if (!b) return { observedBuild: false, smiteShare: null as number | null, mechanical: 'NO_BUILD_EVIDENCE' };
  const tot = b.spells.reduce((t, x) => t + x.n, 0); if (tot <= 0) return { observedBuild: true, smiteShare: null, mechanical: 'NO_SPELL_EVIDENCE' };
  const sm = b.spells.filter((x) => x.ids.includes(11)).reduce((t, x) => t + x.n, 0) / tot;
  const flag = role === 'JUNGLE' ? (sm < 0.5 ? 'JUNGLE_WITHOUT_SMITE_MOSTLY' : 'JUNGLE_WITH_SMITE') : sm >= 0.3 ? 'SMITE_OUTSIDE_JUNGLE' : 'LANE_SPELLS';
  return { observedBuild: true, smiteShare: +sm.toFixed(3), mechanical: flag };
};
const out: Record<string, unknown>[] = [];
for (const role of ROLES) {
  const ranked = rankRecommendations({ view: 'competitive', role, candidateIds: ids, evidence: ladderEvidenceSource, estimator: est });
  for (const it of ranked) {
    const e = it.estimate; const v = e.viability; const ev = ladderEvidenceSource.roleEvidence(it.championId, role);
    out.push({
      championId: it.championId, role, position: e.state === 'ESTIMATED' ? it.position : null, state: e.state,
      games: ev ? Math.round(ev.games * 10) / 10 : null, rawWinrate: ev && ev.games > 0 ? +(ev.wins / ev.games).toFixed(4) : null,
      estimate: e.mean === null ? null : +e.mean.toFixed(4), volumeBand: e.band, rolePickRate: ev ? +(ev.games / roleTotals[role] * 100).toFixed(3) : null,
      ...mech(it.championId, role),
      ownShare: v?.ownShare == null ? null : +v.ownShare.toFixed(4), convention: v?.convention ?? 'UNKNOWN', structuralViability: v ? +v.structuralFactor.toFixed(2) : null,
      confidence: confidence(v?.dataWeight ?? null), dataWeight: v?.dataWeight == null ? null : +v.dataWeight.toFixed(3),
      penaltyCodes: (v?.penalties ?? []).map((p) => p.code).join('|'), priorShiftPp: v ? +v.priorShiftPp.toFixed(2) : null,
      penaltyReasons: (v?.penalties ?? []).map((p) => `${p.code}: ${p.pp.toFixed(2)} pp — ${p.reason}`).join(' || '),
    });
  }
}
const json = JSON.stringify({ schema: 1, method: est.method.id, details: est.method.details, source: { games: meta.games, patches: meta.patches, dateRange: meta.dateRange }, limitations: est.method.limitations, rows: out }, null, 1) + '\n';
const cols = Object.keys(out[0]);
const csv = [cols.join(','), ...out.map((r) => cols.map((c) => { const x = r[c]; const s = x === null || x === undefined ? '' : String(x); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(','))].join('\n') + '\n';
const files: [string, string][] = [['docs/research/champion_role_matrix.json', json], ['docs/research/champion_role_matrix.csv', csv]];
if (process.argv.includes('--check')) {
  for (const [f, c] of files) if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== c) { console.error(`DESACTUALIZADO: ${f} (regenerar con npx tsx scripts/champion_role_matrix.ts)`); process.exit(1); }
  console.log('matriz campeón-rol al día'); process.exit(0);
}
for (const [f, c] of files) fs.writeFileSync(f, c);
const by = (role: string) => out.filter((r) => r.role === role);
console.log(`filas: ${out.length} · estimadas: ${out.filter((r) => r.state === 'ESTIMATED').length} · sin datos: ${out.filter((r) => r.state === 'NO_DATA').length} · insuficientes: ${out.filter((r) => r.state === 'INSUFFICIENT').length}`);
for (const role of ROLES) console.log(role.padEnd(8), by(role).filter((r) => r.position !== null).slice(0, 12).map((r) => `${r.championId}${r.confidence === 'baja' ? '*' : ''}${r.convention === 'EXPERIMENTAL' ? '!' : ''}`).join(' '));
