// Corre en Actions (GITHUB_TOKEN): descarga artifacts de evaluación del recomendador y deja copias comprimidas + índice en --out.
// Solo lectura de artifacts; no toca workflows ni protocolo sellado.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process';
const out = process.argv[process.argv.indexOf('--out') + 1] ?? 'eval_artifacts'; fs.mkdirSync(out, { recursive: true });
const repo = process.env.GITHUB_REPOSITORY; const gh = (args) => execFileSync('gh', args, { maxBuffer: 1 << 28 });
const list = []; for (let page = 1; ; page++) { const r = JSON.parse(gh(['api', `repos/${repo}/actions/artifacts?per_page=100&page=${page}`]).toString()); list.push(...r.artifacts); if (r.artifacts.length < 100) break; }
const want = list.filter((a) => !a.expired && /^(recommender-eval|recommender-holdout|role-signal|engine-research|engine-compare)/.test(a.name));
const index = [];
for (const a of want) {
  const dir = fs.mkdtempSync('/tmp/art-'); const zip = path.join(dir, 'a.zip');
  try { fs.writeFileSync(zip, gh(['api', `repos/${repo}/actions/artifacts/${a.id}/zip`])); execFileSync('unzip', ['-qo', zip, '-d', dir + '/x']); } catch (e) { index.push({ id: a.id, name: a.name, error: String(e.message).slice(0, 100) }); continue; }
  const files = []; const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else files.push(p); } }; walk(dir + '/x');
  const kept = [];
  for (const f of files) {
    const base = path.basename(f); if (/^ladder(Meta|Relations)\.json$/.test(base) || /\.(exe|blockmap|zip|7z)$/.test(base)) continue; // snapshots grandes y instaladores: ya inventariados
    const dest = path.join(out, `${a.id}__${a.name}__${base}.gz`); fs.writeFileSync(dest, zlib.gzipSync(fs.readFileSync(f), { level: 9 })); kept.push(path.basename(dest));
  }
  index.push({ id: a.id, name: a.name, runId: a.workflow_run?.id, createdAt: a.created_at, headSha: a.workflow_run?.head_sha, files: kept }); fs.rmSync(dir, { recursive: true, force: true });
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1));
console.log(`extraídos ${index.length} artifacts; ${fs.readdirSync(out).length} archivos`);
