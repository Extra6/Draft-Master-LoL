/** El consejo de scouting se traduce (ES/EN) y usa el nombre visible del campeón, no el id interno. */
import assert from 'node:assert/strict';
import { buildScoutReport, type ScoutTag } from '../src/companion/scouting';
import { esModalsMessages } from '../src/i18n/es.modals';
import { enModalsMessages } from '../src/i18n/en.modals';

const mk = (championId: string, win: boolean, i: number, role: 'MID' | 'SUPPORT' = 'MID', deaths = 8) =>
  ({ championId, role, win, kills: 6, deaths, assists: 6, durationSec: 1200, endMs: 1_000_000 - i });
const names: Record<string, string> = { MonkeyKing: 'Wukong', Ahri: 'Ahri', Lulu: 'Lulu' };
const nameOf = (id: string) => names[id] ?? id;

const reports = [
  buildScoutReport({ role: 'MID', championId: 'MonkeyKing', nameOf, masteries: [{ championId: 'MonkeyKing', masteryLevel: 7, masteryPoints: 400_000 }],
    matches: Array.from({ length: 12 }, (_, i) => mk(i < 8 ? 'MonkeyKing' : 'Ahri', i < 5, i)) }),
  buildScoutReport({ role: 'SUPPORT', championId: 'Lulu', nameOf, masteries: [], matches: Array.from({ length: 10 }, (_, i) => mk('Ahri', i % 2 === 0, i)) }),
  buildScoutReport({ role: 'MID', championId: 'Lulu', nameOf, masteries: [], matches: Array.from({ length: 3 }, (_, i) => mk('Ahri', true, i)) }),
  buildScoutReport({ role: 'MID', championId: 'Ahri', nameOf, masteries: [], matches: Array.from({ length: 10 }, (_, i) => mk('Ahri', false, i, 'MID', 9)) }),
];
const seen = new Set<ScoutTag>();
for (const r of reports) {
  for (const a of r.advice) {
    seen.add(a.tag);
    for (const [lang, dict] of [['es', esModalsMessages], ['en', enModalsMessages]] as const) {
      const tpl = (dict as Record<string, string>)[`overlay.scout.adv.${a.tag}`];
      assert.ok(tpl, `${lang}: falta la clave del consejo ${a.tag}`);
      for (const m of tpl.matchAll(/\{(\w+)\}/g)) assert.ok(m[1] in a.params, `${lang}/${a.tag}: el parámetro {${m[1]}} no viene en params`);
    }
    assert.ok(!Object.values(a.params).some((v) => v === 'MonkeyKing'), `${a.tag}: usa el id interno en vez del nombre`);
  }
}
assert.ok(reports[0].advice.some((a) => a.tag === 'OTP' && a.params.champ === 'Wukong'), 'OTP muestra el nombre visible');
assert.ok(seen.size >= 6, `se ejercitaron ${seen.size} etiquetas`);
console.log(`PASS  scouting i18n (${seen.size} etiquetas verificadas en ES y EN)`);
