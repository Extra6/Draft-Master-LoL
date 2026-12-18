// Genera las notas de una release del companion a partir de los commits entre el tag companion-v* anterior y el actual.
// Uso: node scripts/release_notes.mjs <tag-actual>   (imprime markdown en español)
import { execFileSync } from 'node:child_process';

const SKIP = /^(merge|revert "merge|bump|chore\(deps)/i;

/** Pura: convierte asuntos de commits en viñetas (sin duplicados, sin merges, máx. `max`). */
export function formatNotes(subjects, max = 20) {
  const seen = new Set();
  const items = [];
  for (const raw of subjects) {
    const s = raw.trim().replace(/\s+/g, ' ');
    if (!s || SKIP.test(s) || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    items.push(s.length > 160 ? `${s.slice(0, 157)}…` : s);
  }
  const shown = items.slice(0, max).map((s) => `- ${s}`);
  if (items.length > max) shown.push(`- … y ${items.length - max} cambios más`);
  return shown.join('\n');
}

export function notesFor(currentTag, git = (args) => execFileSync('git', args, { encoding: 'utf8' })) {
  const tags = git(['tag', '--list', 'companion-v*', '--sort=-v:refname']).split('\n').map((t) => t.trim()).filter(Boolean);
  const prev = tags.find((t) => t !== currentTag && t.localeCompare(currentTag, undefined, { numeric: true }) < 0);
  const range = prev ? `${prev}..${currentTag}` : currentTag;
  const subjects = git(['log', range, '--no-merges', '--pretty=%s', '-n', '80']).split('\n');
  const body = formatNotes(subjects);
  return `## Qué hay de nuevo\n${body || '- Mejoras generales y correcciones.'}\n\n---\nInstalador de Windows (sin firmar: SmartScreen puede mostrar un aviso, elegí Más información → Ejecutar de todas formas). La app se actualiza sola desde la 0.2.3.`;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const tag = process.argv[2];
  if (!tag) { console.error('Falta el tag'); process.exit(1); }
  console.log(notesFor(tag));
}
