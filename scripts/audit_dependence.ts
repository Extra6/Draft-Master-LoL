/**
 * Diagnóstico de solapamiento de jugadores entre partidas HISTÓRICAS de la caché (solo ts <= corte del protocolo; nunca lee el período sellado).
 *   npx tsx scripts/audit_dependence.ts --dir .cache/ladder [--out dependence_overlap.json]
 * Solo cuenta (no calcula ninguna métrica del modelo). Informa jugadores repetidos y componentes conexos partida–jugador.
 */
import fs from 'node:fs';
import path from 'node:path';
import { playerOverlap } from '../src/research/dependenceAudit';
const arg = (n: string, d = '') => { const i = process.argv.indexOf(`--${n}`); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const CUTOFF = 1797897599000, dir = arg('dir', '.cache/ladder');
if (!fs.existsSync(dir)) { console.error(`no existe ${dir}`); process.exit(2); }
function* walk(d: string): Generator<string> { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) yield* walk(p); else if (e.name.endsWith('.json')) yield p; } }
const ms: { id: string; players: string[] }[] = []; let skippedLater = 0, unreadable = 0;
for (const f of walk(dir)) {
  try { const m = JSON.parse(fs.readFileSync(f, 'utf8')); const t = m?.info?.gameEndTimestamp ?? m?.info?.gameCreation ?? 0;
    if (!(t > 0) || t > CUTOFF) { skippedLater++; continue; }
    ms.push({ id: String(m?.metadata?.matchId ?? f), players: (m?.metadata?.participants ?? m?.info?.participants?.map((p: { puuid: string }) => p.puuid) ?? []) as string[] });
  } catch { unreadable++; }
}
const r = { ...playerOverlap(ms), skippedLaterOrNoTs: skippedLater, unreadable, cutoffMs: CUTOFF };
console.log(JSON.stringify(r)); fs.writeFileSync(arg('out', 'dependence_overlap.json'), JSON.stringify(r));
