/**
 * Extrae hechos verificables de Data Dragon (public/data/en_US/champion/*.json) hacia
 * src/data/ddragonAbilityFacts.json. NO modifica los originales. Cada habilidad conserva su
 * referencia de archivo y versión. Determinista: mismo input → mismo output.
 */
import fs from 'node:fs';
import path from 'node:path';
import { extractFacts } from '../src/engines/knowledge/textFacts';

const SRC = 'public/data/en_US/champion';
const OUT = 'src/data/ddragonAbilityFacts.json';
const SLOTS = ['Q', 'W', 'E', 'R'] as const;

const files = fs.readdirSync(SRC).filter(f => f.endsWith('.json')).sort();
const champions: Record<string, unknown> = {};
let version = '';
for (const f of files) {
  const raw = JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8'));
  version ||= raw.version;
  if (raw.version !== version) throw new Error(`Versiones mezcladas: ${f} ${raw.version} vs ${version}`);
  for (const c of Object.values<any>(raw.data)) {
    const abilities = c.spells.map((s: any, i: number) => {
      const validRange = Array.isArray(s.range) && s.range.every((r: unknown) => typeof r === 'number' && Number.isFinite(r) && r >= 0 && r <= 50000);
      return {
        slot: SLOTS[i], spellId: s.id, name: s.name, ref: `${SRC}/${f}#spells[${i}]`,
        description: s.description, maxrank: s.maxrank, cooldown: s.cooldown,
        range: validRange ? s.range : undefined,
        rangeSentinelInvalid: !validRange && Array.isArray(s.range) ? true : undefined,
        rangeBurn: s.rangeBurn,
        selfCast: Array.isArray(s.range) && s.range.every((r: number) => r === 0) ? true : undefined,
        facts: extractFacts(s.description, s.tooltip),
      };
    });
    abilities.push({ slot: 'P', spellId: c.passive.image?.full ?? '', name: c.passive.name, ref: `${SRC}/${f}#passive`, description: c.passive.description, facts: extractFacts(c.passive.description, c.passive.description) });
    champions[c.id] = { key: c.key, name: c.name, title: c.title, tags: c.tags, partype: c.partype, ref: `${SRC}/${f}`, abilities };
  }
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ source: 'Riot Data Dragon', version, locale: 'en_US', generatedBy: 'scripts/build_ddragon_knowledge.ts', champions }));
console.log(`OK ${Object.keys(champions).length} campeones · versión ${version} → ${OUT} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
