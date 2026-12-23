import assert from 'node:assert/strict';
import { esMessages, type TranslationKey } from '../src/i18n/es';
import { enMessages } from '../src/i18n/en';
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  readStoredLocale,
  translate,
  writeStoredLocale,
} from '../src/i18n/index';

function extractPlaceholders(text: string): string[] {
  const matches = [...text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]);
  return [...new Set(matches)].sort();
}

async function run(): Promise<void> {
  const esKeys = Object.keys(esMessages).sort();
  const enKeys = Object.keys(enMessages).sort();

  assert.ok(esKeys.length > 50, 'Expected substantial translation dictionary');
  assert.deepEqual(enKeys, esKeys, 'esMessages and enMessages must contain the exact same keys');

  for (const key of esKeys as TranslationKey[]) {
    const esVal = esMessages[key];
    const enVal = enMessages[key];
    assert.equal(typeof esVal, 'string', `es value for ${key} must be string`);
    assert.equal(typeof enVal, 'string', `en value for ${key} must be string`);
    assert.ok(esVal.trim().length > 0, `es value for ${key} must be non-empty`);
    assert.ok(enVal.trim().length > 0, `en value for ${key} must be non-empty`);
    assert.deepEqual(
      extractPlaceholders(enVal),
      extractPlaceholders(esVal),
      `Placeholder mismatch for key ${key}`
    );
  }

  assert.equal(DEFAULT_LOCALE, 'es');
  assert.equal(normalizeLocale('es'), 'es');
  assert.equal(normalizeLocale('en'), 'en');
  assert.equal(normalizeLocale('fr'), 'es');
  assert.equal(normalizeLocale(null), 'es');
  assert.equal(normalizeLocale(undefined), 'es');

  assert.equal(translate('es', 'nav.patchLabel', { patch: '26.23' }), 'Sandbox · Parche 26.23');
  assert.equal(translate('en', 'nav.patchLabel', { patch: '26.23' }), 'Sandbox · Patch 26.23');
  assert.equal(
    translate('en', 'preview.roleSwapNotice', {
      champ: 'Ahri',
      role: 'MID',
      displaced: 'TOP',
    }),
    'On lock-in, Ahri will take MID and the current ally will rotate to TOP.'
  );
  // Missing placeholder preserves marker cleanly without throwing
  assert.equal(translate('es', 'nav.patchLabel', {}), 'Sandbox · Parche {patch}');

  // Persistence round-trip with mocked window.localStorage
  const store = new Map<string, string>();
  const originalWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };
  try {
    assert.equal(readStoredLocale(), 'es');
    writeStoredLocale('en');
    assert.equal(store.get(LOCALE_STORAGE_KEY), 'en');
    assert.equal(readStoredLocale(), 'en');
    writeStoredLocale('es');
    assert.equal(readStoredLocale(), 'es');
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  }

  // Componentes ya migrados: no deben reaparecer textos visibles hardcodeados ni claves sin usar.
  const fs = await import('node:fs');
  // Todo componente que usa useTranslation queda cubierto automáticamente.
  const migrated = (fs.readdirSync('src/components', { recursive: true }) as string[])
    .filter((p) => p.endsWith('.tsx'))
    .map((p) => `src/components/${p}`)
    .filter((f) => fs.readFileSync(f, 'utf8').includes('useTranslation'))
    .filter((f) => !/SecondaryNavDrawer|MatchHistoryView|CalendarView|SectionErrorBoundary/.test(f)); // excepciones: marca/términos de juego
  assert.ok(migrated.length >= 4, 'debe haber componentes migrados');
  for (const f of migrated) {
    const src = fs.readFileSync(f, 'utf8');
    const hard = src.match(/>\s*[A-ZÁÉÍÓÚ][a-záéíóúñ ]{5,}\s*</g)?.filter((h) => !/Promise|Partial/.test(h)) ?? null;
    if (hard && hard.length === 0) continue;
    assert.equal(hard, null, `${f}: texto visible sin traducir ${JSON.stringify(hard)}`);
  }
  const allSrc = ['src', 'scripts'].flatMap((d) => (fs.readdirSync(d, { recursive: true }) as string[]).filter((p) => /\.(tsx?|mjs)$/.test(p) && !/^i18n[\\/]/.test(p) && !/test_i18n/.test(p)).map((p) => fs.readFileSync(`${d}/${p}`, 'utf8'))).join('\n');
  const dynamicPrefixes = ['edge.', 'backtest.verdict.', 'labs.mech.type.', 'labs.cp.sort.', 'teamPrep.pools.sort.', 'board.sort.', 'build.need.', 'hist.tab.', 'hist.traj.', 'practice.verdict.', 'practice.mode.', 'hist.backup.err.', 'ovl.set.mastery.', 'ovl.empty.', 'hist.queue.', 'hist.result.', 'coachp.area.', 'coachp.trend.', 'vod.tag.', 'vod.kind.', 'vod.filter.', 'vod.elite.', 'mix.class.', 'mix.dmg.', 'mix.range.', 'md.tab.', 'md.tag.', 'md.filter.', 'md.legend.', 'md.chart.m.', 'md.chart.p.', 'md.coach.sev.', 'mc.', 'md.zone.', 'md.rank.f.', 'md.side.', 'md.comp.st.', 'md.wc.', 'md.feed.ctx.', 'md.feed.rel.', 'md.duel.v.', 'md.tower.', 'lm.mode.', 'profile.m.multi', 'md.spot.', 'mc.ev.died.', 'md.who.', 'md.sideName.', 'profile.tag.', 'profile.tagHelp.', 'profile.axis.', 'profile.role.', 'profile.q.', 'profile.tab.', 'profile.perf.', 'vod.death.ctx.', 'ovl.focus.', 'ovl.why.', 'ovl.build.', 'ovl.need.', 'ovl.tab.', 'overlay.comfort.']; // claves compuestas dinámicamente (edge.${base}${Adv|Dis})
  const unused = esKeys.filter((k) => !allSrc.includes(`'${k}'`) && !allSrc.includes(`"${k}"`) && !dynamicPrefixes.some((pr) => k.startsWith(pr)));
  assert.deepEqual(unused, [], `Claves i18n sin usar: ${unused.join(', ')}`);

  // Claves construidas con valores de enums del código: cada valor debe tener traducción (evita mostrar "profile.role.ADC" en pantalla).
  const enums: Record<string, string[]> = {
    'profile.role.': ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'],
    'hist.queue.': ['ALL', 'SOLO', 'FLEX', 'NORMAL', 'CLASH', 'OTHER'],
    'hist.result.': ['ALL', 'WIN', 'LOSS'],
    'profile.q.': ['SOLO', 'FLEX', 'NORMAL', 'ARAM', 'ARENA'],
    'board.class': ['Tank', 'Mage', 'Assassin', 'Marksman', 'Support', 'Fighter'],
    'mix.class.': ['Tank', 'Mage', 'Assassin', 'Marksman', 'Support', 'Fighter'],
  };
  for (const [pre, vals] of Object.entries(enums)) for (const v of vals) assert.ok(esKeys.includes(pre + v), `Falta la clave i18n ${pre}${v}`);

  console.log(`i18n checks passed (${esKeys.length} keys verified in ES & EN).`);
}

run().catch((e) => { console.error(e); process.exit(1); });
