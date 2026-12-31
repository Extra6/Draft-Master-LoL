// Inventaría y recupera TODOS los artifacts de Actions no expirados (corre DENTRO de Actions con GITHUB_TOKEN: el host de blobs
// no es accesible desde el sandbox de desarrollo). Salidas en --out: artifacts_inventory.json, caches_inventory.json,
// recovered_match_ids.txt. Las partidas Match-V5 completas halladas se copian a .cache/ladder/<REGION>/ para el pipeline.
// Nunca imprime ni guarda el token. Uso: node scripts/pipeline/inventory_artifacts.mjs --out inventory
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('out', 'inventory'); const repo = process.env.GITHUB_REPOSITORY; if (!repo) throw new Error('GITHUB_REPOSITORY requerido');
fs.mkdirSync(out, { recursive: true });
const gh = (args, opts = {}) => execFileSync('gh', args, { maxBuffer: 1 << 30, ...opts });
const api = (p) => JSON.parse(gh(['api', '--paginate', '--slurp', p]).toString('utf8')).flat();
const ID_RE = /\b([A-Z]{2,5}\d?)_(\d{6,})\b/g;
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

const arts = api(`repos/${repo}/actions/artifacts?per_page=100`).flatMap((x) => x.artifacts ?? []);
console.log(`${arts.length} artifacts listados`);
const runCache = new Map();
const runInfo = (id) => { if (!id) return null; if (!runCache.has(id)) { try { const r = JSON.parse(gh(['api', `repos/${repo}/actions/runs/${id}`]).toString()); runCache.set(id, { name: r.name, event: r.event, createdAt: r.created_at, headSha: r.head_sha, conclusion: r.conclusion, workflowId: r.workflow_id }); } catch { runCache.set(id, null); } } return runCache.get(id); };
const allIds = new Set(); const inv = []; let fullMatches = 0;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const a of arts.sort((x, y) => y.id - x.id)) {
  const rec = { id: a.id, name: a.name, sizeBytes: a.size_in_bytes, createdAt: a.created_at, expiresAt: a.expires_at, expired: a.expired, run: runInfo(a.workflow_run?.id), runId: a.workflow_run?.id ?? null, headBranch: a.workflow_run?.head_branch ?? null, files: [], downloaded: false };
  if (!a.expired) {
    const dir = fs.mkdtempSync('/tmp/art-'); const zip = path.join(dir, 'a.zip');
    try {
      fs.writeFileSync(zip, gh(['api', `repos/${repo}/actions/artifacts/${a.id}/zip`]));
      execFileSync('unzip', ['-q', '-o', zip, '-d', path.join(dir, 'x')]); rec.downloaded = true;
      for (const f of walk(path.join(dir, 'x'))) {
        const buf = fs.readFileSync(f); const info = { path: path.relative(path.join(dir, 'x'), f), bytes: buf.length, sha256: sha(buf), kind: 'binary' };
        let text = null;
        try { text = (f.endsWith('.gz') ? (await import('node:zlib')).gunzipSync(buf) : buf).toString('utf8'); info.kind = 'text'; } catch { /* binario */ }
        if (text !== null) {
          const ids = new Set([...text.matchAll(ID_RE)].map((m) => `${m[1]}_${m[2]}`)); info.matchIds = ids.size; ids.forEach((i) => allIds.add(i));
          try { const j = JSON.parse(text); info.kind = 'json'; info.topKeys = Array.isArray(j) ? [`array(${j.length})`] : Object.keys(j).slice(0, 25);
            if (j?.metadata?.matchId && j?.info?.participants) { info.matchV5 = true; fullMatches++; const region = j.metadata.matchId.split('_')[0]; const d = path.join('.cache/ladder', region); fs.mkdirSync(d, { recursive: true }); const t = path.join(d, `${j.metadata.matchId}.json`); if (!fs.existsSync(t)) fs.writeFileSync(t, text); } } catch { if (f.endsWith('.jsonl') || f.endsWith('.jsonl.gz')) info.kind = 'jsonl'; }
        }
        rec.files.push(info);
      }
    } catch (e) { rec.error = String(e.message).replace(/ghs_\w+|github_pat_\w+/g, '***').slice(0, 200); }
    fs.rmSync(dir, { recursive: true, force: true });
  }
  inv.push(rec); console.log(`#${a.id} ${a.name} ${rec.downloaded ? `OK ${rec.files.length} archivos` : rec.expired ? 'expirado' : 'ERROR ' + rec.error}`);
}
fs.writeFileSync(path.join(out, 'artifacts_inventory.json'), JSON.stringify({ generatedAt: new Date().toISOString(), total: arts.length, downloaded: inv.filter((x) => x.downloaded).length, expired: inv.filter((x) => x.expired).length, fullMatchV5Files: fullMatches, uniqueMatchIdsMentioned: allIds.size, artifacts: inv }, null, 1));
fs.writeFileSync(path.join(out, 'recovered_match_ids.txt'), [...allIds].sort().join('\n') + '\n');
let caches = []; try { caches = api(`repos/${repo}/actions/caches?per_page=100`).flatMap((x) => x.actions_caches ?? []).map((c) => ({ key: c.key, ref: c.ref, sizeBytes: c.size_in_bytes, createdAt: c.created_at, lastAccessedAt: c.last_accessed_at })); } catch (e) { caches = [{ error: String(e.message).slice(0, 200) }]; }
fs.writeFileSync(path.join(out, 'caches_inventory.json'), JSON.stringify({ generatedAt: new Date().toISOString(), caches }, null, 1));
console.log(`inventario: ${inv.length} artifacts · ${fullMatches} partidas Match-V5 completas · ${allIds.size} matchIds únicos · ${caches.length} caches`);
