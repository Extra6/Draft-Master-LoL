/** Auditoría semántica permanente de ítems y etiquetas de daño (contratos/propiedades, no win rate). */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { parseItemJson } from '../src/builds/itemCatalog';
import { classifyItem } from '../src/builds/itemSemantics';
import { getLadderBuild } from '../src/builds/ladderBuilds';
import { resolveLadderDamageLabel } from '../src/builds/ladderDamageLabels';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import type { Role } from '../src/types';

const raw = JSON.parse(fs.readFileSync('public/data/item.fallback.json', 'utf8'));
const cat = parseItemJson(raw.version, raw);
const by = new Map(cat.items.map((i) => [i.id, i]));
const byName = (n: string) => cat.items.find((i) => i.name === n && classifyItem(i).completed);
const props = (n: string) => { const it = byName(n); assert.ok(it, `ítem ${n} presente en el catálogo`); return classifyItem(it!).properties; };
const comp = cat.items.filter((i) => classifyItem(i).completed);

// 1) Coherencia estructural para TODO el catálogo completo (derivada de las estadísticas/descripcion, no de nombres).
for (const it of comp) {
  const c = classifyItem(it);
  const p = new Set(c.properties);
  assert.ok(!(p.has('MAGIC_PEN_PCT') && !c.needs.includes('MAGIC_PEN')), `${it.name}: MAGIC_PEN_PCT implica necesidad MAGIC_PEN`);
  assert.ok(!(p.has('MAGIC_PEN_FLAT') && !p.has('MAGIC_PEN_PCT') && c.needs.includes('MAGIC_PEN')), `${it.name}: la pen. mágica plana por sí sola no satisface la necesidad MAGIC_PEN`);
  assert.ok(!(p.has('LETHALITY') && !p.has('ARMOR_PEN_PCT') && c.needs.includes('ARMOR_PEN')), `${it.name}: letalidad plana por sí sola no satisface ARMOR_PEN porcentual`);
  assert.ok(!(p.has('ANTI_HEAL') !== c.needs.includes('ANTI_HEAL')), `${it.name}: ANTI_HEAL propiedad ⇔ necesidad`);
  assert.ok(!(p.has('ANTI_SHIELD') !== c.needs.includes('ANTI_SHIELD')), `${it.name}: ANTI_SHIELD propiedad ⇔ necesidad`);
  const armor = it.stats?.FlatArmorMod ?? 0, mr = it.stats?.FlatSpellBlockMod ?? 0;
  assert.equal(p.has('ARMOR'), armor >= 30, `${it.name}: ARMOR ⇔ armadura ≥30`);
  assert.equal(p.has('MAGIC_RESIST'), mr >= 30, `${it.name}: MAGIC_RESIST ⇔ RM ≥30`);
  if (p.has('LETHALITY') || p.has('MAGIC_PEN_FLAT') || p.has('MAGIC_PEN_PCT') || p.has('ARMOR_PEN_PCT')) assert.notEqual(c.offense, 'NONE', `${it.name}: penetración implica ofensivo`);
  assert.ok(!(p.has('DAMAGE_BURST') && /\bstasis\b|\brevive/i.test((it.description ?? '').replace(/<[^>]+>/g, ' '))), `${it.name}: stasis/revivir no es burst`);
}

// 2) Casos semánticos conocidos (nombre → propiedades exigidas / prohibidas).
const must: [string, string[], string[]][] = [
  ['Void Staff', ['MAGIC_PEN_PCT'], ['MAGIC_PEN_FLAT', 'LETHALITY']],
  ['Shadowflame', ['MAGIC_PEN_FLAT'], ['MAGIC_PEN_PCT']],
  ['Lord Dominik\'s Regards', ['ARMOR_PEN_PCT'], ['LETHALITY']],
  ['Serpent\'s Fang', ['LETHALITY', 'ANTI_SHIELD'], ['ARMOR_PEN_PCT']],
  ['Mortal Reminder', ['ANTI_HEAL', 'ARMOR_PEN_PCT'], []],
  ['Thornmail', ['ANTI_HEAL', 'ARMOR'], ['ANTI_SHIELD']],
  ['Mercurial Scimitar', ['ANTI_CC', 'MAGIC_RESIST'], []],
  ['Zhonya\'s Hourglass', ['ARMOR'], ['DAMAGE_BURST']],
  ['Guardian Angel', ['ARMOR'], ['DAMAGE_BURST']],
  ['Locket of the Iron Solari', ['ARMOR', 'MAGIC_RESIST', 'UTILITY'], ['DAMAGE_BURST']],
];
for (const [n, req, forb] of must) {
  const p = props(n);
  for (const r of req) assert.ok(p.includes(r as never), `${n} debe tener ${r}`);
  for (const f of forb) assert.ok(!p.includes(f as never), `${n} NO debe tener ${f}`);
}

// 3) Etiqueta de daño por campeón×rol coherente con la distribución real de ítems (todo el pool con build ≥30 partidas).
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
let checked = 0;
for (const ch of OFFICIAL_173_CHAMPIONS) for (const r of ROLES) {
  const label = resolveLadderDamageLabel(ch.id, r, cat);
  const b = getLadderBuild(ch.id, r);
  if (!label || !b) continue;
  let phys = 0, mag = 0;
  for (const [id, n] of b.items) {
    const it = by.get(String(id)); if (!it) continue;
    const c = classifyItem(it); if (!c.completed) continue;
    if (c.offense === 'PHYSICAL') phys += n; else if (c.offense === 'MAGIC') mag += n; else if (c.offense === 'HYBRID') { phys += n / 2; mag += n / 2; }
    else if (!c.isSupportOrTank) phys += n; // crítico/vel. de ataque sin AD plano (Rapid Firecannon): ofensivo físico
  }
  const total = phys + mag;
  if (total < 0.5 * b.n) continue; // sin masa de daño suficiente la etiqueta puede venir del kit (documentado)
  const m = mag / total;
  checked++;
  assert.ok(!(label === 'PHYSICAL' && m >= 0.65), `${ch.id}@${r}: etiqueta PHYSICAL con ${(m * 100).toFixed(0)}% de daño mágico en ítems`);
  assert.ok(!(label === 'MAGIC' && m <= 0.35), `${ch.id}@${r}: etiqueta MAGIC con ${(m * 100).toFixed(0)}% de daño mágico en ítems`);
}
assert.ok(checked > 200, `etiquetas verificadas contra ítems: ${checked}`);

// 4) Shen TOP: etiqueta coherente con ítems (Titanic Hydra físico + Dusk and Dawn mágico) y con el kit (Q mágica + autos físicos).
assert.equal(resolveLadderDamageLabel('Shen', 'TOP', cat), 'MIXED');
console.log(`test_item_semantics_audit: OK (ítems completos=${comp.length}, etiquetas verificadas=${checked})`);
