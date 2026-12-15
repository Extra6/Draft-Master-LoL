/**
 * Extrae los textos en español "incrustados" en el código (motores, perfiles, datos) a plantillas con marcadores {0},{1}…
 * y mantiene src/i18n/engine.sources.json (lista de ES) sincronizado. Los textos de la interfaz que ya usan t() no se tocan.
 *
 *   npx tsx scripts/i18n_extract_engine.ts           → regenera sources
 *   import { extractAll } desde los tests para comprobar cobertura contra src/i18n/engine.en.json
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from '@typescript/typescript6';

const SKIP_DIRS = ['src/i18n', 'src/data'];
const ES_HINT = /[áéíóúñ¿¡Á-ÚÑ]|\b(el|la|los|las|de|del|con|para|por|que|una|un|sin|su|se|es|en|al|y|o|más|ya|no|si|le|lo|tu|tus|sus|hay|sobre|entre|tras|ante|cuando|como|pero|esta|este|esto|ese|esa)\b/i;

export function isSpanishPhrase(t: string): boolean {
  const s = t.replace(/\{\d+\}/g, '').trim();
  if (s.length < 8 || !/\s/.test(s)) return false;
  if (/^(import|export|use strict|https?:|[./@]|[A-Za-z_]+\.[A-Za-z]+\()/.test(s)) return false;
  if (/^[A-Z_0-9 ]+$/.test(s)) return false; // CONSTANTES
  const toks = s.split(/\s+/);
  const cssy = toks.filter((w) => /[-:\[\]\/]/.test(w) && !/[áéíóúñ]/i.test(w) && !/^[A-Za-zÁ-ú]+-[A-Za-zÁ-ú]+[.,;:)]?$/.test(w) || /^(bg|text|px|py|p|m|w|h|flex|grid|border|rounded|gap|min|max|hover|focus|sm|md|lg|font|tracking|uppercase|items|justify|shadow|transition|cursor|opacity)[-:]/.test(w)).length;
  if (cssy / toks.length >= 0.4) return false; // clases Tailwind
  const hits = (s.match(new RegExp(ES_HINT.source, 'gi')) || []).length;
  return hits >= 2 && /[a-záéíóúñ]{3}/i.test(s);
}

function walk(dir: string, out: string[]) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (SKIP_DIRS.some((d) => p.replace(/\\/g, '/').startsWith(d))) continue;
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.d\.ts$/.test(e.name)) out.push(p);
  }
}

/** Devuelve el conjunto ordenado de plantillas en español presentes en el código. */
export function extractAll(root = 'src'): string[] {
  const files: string[] = []; walk(root, files);
  const found = new Set<string>();
  for (const f of files) {
    const sf = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const add = (t: string) => { const n = t.replace(/\s+/g, ' ').trim(); if (isSpanishPhrase(n)) found.add(n); };
    const visit = (n: ts.Node) => {
      if (ts.isImportDeclaration(n)) return;
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
        // claves de t('x.y'), ids y clases no tienen espacios + palabras españolas: isSpanishPhrase los descarta
        add(n.text);
      } else if (ts.isTemplateExpression(n)) {
        let i = 0; let s = n.head.text;
        for (const span of n.templateSpans) { s += `{${i++}}` + span.literal.text; }
        add(s);
      } else if (ts.isJsxText(n)) {
        add(n.text);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return [...found].sort();
}

if (process.argv[1] && process.argv[1].endsWith('i18n_extract_engine.ts')) {
  const list = extractAll();
  fs.writeFileSync('src/i18n/engine.sources.json', JSON.stringify(list, null, 0).replace(/","/g, '",\n"') + '\n');
  console.log(`Plantillas en español extraídas: ${list.length}`);
}
