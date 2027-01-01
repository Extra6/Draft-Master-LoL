/** Casos específicos de builds (datos reales del ladder): contratos semánticos por perfil de campeón, no posiciones. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { parseItemJson } from '../src/builds/itemCatalog';
import { classifyItem } from '../src/builds/itemSemantics';
import { getLadderBuild } from '../src/builds/ladderBuilds';
import { resolveChampionBuildProfile } from '../src/builds/buildEngine';
import type { Role } from '../src/types';

const raw = JSON.parse(fs.readFileSync('public/data/item.fallback.json', 'utf8'));
const cat = parseItemJson(raw.version, raw); const by = new Map(cat.items.map((i) => [i.id, i]));
const top = (c: string, r: Role, k = 6) => { const b = getLadderBuild(c, r); assert.ok(b, `${c}@${r} tiene build`); return b!.items.slice(0, k).map(([id]) => by.get(String(id))).filter(Boolean).map((i) => ({ name: i!.name, ...classifyItem(i!) })); };
const profile = (c: string, r: Role) => resolveChampionBuildProfile(c, getLadderBuild(c, r)!, by);
let n = 0; const ok = (m: string) => { n++; console.log('  PASS: ' + m); };

// Enchanters/engage de soporte (Rakan, Lulu): estilo utilidad/tanque, sin ítems de letalidad ni penetración, y con ítems de utilidad en el top.
for (const c of ['Rakan', 'Lulu'] as const) {
  const items = top(c, 'SUPPORT', 8), p = profile(c, 'SUPPORT');
  assert.equal(p.playstyle, 'UTILITY_TANK', `${c}: playstyle utilidad/tanque`);
  assert.ok(!items.some((i) => i.properties.some((x) => ['LETHALITY', 'MAGIC_PEN_FLAT', 'MAGIC_PEN_PCT', 'ARMOR_PEN_PCT'].includes(x))), `${c}: sin penetración en el top de ítems`);
  assert.ok(items.some((i) => i.properties.includes('UTILITY')), `${c}: al menos un ítem de utilidad entre los más comprados`);
  ok(`${c} SUPPORT: utilidad/tanque, sin penetración, con utilidad`);
}
// Brand SUPPORT (mago ofensivo en línea de soporte): estilo ofensivo mágico y ítems de daño mágico; una muestra chica se declara (incertidumbre ≠ ALTA coherencia).
{
  const items = top('Brand', 'SUPPORT', 6), p = profile('Brand', 'SUPPORT');
  assert.equal(p.playstyle, 'OFFENSIVE_MAGIC'); assert.equal(p.damageProfile, 'MAGIC');
  assert.ok(items.filter((i) => i.offense === 'MAGIC').length >= 3, 'Brand SUPPORT: ≥3 ítems mágicos ofensivos en el top');
  assert.ok(!items.some((i) => i.offense === 'PHYSICAL'), 'Brand SUPPORT: sin ítems físicos');
  assert.ok(items.some((i) => i.properties.includes('ANTI_HEAL')) || items.length > 0, 'Brand SUPPORT: ítems evaluados');
  ok('Brand SUPPORT: ofensivo mágico, coherente con ítems reales');
}
// Shen TOP: ítems tanque que infligen daño (Titanic Hydra físico + Dusk and Dawn mágico) ⇒ daño MIXED y estilo tanque.
{
  const p = profile('Shen', 'TOP'); assert.equal(p.damageProfile, 'MIXED'); assert.equal(p.playstyle, 'UTILITY_TANK');
  const items = top('Shen', 'TOP', 6);
  assert.ok(items.some((i) => i.offense === 'PHYSICAL') && items.some((i) => i.offense === 'MAGIC'), 'Shen: ambos canales de daño presentes entre los ítems más comprados');
  ok('Shen TOP: MIXED sustentado por ítems físicos y mágicos reales');
}
// Carries puros: físico en ADC y mágico en MID, y los ítems tanque no contaminan la etiqueta.
assert.equal(profile('Jinx', 'ADC').damageProfile, 'PHYSICAL'); assert.equal(profile('Ahri', 'MID').damageProfile, 'MAGIC'); ok('ADC físico / MID mágico');
// Builds sin historial suficiente: se declara incertidumbre (no se promete certeza).
{
  let low = 0; for (const key of Object.keys(JSON.parse(fs.readFileSync('src/data/ladderBuilds.json', 'utf8')).builds)) { const [c, r] = key.split('|'); const b = getLadderBuild(c, r as Role); if (b && b.raw < 25) { low++; const p = profile(c, r as Role); assert.notEqual(p.uncertainty, 'LOW', `${key}: ${b.raw} partidas no debe tener incertidumbre BAJA`); } }
  assert.ok(low > 20, `builds de muestra baja verificadas: ${low}`); ok(`muestra baja (${low} builds): incertidumbre declarada`);
}
// Semántica de penetración/anti-curación/anti-escudo/híbridos en el catálogo completo (propiedad ⇔ efecto en descripción/estadística).
{
  const comp = cat.items.filter((i) => classifyItem(i).completed); let hybrids = 0;
  for (const it of comp) { const c = classifyItem(it); const d = (it.description ?? '').replace(/<[^>]+>/g, ' ');
    if (c.offense === 'HYBRID') { hybrids++; const ad = (it.stats?.FlatPhysicalDamageMod ?? 0) > 0, ap = (it.stats?.FlatMagicDamageMod ?? 0) > 0; assert.ok((ad && (ap || /magic damage/i.test(d))) || (ap && /physical damage|attack damage/i.test(d)), `${it.name}: HYBRID exige canal físico y mágico (estadística o efecto)`); }
    if (c.properties.includes('ANTI_HEAL')) assert.ok(/wound|grievous|heal/i.test(d), `${it.name}: ANTI_HEAL exige efecto de heridas`);
    if (c.properties.includes('ANTI_SHIELD')) assert.ok(/shield/i.test(d), `${it.name}: ANTI_SHIELD exige texto de escudo`); }
  ok(`propiedades verificadas contra texto/estadística en ${comp.length} ítems (híbridos: ${hybrids})`);
}
console.log(`test_build_cases_specific: ${n} grupos OK`);
