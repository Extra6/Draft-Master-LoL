/**
 * Extracción GENERAL de propiedades mecánicas desde texto oficial de Data Dragon.
 * Las reglas operan sobre patrones del lenguaje de Riot (tags <status>, verbos de
 * movimiento), nunca sobre nombres de campeones. Confianza:
 *  - MEDIA: tag estructurado <status> de Riot.
 *  - BAJA: patrón léxico sobre la descripción (puede haber falsos positivos).
 */
export type Confidence = 'ALTA' | 'MEDIA' | 'BAJA';

export interface ExtractedFact {
  prop: string;               // p.ej. STATUS, DASHES_SELF, INTERCEPTS_DASHES
  value: string;
  method: 'TOOLTIP_STATUS_TAG' | 'DESCRIPTION_PATTERN' | 'TOOLTIP_CLAUSE';
  confidence: Confidence;
  /** Fragmento original que respalda el hecho */
  evidence: string;
  /** Si el efecto se aplica solo dentro de una cláusula condicional (p.ej. al interceptar un dash) */
  condition?: string;
}

const STATUS_MAP: Array<[RegExp, string]> = [
  [/^stun/, 'STUN'], [/^knock(ing|s|ed)? up|^airborne|^knock up/, 'KNOCKUP'],
  [/^knock(ing|s|ed)? (back|aside)|^knock back/, 'DISPLACEMENT'], [/^pull|^drag/, 'DISPLACEMENT'],
  [/^root/, 'ROOT'], [/^immobiliz/, 'ROOT'], [/^slow/, 'SLOW'], [/^silenc/, 'SILENCE'],
  [/^charm/, 'CHARM'], [/^fear|^flee|^terrif/, 'FEAR'], [/^taunt/, 'TAUNT'], [/^suppress/, 'SUPPRESSION'],
  [/^ground/, 'GROUND'], [/^polymorph/, 'POLYMORPH'], [/^sleep|^drowsy/, 'SLEEP'], [/^blind/, 'BLIND'],
  [/^disabl/, 'DISABLE'], [/^launch|^throw|^toss/, 'DISPLACEMENT'],
];

export function normalizeStatus(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  for (const [re, v] of STATUS_MAP) if (re.test(s)) return v;
  return null;
}

const strip = (t: string) => t.replace(/<br\s*\/?>/gi, ' ').replace(/\{\{[^}]*\}\}/g, '#').replace(/\s+/g, ' ');
const plain = (t: string) => strip(t).replace(/<[^>]+>/g, '');

const INTERCEPT_CLAUSE = /(stopped|interrupted|intercepted|blocked) (by|when|while|upon)|(stops?|interrupts?|intercepts?|blocks?|prevents?) [^.]*\bdash/i;

export function extractFacts(description: string, tooltip: string): ExtractedFact[] {
  const facts: ExtractedFact[] = [];
  const sentences = strip(tooltip).split(/(?<=[.!?])\s+|<br\s*\/?>/).filter(Boolean);
  const seen = new Set<string>();
  const push = (f: ExtractedFact) => { const k = `${f.prop}|${f.value}|${f.condition ?? ''}`; if (!seen.has(k)) { seen.add(k); facts.push(f); } };

  for (const sent of sentences) {
    const cond = INTERCEPT_CLAUSE.test(plain(sent)) && /(stopped|interrupted|intercepted)/i.test(plain(sent)) ? 'INTERCEPTA_DASH' : undefined;
    const negated = /\b(immune|removes?|cleanses?|cannot be|can't be|ignores?|unaffected|resists?|reduces? the duration of)\b/i.test(plain(sent));
    for (const m of sent.matchAll(/<status>([^<]+)<\/status>/gi)) {
      const v = normalizeStatus(m[1]);
      if (v && negated) { push({ prop: 'REMOVES_OR_RESISTS_STATUS', value: v, method: 'TOOLTIP_STATUS_TAG', confidence: 'BAJA', evidence: plain(sent).slice(0, 160) }); continue; }
      if (v === 'DISPLACEMENT') {
        const t = m[1].toLowerCase();
        const dir = /pull|drag/.test(t) ? 'TOWARD_SOURCE' : /back/.test(t) ? 'AWAY_FROM_SOURCE' : null;
        if (dir) push({ prop: 'DISPLACE_DIRECTION', value: dir, method: 'TOOLTIP_STATUS_TAG', confidence: 'MEDIA', evidence: plain(sent).slice(0, 160), condition: cond });
      }
      if (v) push({ prop: 'STATUS', value: v, method: 'TOOLTIP_STATUS_TAG', confidence: 'MEDIA', evidence: plain(sent).slice(0, 160), condition: cond });
    }
    for (const m of sent.matchAll(/<(magicDamage|physicalDamage|trueDamage)>/gi)) {
      push({ prop: 'DAMAGE', value: m[1].replace('Damage', '').toUpperCase(), method: 'TOOLTIP_STATUS_TAG', confidence: 'MEDIA', evidence: plain(sent).slice(0, 120), condition: cond });
    }
  }

  const d = plain(description + ' ' + tooltip);
  const pat = (prop: string, re: RegExp, conf: Confidence = 'BAJA') => {
    const m = d.match(re);
    if (m) push({ prop, value: 'true', method: 'DESCRIPTION_PATTERN', confidence: conf, evidence: d.slice(Math.max(0, (m.index ?? 0) - 30), (m.index ?? 0) + 100) });
  };
  // Movilidad propia: "dashes", "leaps", "charges", "blinks"…
  pat('DASHES_SELF', /(?<!(enemy |enemies |enemies' |stop |stops |block |blocks |interrupt |interrupts |prevent |prevents |intercept |intercepts |all ))\b(dashes|dash (to|toward|forward|in)|rushes|lunges|leaps|vaults|charges (forward|toward|to)|hurls (him|her|them)self)\b/i);
  pat('BLINKS_SELF', /\b(blinks|teleports (to|toward)|flashes)\b/i);
  // Zona / intercepción
  pat('INTERCEPTS_DASHES', /\b(stops?|blocks?|interrupts?|prevents?|intercepts?) (enemy |enemies'? |all )?dashes\b/i, 'MEDIA');
  pat('CREATES_ZONE', /\b(field|zone|cage|barrier|aura|ring|storm|pool) (around|that|which|at|in)\b/i);
  pat('CREATES_WALL', /\b(wall|barrier) (of|that|which|blocks|at)\b/i);
  pat('UNTARGETABLE', /\b(untargetable|invulnerable)\b/i, 'MEDIA');
  pat('SPELL_SHIELD', /\b(spell shield|blocks the next (enemy )?(ability|spell))\b/i, 'MEDIA');
  pat('UNSTOPPABLE', /\b(unstoppable|immune to (all )?(crowd control|disables))\b/i, 'MEDIA');
  pat('CLEANSES', /\b(cleanses|removes all (crowd control|disables))\b/i);
  pat('COLLISION_STUN', /\b(collid(e|es|ing) with|slams? (them )?into|into (a |any )?(wall|terrain))\b[^.]*\b(stun|stunned|stunning)/i);
  pat('CHANNELED', /\b(channel(s|ed|ing)?)\b/i);
  pat('REQUIRES_CAST_DELAY', /\b(after a (short )?delay|delayed)\b/i);
  // Estados nombrados en texto plano (sin tag). Confianza baja: se excluyen cláusulas de inmunidad/remoción.
  const WORDS: Array<[RegExp, string]> = [
    [/\bstun(s|ning|ned)?\b/i, 'STUN'], [/\bknock(s|ing|ed)? (\w+ ){0,3}up\b|\bairborne\b/i, 'KNOCKUP'],
    [/\bknock(s|ing|ed)? (\w+ ){0,3}(back|away|aside)\b/i, 'DISPLACEMENT'], [/\b(pull|pulls|pulling|drags?|dragging)\b/i, 'DISPLACEMENT'],
    [/\broot(s|ed|ing)?\b/i, 'ROOT'], [/\bslow(s|ed|ing)?\b/i, 'SLOW'], [/\bsilenc(e|es|ed|ing)\b/i, 'SILENCE'],
    [/\bcharm(s|ed|ing)?\b/i, 'CHARM'], [/\bfear(s|ed|ing)?\b|\bflee\b/i, 'FEAR'], [/\btaunt(s|ed|ing)?\b/i, 'TAUNT'],
    [/\bsuppress(es|ed|ing)?\b/i, 'SUPPRESSION'], [/\bground(s|ed|ing)?\b/i, 'GROUND'], [/\bpolymorph/i, 'POLYMORPH'], [/\bsleep|\bdrowsy/i, 'SLEEP'], [/\bblind(s|ed|ing)?\b/i, 'BLIND'],
  ];
  for (const sent of plain(description).split(/(?<=[.!?])\s+/)) {
    if (/\b(immune|removes?|cleanses?|cannot be|can't be|ignores?|unaffected|resists?)\b/i.test(sent)) continue;
    for (const [re, v] of WORDS) if (re.test(sent)) push({ prop: 'STATUS_TEXT', value: v, method: 'DESCRIPTION_PATTERN', confidence: 'BAJA', evidence: sent.slice(0, 120), condition: /\b(if|when|while|after|next|empowered|enhanced|bonus|second|recast)\b/i.test(sent) ? 'CONDICIONAL_EN_TEXTO' : undefined });
  }
  // Tipo de aplicación (puede haber varios; no se elige entre ellos)
  pat('DELIVERY_PROJECTILE', /\b(fires?|launch(es)?|throws?|hurls?|shoots?|skillshot|projectile|bolt|missile|sends? (out )?an?)\b/i);
  pat('DELIVERY_TARGETED', /\b(target(ed)? (enemy|ally|champion|unit)|on(to)? (an? )?(target|enemy)|at (an? )?(target|enemy)|the target)\b/i);
  pat('DELIVERY_AREA', /\b(in an? (large |small )?(area|radius)|around (her|him|them|itself|the target)|nearby (enemies|units)|explodes?|area)\b/i);
  pat('DELIVERY_LINE', /\b(in a line|beam|cone|straight line|forward)\b/i);
  pat('DELIVERY_AURA', /\baura\b/i);
  pat('DELIVERY_TRAP', /\b(trap|mine|plants?|places?|deploys?)\b/i);
  pat('INTERRUPTS_TARGET', /\binterrupts?\b/i);
  pat('RECAST', /\b(recast|second cast|can be reactivated|reactivat)/i);
  pat('ACTIVATION_CONDITION', /\b(if|when|while|against|on) (the )?(target|enemy|enemies|she|he|it)[^.]{0,60}\b(is|are|has|have|hit|marked|below|above)\b/i);
  return facts;
}
