/**
 * Detecta qué campeones e ítems cambiaron entre parches consecutivos comparando Data Dragon, y escribe src/data/patchChanges.json.
 * El agregador de ladder usa ese archivo para que las partidas ANTERIORES a un cambio pesen menos para ese campeón/ítem
 * (no se descartan: la evidencia histórica casi siempre sirve). Requiere red (Data Dragon); si falla no escribe nada.
 *
 * Uso: npx tsx scripts/build_patch_changes.ts [--patches 7]
 */
import fs from 'node:fs';
import type { PatchChanges } from '../src/ladder/patchChanges';

const N = Number(process.argv[process.argv.indexOf('--patches') + 1]) || 7;
const BASE = 'https://ddragon.leagueoflegends.com';
async function getJson<T>(url: string): Promise<T> {
  let last: unknown;
  for (let i = 0; i < 4; i++) { try { const r = await fetch(url); if (r.ok) return (await r.json()) as T; last = new Error(`${r.status} ${url}`); } catch (e) { last = e; } await new Promise((r) => setTimeout(r, 1500 * (i + 1))); }
  throw last;
}
const season = (v: string) => { const [a, b] = v.split('.').map(Number); return `${a + 10}.${b}`; };
const strip = (s: unknown) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

interface Spell { name?: string; cooldownBurn?: string; costBurn?: string; rangeBurn?: string; effectBurn?: (string | null)[]; maxrank?: number; costType?: string }
interface Champ { key: string; stats: Record<string, number>; spells: Spell[]; passive?: { name?: string } }
interface Item { gold?: { total?: number; base?: number }; stats?: Record<string, number>; from?: string[]; description?: string; name?: string }

const versions = await getJson<string[]>(`${BASE}/api/versions.json`);
const byPatch = new Map<string, string>();
for (const v of versions) { if (!/^\d+\.\d+\.\d+$/.test(v)) continue; const p = season(v); if (!byPatch.has(p)) byPatch.set(p, v); }
const chosen = [...byPatch.entries()].slice(0, N).reverse(); // del más viejo al más nuevo
console.log('Parches comparados:', chosen.map(([p, v]) => `${p} (${v})`).join(', '));

const snaps: { patch: string; champs: Record<string, { sig: string; spellSigs: string[]; names: string; key: string }>; items: Record<string, string> }[] = [];
for (const [patch, v] of chosen) {
  const cf = await getJson<{ data: Record<string, Champ> }>(`${BASE}/cdn/${v}/data/en_US/championFull.json`);
  const it = await getJson<{ data: Record<string, Item> }>(`${BASE}/cdn/${v}/data/en_US/item.json`);
  const champs: Record<string, { sig: string; spellSigs: string[]; names: string; key: string }> = {};
  for (const c of Object.values(cf.data)) {
    const spellSigs = c.spells.map((s) => JSON.stringify([s.cooldownBurn, s.costBurn, s.rangeBurn, s.effectBurn, s.maxrank, s.costType]));
    const names = JSON.stringify([c.passive?.name, ...c.spells.map((s) => s.name)]);
    champs[c.key] = { sig: JSON.stringify([c.stats, spellSigs]), spellSigs, names, key: c.key };
  }
  const items: Record<string, string> = {};
  for (const [id, i] of Object.entries(it.data)) items[id] = JSON.stringify([i.gold?.total, i.gold?.base, i.stats, i.from, strip(i.description)]);
  snaps.push({ patch, champs, items });
  console.log(`  ${patch}: ${Object.keys(champs).length} campeones · ${Object.keys(items).length} ítems`);
}

const out: PatchChanges = { patches: snaps.slice(1).map((s) => s.patch), champions: {}, items: {} };
for (let i = 1; i < snaps.length; i++) {
  const a = snaps[i - 1], b = snaps[i];
  for (const [k, cb] of Object.entries(b.champs)) {
    const ca = a.champs[k]; if (!ca) continue; // campeón nuevo: no hay historia previa que invalidar
    if (ca.sig === cb.sig && ca.names === cb.names) continue;
    const e = (out.champions[k] ||= { changed: [] }); e.changed.push(b.patch);
    const spellsChanged = cb.spellSigs.filter((s, j) => s !== ca.spellSigs[j]).length;
    if (ca.names !== cb.names || ca.spellSigs.length !== cb.spellSigs.length || spellsChanged >= 3) (e.big ||= []).push(b.patch);
  }
  for (const [id, sb] of Object.entries(b.items)) { const sa = a.items[id]; if (sa !== undefined && sa !== sb) (out.items[id] ||= []).push(b.patch); }
}
console.log(`Campeones con cambios: ${Object.keys(out.champions).length} (fuertes: ${Object.values(out.champions).filter((c) => c.big?.length).length}) · ítems con cambios: ${Object.keys(out.items).length}`);
if (!Object.keys(out.champions).length && !Object.keys(out.items).length) { console.error('Sin cambios detectados: no se escribe (probable fallo de datos).'); process.exit(2); }
fs.writeFileSync('src/data/patchChanges.json', JSON.stringify(out));
console.log('Escrito src/data/patchChanges.json');
