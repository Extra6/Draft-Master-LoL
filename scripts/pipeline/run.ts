/** CLI: npx tsx scripts/pipeline/run.ts [--stage discover|timelines|normalize|features|validate|manifest|all] [--store dir] [--ladder dir] [--timeline dir] [--force] */
import { openCtx, discover, attachTimelines, normalize, buildFeatures, validate, manifest, runAll, quality, importFullTimelines } from './pipeline';
const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const ctx = openCtx(arg('store', '.cache/research'), arg('ladder', '.cache/ladder'), arg('timeline', '.cache/timeline'));
const force = process.argv.includes('--force');
switch (arg('stage', 'all')) {
  case 'discover': discover(ctx); break;
  case 'timelines': attachTimelines(ctx); break;
  case 'normalize': normalize(ctx, { force }); break;
  case 'features': buildFeatures(ctx, { force }); break;
  case 'quality': quality(ctx); break;
  case 'import-full': importFullTimelines(ctx, arg('full-dir', '.cache/research/tlfull-import')); break;
  case 'validate': validate(ctx); break;
  case 'manifest': manifest(ctx); break;
  default: runAll(ctx, arg('full-dir', '.cache/research/tlfull-import'));
}
