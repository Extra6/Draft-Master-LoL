/**
 * Extracción GENERAL de propiedades mecánicas desde texto oficial de Data Dragon.
 * Las reglas operan sobre patrones del lenguaje de Riot (tags <status>, verbos de
 * movimiento, inmunidad, escudos y colisiones), nunca sobre nombres de campeones.
 * Confianza:
 *  - MEDIA: tag estructurado <status> o cláusula defensiva inequívoca de Riot.
 *  - BAJA: patrón léxico sobre la descripción (puede haber falsos positivos).
 */
export type Confidence = 'ALTA' | 'MEDIA' | 'BAJA';

export interface ExtractedFact {
  prop: string;               // p.ej. STATUS, SELF_STATUS, DASHES_SELF, INTERCEPTS_DASHES
  value: string;
  method: 'TOOLTIP_STATUS_TAG' | 'DESCRIPTION_PATTERN' | 'TOOLTIP_CLAUSE';
  confidence: Confidence;
  /** Fragmento original que respalda el hecho */
  evidence: string;
  /** Si el efecto se aplica solo dentro de una cláusula condicional (p.ej. al interceptar un dash) */
  condition?: string;
}

const STATUS_MAP: Array<[RegExp, string]> = [
  [/^stun/, 'STUN'],
  [/^knock(ing|s|ed)?\s+up\b|^airborne\b|^knock\s+up\b/, 'KNOCKUP'],
  [/^knock(ing|s|ed)?\s+(back|aside|away)\b|^knock\s+back\b/, 'DISPLACEMENT'],
  [/^pull|^drag|^push/, 'DISPLACEMENT'],
  [/^knock(ing|s|ed)?$/, 'DISPLACEMENT'],
  [/^root/, 'ROOT'],
  [/^immobiliz/, 'ROOT'],
  [/^slow/, 'SLOW'],
  [/^silenc/, 'SILENCE'],
  [/^charm/, 'CHARM'],
  [/^fear|^flee|^terrif/, 'FEAR'],
  [/^taunt/, 'TAUNT'],
  [/^suppress/, 'SUPPRESSION'],
  [/^ground/, 'GROUND'],
  [/^polymorph/, 'POLYMORPH'],
  [/^sleep|^asleep|^drowsy/, 'SLEEP'],
  [/^blind/, 'BLIND'],
  [/^disarm/, 'DISARM'],
  [/^berserk/, 'BERSERK'],
  [/^disabl/, 'DISABLE'],
  [/^launch|^throw|^toss/, 'DISPLACEMENT'],
];

export function normalizeStatus(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  for (const [re, v] of STATUS_MAP) if (re.test(s)) return v;
  return null;
}

const strip = (t: string) => t.replace(/<br\s*\/?>/gi, ' ').replace(/\{\{[^}]*\}\}/g, '#').replace(/\s+/g, ' ');
const plain = (t: string) => strip(t).replace(/<[^>]+>/g, '');

const INTERCEPT_CLAUSE = /(stopped|interrupted|intercepted|blocked) (by|when|while|upon)|(stops?|interrupts?|intercepts?|blocks?|prevents?) [^.]*\bdash/i;

/** Une tags partidos de Riot como `<status>Knocking</status> them <status>Up</status>`. */
function mergeSplitStatusTags(sent: string): string {
  return sent.replace(
    /<status>((?:knock)(?:ing|s|ed)?)\s*<\/status>((?:\s+(?:them|him|her|it|all\s+enemies|enemies|nearby\s+enemies|targets?))?)\s+<status>(up|back|away|aside)<\/status>/gi,
    '<status>$1 $3</status>$2'
  );
}

/**
 * Cláusula local previa al tag `<status>` (desde el último separador `,`, `;`, `and`, `while`, `before`, `after`).
 * Evita que `"and reduces Magic Resist"` o `"and it is immune to CC"` contamine un `<status>` previo o independiente.
 */
const LOCAL_NEGATION_RE = /\b(immune to|immunity to|cleans(e|es|ed|ing)|remov(e|es|ed|ing)\s+(?:all\s+)?|cannot be|can't be|ignores?|unaffected(?:\s+by)?|prevents?|cur(e|es|ed|ing)|breaks?\s+free\s+(?:of|from)|reduces?\s+the\s+duration\s+of|no longer)\b/i;
const RECEIVED_OR_TRIGGER_STATUS_RE = /\b(when|whenever|while)\s+[^,;.]*\b(are|is)\s*$/i;
const PASSIVE_EFFECT_MODIFIER_RE = /\b(effects?\s+on\s+[^.]*\b(have their duration|increased|reduced))\b/i;
const SELF_STATUS_AFTER_RE = /^\s*(himself|herself|themselves|itself)\b/i;
const SELF_STATUS_BEFORE_RE = /\b(himself|herself|themselves|itself)\s+is\s*$|^[A-Z][a-zA-Z' ]{1,24}\s+is\s*$/i;
const SELF_CHAMPS_IS_STATUS_RE = /\b(?:Begin (?:Charging|Casting):|Afterwards,|While at full charge,|During this effect,)?[^,;.]*\bis\s+<status>(?:Slowed|Grounded)\b/i;

function localClauseBeforeTag(sent: string, tagIndex: number): string {
  const before = plain(sent.slice(0, tagIndex));
  const parts = before.split(/[,;:]|\b(?:and|but|while|before|after)\b/i);
  return (parts[parts.length - 1] ?? before).trim();
}

export function extractFacts(description: string, tooltip: string): ExtractedFact[] {
  const facts: ExtractedFact[] = [];
  const sentences = strip(tooltip).split(/(?<=[.!?])\s+|<br\s*\/?>/).filter(Boolean);
  const seen = new Set<string>();
  const push = (f: ExtractedFact) => {
    const k = `${f.prop}|${f.value}|${f.condition ?? ''}`;
    if (!seen.has(k)) { seen.add(k); facts.push(f); }
  };

  for (const rawSent of sentences) {
    const sent = mergeSplitStatusTags(rawSent);
    const plainSent = plain(sent);
    const cond = INTERCEPT_CLAUSE.test(plainSent) && /(stopped|interrupted|intercepted)/i.test(plainSent) ? 'INTERCEPTA_DASH' : undefined;

    for (const m of sent.matchAll(/<status>([^<]+)<\/status>/gi)) {
      const v = normalizeStatus(m[1]);
      if (!v) continue;
      const idx = m.index ?? 0;
      const localBefore = localClauseBeforeTag(sent, idx);
      const afterPlain = plain(sent.slice(idx + m[0].length));
      const fullBeforePlain = plain(sent.slice(0, idx));

      // 1. Negación / limpieza / inmunidad / resistencia / remoción en la cláusula local del tag (o inmediatamente después)
      const isConjNegated = /\b(and|or)\s*$/i.test(fullBeforePlain) && LOCAL_NEGATION_RE.test(plain(sent.slice(Math.max(0, idx - 80), idx)));
      const isTrailingGuard = /^\s*(?:immunity|resist(?:ance)?)\b/i.test(afterPlain);
      if (LOCAL_NEGATION_RE.test(localBefore) || isConjNegated || isTrailingGuard) {
        push({ prop: 'REMOVES_OR_RESISTS_STATUS', value: v, method: 'TOOLTIP_STATUS_TAG', confidence: 'BAJA', evidence: plainSent.slice(0, 160) });
        continue;
      }

      // 2. Modificador de duración, efecto recibido sobre sí/aliado o precondición sobre estado previo del objetivo
      //    ("Immobilizing effects on [target]...", "Hitting an Isolated or Immobilized target...", "already Slowed are...", "when enemies are Knocked through...", "Being Immobilized ... ends this Ability")
      if (/^effects?\b/i.test(afterPlain.trim()) && (PASSIVE_EFFECT_MODIFIER_RE.test(plainSent) || /^effects?\s+on\s+(?:[A-Z]\w+|her|him|them|allies)\b/i.test(afterPlain.trim()))) {
        continue;
      }
      if (/\bbeing\s*$/i.test(localBefore) && /\b(?:ends?\s+this|cancels?|interrupts?)\b/i.test(afterPlain)) {
        continue;
      }
      if (/\b(?:hitting|against|already|if\s+(?:the\s+)?(?:target|enemy)\s+is)\s+(?:(?:an?|any|all|nearby|isolated|or)\s+)*$/i.test(fullBeforePlain) && /^(?:Immobilized|Slowed|Stunned|Rooted|Charmed|Feared|Asleep)\b/i.test(m[1].trim())) {
        continue;
      }
      if (/^(?:Immobilized)\s+(?:enemies|targets?)\s+(?:are|take)\b/i.test(`${m[1].trim()} ${afterPlain.trim()}`)) {
        continue;
      }
      if (RECEIVED_OR_TRIGGER_STATUS_RE.test(fullBeforePlain) && /\bthrough\b/i.test(afterPlain.slice(0, 24))) {
        continue;
      }

      // 3. Auto-debuff aplicado al propio lanzador (self-slow / self-ground)
      const beforeTail = fullBeforePlain.split(/[,;:]|\band\b/i).pop()?.trim() ?? '';
      const isSelfSlowOrGround = (v === 'SLOW' || v === 'GROUND') && (
        SELF_STATUS_AFTER_RE.test(afterPlain) ||
        SELF_STATUS_BEFORE_RE.test(beforeTail) ||
        (SELF_CHAMPS_IS_STATUS_RE.test(sent) && /\b(Begin (?:Charging|Casting)|Afterwards|While at full charge)\b/i.test(plainSent)) ||
        /\bis\s+Slowed\b[^.]*\band\s+Grounded\b/i.test(plainSent)
      );
      if (isSelfSlowOrGround) {
        push({ prop: 'SELF_STATUS', value: v, method: 'TOOLTIP_STATUS_TAG', confidence: 'MEDIA', evidence: plainSent.slice(0, 160), condition: 'AUTO_APLICADO' });
        continue;
      }

      const attackOnMarkedKeywordClause = /\battacks?\s+(?:against|on)\s+<keyword\w*>/i.test(sent.slice(0, idx));
      const tagCond = cond ?? (attackOnMarkedKeywordClause ? 'ATAQUE_SOBRE_OBJETIVO_MARCADO' : undefined);

      if (v === 'DISPLACEMENT') {
        const t = m[1].toLowerCase();
        const dir = /pull|drag/.test(t) ? 'TOWARD_SOURCE' : /back|push|away|aside/.test(t) ? 'AWAY_FROM_SOURCE' : null;
        if (dir) push({ prop: 'DISPLACE_DIRECTION', value: dir, method: 'TOOLTIP_STATUS_TAG', confidence: 'MEDIA', evidence: plainSent.slice(0, 160), condition: tagCond });
      }
      push({ prop: 'STATUS', value: v, method: 'TOOLTIP_STATUS_TAG', confidence: 'MEDIA', evidence: plainSent.slice(0, 160), condition: tagCond });
    }

    for (const m of sent.matchAll(/<(magicDamage|physicalDamage|trueDamage)>([^<]*)<\/\1>/gi)) {
      const inner = m[2].trim();
      const idx = m.index ?? 0;
      const beforeTag = localClauseBeforeTag(sent, idx);
      const fullBeforePlain = plain(sent.slice(0, idx));
      const afterTag = plain(sent.slice(idx + m[0].length));
      // Excluir estadísticas planas ("Attack Damage", "Magic Attack Damage"), restauración de maná y mitigación de daño recibido
      if (/\b(?:attack damage|mana)\b/i.test(inner)) continue;
      if (/\b(?:reduc(?:e|es|ed|ing)|less)\b/i.test(beforeTag) && /^\s*taken\b/i.test(afterTag)) continue;
      if (/\brestor(?:e|es|ed|ing)\b/i.test(beforeTag) && /\bmana\b/i.test(afterTag)) continue;

      // Clasificación semántica de sujeto/receptor: distinguir daño sufrido por enemigos vs autoinfligido por el lanzador
      const enemyIsSubject = /\b(?:enemies|enemy|targets?|champions?|foes?|opponents?|units?|victims?)\b[^.!?;]*\b(?:suffers?|takes?|pays?|costs?|loses?)\b/i.test(beforeTag) ||
        /\b(?:enemies|enemy|targets?|champions?|foes?|opponents?|units?|victims?)\b[^.!?;]*$/i.test(fullBeforePlain);
      const casterSelfDamage = !enemyIsSubject && (
        /\b(?:he|she|they|himself|herself|themselves|itself)\s+(?:suffers?|takes?|pays?|loses?)\b/i.test(beforeTag) ||
        /\bto\s+(?:him|her|them)self\b/i.test(afterTag.slice(0, 48)) ||
        /\b(?:pays?|costs?)\s+(?:up\s+to\s+)?$/i.test(beforeTag)
      );
      if (casterSelfDamage) {
        push({ prop: 'SELF_DAMAGE', value: m[1].replace('Damage', '').toUpperCase(), method: 'TOOLTIP_STATUS_TAG', confidence: 'MEDIA', evidence: plainSent.slice(0, 120), condition: 'AUTO_APLICADO' });
        continue;
      }
      push({ prop: 'DAMAGE', value: m[1].replace('Damage', '').toUpperCase(), method: 'TOOLTIP_STATUS_TAG', confidence: 'MEDIA', evidence: plainSent.slice(0, 120), condition: cond });
    }
  }

  const d = plain(description + ' ' + tooltip);
  const pat = (prop: string, re: RegExp, conf: Confidence = 'BAJA') => {
    const m = d.match(re);
    if (m) push({ prop, value: 'true', method: 'DESCRIPTION_PATTERN', confidence: conf, evidence: d.slice(Math.max(0, (m.index ?? 0) - 30), (m.index ?? 0) + 100) });
  };

  // Movilidad propia: analizar cada mención en su frase local para excluir aliados/sombras/mascotas/muros ("allies can click ... to dash", "shadow dashes", "wall of soldiers that charges", "expend charges to deal", "if used while dashing")
  for (const sent of d.split(/(?<=[.!?])\s+/)) {
    const dashRe = /\b((?<!\b(?:if|if used|while)\s+)dashing|dashes|dash(?:ing)?\s+(?:a\s+(?:short|fixed|small)\s+distance|to|toward|towards|forward|backward|across|around|between|through|into|onto|over|away|behind|past|at|in|from)|rushes|lunges|leaps|vaults|charges(?=[,.]?\s+(?:forward|toward|towards|to|in a direction|through|dealing|unstoppably))(?!\s+to\s+deal\b)|launches\s+(?:him|her|them)self|hurls\s+(?:him|her|them)self)\b/gi;
    let foundSelfDash = false;
    for (const m of sent.matchAll(dashRe)) {
      const idx = m.index ?? 0;
      const before = sent.slice(0, idx);
      const after = sent.slice(idx + m[0].length);
      if (/\b(?:enemies|enemy|ally|allies|targets?|champions?|shadow|clones?|pets?|turrets?|soldiers?|packmates?|mist walkers?|voidlings?|spiderlings?)\s+(?:can|may|will|that|who|which|to)?\s*(?:also\s+)?$/i.test(before)) continue;
      if (/\bthey\s+gain\s+the\s+ability\s+to\s*$/i.test(before)) continue;
      if (/\b(?:shadow|clones?|packmates?|soldiers?|wall\s+of[^.!?;]{0,40})\s+(?:that\s+|which\s+)?$/i.test(before)) continue;
      if (/\b(?:click|reactivate|interact)[^.!?;]{0,35}\bto\s*$/i.test(before)) continue;
      if (/\b(?:stop|stops|stopping|block|blocks|blocking|interrupt|interrupts|interrupting|prevent|prevents|preventing|intercept|intercepts|intercepting|cancel|cancels)\b[^.!?;]{0,25}$/i.test(before)) continue;
      if (/\b(?:expend|consume|grants?|gains?|max(?:imum)?|up\s+to|\d+|#)\s+charges\b/i.test(sent.slice(Math.max(0, idx - 30), idx + m[0].length))) continue;
      if (/^\s*alongside\b/i.test(after)) continue;
      push({ prop: 'DASHES_SELF', value: 'true', method: 'DESCRIPTION_PATTERN', confidence: 'BAJA', evidence: sent.slice(Math.max(0, idx - 30), idx + 100) });
      foundSelfDash = true;
      break;
    }
    if (foundSelfDash) break;
  }
  for (const sent of d.split(/(?<=[.!?])\s+/)) {
    const blinkRe = /\b(blinks?|teleport(?:s|ing)?\s+(?:to|toward|towards|across|back|backwards|and|him|her|them|before\b|[\w']+)|teleport(?:s|ing)?(?=[.,!?]|$)|warping\s+backwards|transports\s+[A-Z]\w+\s+to|switch\s+positions\s+with\s+(?:this|his|her|their)\s+shadow|return\s+[A-Z]\w+\s+to\s+(?:her|his|their)\s+starting\s+location|flashes(?!\s+(?:frost|bomb)))\b/gi;
    const m = sent.match(blinkRe);
    if (!m) continue;
    const idx = sent.search(blinkRe);
    const before = sent.slice(Math.max(0, idx - 35), idx);
    const fragment = sent.slice(idx, idx + 80);
    // Excluir teletransportes aplicados sobre aliados/objetivos externos ("teleports the Oathsworn ally", "teleporting the champion back in time")
    if (/\bteleport(?:s|ing)?\s+(?:the\s+(?:oathsworn\s+)?(?:ally|champion|target)|allies?)\b/i.test(fragment)) continue;
    if (/\b(?:flash\s+frost|flash\s+bomb)\b/i.test(fragment)) continue;
    if (/\b(?:prevent|blocks?|stops?)\b[^.!?;]{0,20}$/i.test(before)) continue;
    push({ prop: 'BLINKS_SELF', value: 'true', method: 'DESCRIPTION_PATTERN', confidence: 'BAJA', evidence: sent.slice(Math.max(0, idx - 30), idx + 100) });
    break;
  }

  // Zona / intercepción / muros (evitar "magical barrier" / "protective barrier" / "barrier of starfire")
  pat('INTERCEPTS_DASHES', /\b(stops?|blocks?|interrupts?|prevents?|intercepts?) (enemy |enemies'? |all )?dashes\b/i, 'MEDIA');
  pat('CREATES_ZONE', /\b(field|zone|cage|aura|ring|storm|pool) (around|that|which|at|in)\b/i);
  pat('CREATES_WALL', /\bwall (of|that|which|blocks|at)\b/i);

  // Separar Untargetable vs Invulnerable y evitar atribuir a enemigos lanzados ("makes them Untargetable") o invocaciones ("Tentacles are", "Packmates become")
  pat(
    'UNTARGETABLE',
    /(?<!\b(?:tentacles|packmates|clones?|pets?|turrets?|makes them) )\b(becomes?|becoming|goes?|remain(?:s|ing)?)\s+(?:briefly\s+)?untargetable\b/i,
    'MEDIA'
  );
  pat(
    'INVULNERABLE',
    /(?<!(tentacles are |packmates become ))\b(makes?\s+(?:an\s+)?all(?:y|ies)\s+invulnerable|making\s+them\s+invulnerable|becomes?(?:\s+briefly)?\s+(?:untargetable\s+and\s+)?invulnerable|becoming\s+invulnerable)\b/i,
    'MEDIA'
  );

  // Spell shield y prevenciones de CC (incluye "blocks the next incoming enemy Ability" y "shield prevents Disabling and Immobilizing")
  pat(
    'SPELL_SHIELD',
    /\b(spell shield|blocks the next (?:incoming )?(?:enemy )?(?:ability|spell)|shield prevents (?:disabling|immobilizing))\b/i,
    'MEDIA'
  );

  // Imparable / inmunidad a CC propia (excluye mascotas/torretas con sujeto "it is immune")
  pat(
    'UNSTOPPABLE',
    /\b(unstoppable|unstoppably|crowd control immunity|(?:immune|immunity) to (?:all )?(?:crowd control|disables|immobilizing))\b/i,
    'MEDIA'
  );
  // Si UNSTOPPABLE viene de sujeto no-campeón como "and it is immune to crowd control", removerlo
  for (let i = facts.length - 1; i >= 0; i--) {
    if (facts[i].prop === 'UNSTOPPABLE' && /\bit is immune to (?:all )?(?:crowd control|disables)\b/i.test(facts[i].evidence)) {
      facts.splice(i, 1);
    }
  }

  // Limpieza real (activos, gerundios, participios)
  pat(
    'CLEANSES',
    /\b(cleans(?:e|es|ed|ing)|remov(?:e|es|ed|ing) all (?:crowd control|disables|disabling)|breaks? free of all (?:slows|crowd control|disables))\b/i
  );

  // Estampa / aturdimiento por colisión estrictamente contra muro o terreno (nunca colisión contra campeón)
  pat(
    'COLLISION_STUN',
    /\b((?:collid(?:e|es|ing) with|slams? (?:them )?into|tackles? (?:them )?into|into|hits?) (?:a |an |any |the )?(?:wall|terrain))\b[^.]{0,120}\b(stun|stuns|stunned|stunning)\b/i
  );

  // Canalizaciones reales (excluir interrupciones a canales enemigos y expresiones temáticas como "channels the spirit")
  for (const sent of d.split(/(?<=[.!?])\s+/)) {
    let foundChannel = false;
    for (const m of sent.matchAll(/\bchannel(s|ed|ing)?\b/gi)) {
      const idx = m.index ?? 0;
      const before = sent.slice(Math.max(0, idx - 35), idx);
      const after = sent.slice(idx + m[0].length, idx + m[0].length + 25);
      if (/\binterrupt(?:s|ed|ing)?\s+(?:enemy\s+)?$/i.test(before)) continue;
      if (/^\s+the\s+spirit\b/i.test(after)) continue;
      push({ prop: 'CHANNELED', value: 'true', method: 'DESCRIPTION_PATTERN', confidence: 'BAJA', evidence: sent.slice(Math.max(0, idx - 30), idx + 100) });
      foundChannel = true;
      break;
    }
    if (foundChannel) break;
  }
  pat('REQUIRES_CAST_DELAY', /\b(after a (short )?delay|delayed)\b/i);

  // Estados nombrados en texto plano (sin tag). Confianza baja: excluye inmunidad/remoción/auto-debuff y sustantivos físicos ("the ground").
  const WORDS: Array<[RegExp, string]> = [
    [/\bstun(s|ning|ned)?\b/i, 'STUN'],
    [/\bknock(s|ing|ed)? (\w+ ){0,3}up\b|\bairborne\b/i, 'KNOCKUP'],
    [/\bknock(s|ing|ed)? (\w+ ){0,3}(back|away|aside)\b/i, 'DISPLACEMENT'],
    [/\b(pull|pulls|pulling|drags?|dragging)\b/i, 'DISPLACEMENT'],
    [/\broot(s|ed|ing)?\b/i, 'ROOT'],
    [/\bslow(s|ed|ing)?\b/i, 'SLOW'],
    [/\bsilenc(e|es|ed|ing)\b/i, 'SILENCE'],
    [/\bcharm(s|ed|ing)?\b/i, 'CHARM'],
    [/\bfear(s|ed|ing)?\b|\bflee\b/i, 'FEAR'],
    [/\btaunt(s|ed|ing)?\b/i, 'TAUNT'],
    [/\bsuppress(es|ed|ing)?\b/i, 'SUPPRESSION'],
    // GROUND como estado de juego, jamás "the/to/into/onto/on/from/area of ground"
    [/(?<!\b(?:the|to|into|onto|on|from|of|above|below|across|through)\s+)\b(grounded|grounding|grounds (?:them|enemies|targets?))\b/i, 'GROUND'],
    [/\bpolymorph/i, 'POLYMORPH'],
    [/\b(sleep|asleep|drowsy)\b/i, 'SLEEP'],
    [/\bblind(s|ed|ing)?\b(?! speed)/i, 'BLIND'],
  ];

  const TEXT_NEGATED_RE = /\b(immune|removes?|removing|cleans(e|es|ed|ing)|cannot be|can't be|ignores?|unaffected|prevents?|breaks? free)\b/i;
  const SELF_TEXT_RE = /\b(roots?|slows?) (?:himself|herself|themselves|itself)\b|\brecoil knocks\b|\bpulls (?:himself|herself|themselves) to\b|\bpulls back (?:her|his) (?:orb|weapon|projectile)\b|\bpulls up a shield\b|\bdrags (?:a |an )?(?:\w+ ){0,2}(?:star|meteor|boulder)\b|\bto (?:a different|another) (?:dimension|realm)\b|\bnon-champions\b|\bdamage a stunned enemy\b/i;

  for (const sent of plain(description).split(/(?<=[.!?])\s+/)) {
    if (TEXT_NEGATED_RE.test(sent)) continue;
    for (const [re, v] of WORDS) {
      if (!re.test(sent)) continue;
      if (SELF_TEXT_RE.test(sent)) {
        // Excluir falsos positivos lingüísticos / nombres propios / auto-efectos de texto plano
        if (v === 'DISPLACEMENT' || v === 'ROOT' || v === 'SLOW' || v === 'STUN' || v === 'FEAR') continue;
      }
      if (v === 'SLOW' && /\benemies slowed by\b/i.test(sent)) continue;
      if (v === 'FEAR' && /\b(?:Their|His|Her) Fear\b/.test(sent) && !/\bfear(?:s|ed|ing)?\s+(?:enemies|targets?|them|nearby)\b/i.test(sent)) continue;
      if (v === 'ROOT' && /\b[A-Z][a-z]+\s+Roots\b/.test(sent) && !/\broot(?:s|ed|ing)?\b/i.test(sent.replace(/\b[A-Z][a-z]+\s+Roots\b/g, ''))) continue;
      if (v === 'DISPLACEMENT' && /\bpull\b[^.]*\bto his\b/i.test(sent)) continue;
      push({
        prop: 'STATUS_TEXT',
        value: v,
        method: 'DESCRIPTION_PATTERN',
        confidence: 'BAJA',
        evidence: sent.slice(0, 120),
        condition: /\b(if|when|while|after|next|empowered|enhanced|bonus|second|recast)\b/i.test(sent) ? 'CONDICIONAL_EN_TEXTO' : undefined,
      });
    }
  }

  // Tipo de aplicación (evitar "fire" como sustantivo — "breathing fire", "cone of fire" — y autolanzamientos)
  pat(
    'DELIVERY_PROJECTILE',
    /\b(fires|\bto fire\b|\bfire (?:a|an|the|out|up|four|multiple|several)\b|launch(?:es)? (?!himself|herself|themselves)|throws?|hurls?|shoots?|skillshot|projectile|bolt|missile|sends? (?:out )?an?)\b/i
  );
  pat('DELIVERY_TARGETED', /\b(target(ed)? (enemy|ally|champion|unit)|on(to)? (an? )?(target|enemy)|at (an? )?(target|enemy)|the target)\b/i);
  pat('DELIVERY_AREA', /\b(in an? (large |small )?(area|radius)|around (her|him|them|itself|the target)|nearby (enemies|units)|explodes?|area)\b/i);
  pat('DELIVERY_LINE', /\b(in a line|beam|cone|straight line|forward)\b/i);
  pat('DELIVERY_AURA', /\baura\b/i);
  pat('DELIVERY_TRAP', /\b(trap|mine|plants?|places?|deploys?)\b/i);
  pat('INTERRUPTS_CHANNEL', /\binterrupt(?:s|ed|ing)?\s+(?:enemy\s+)?channels?\b/i, 'MEDIA');
  pat('INTERRUPTS_TARGET', /\binterrupt(s|ed|ing)?\b/i);
  pat('SELF_COST', /\bspend(?:s|ing)?\s+(?:up\s+to\s+)?(?:#|\d+%?)\s+(?:(?:of\s+)?(?:his|her|their|its|current|max(?:imum)?)\s+)?health\b/i, 'MEDIA');
  pat('RECAST', /\b(recast|second cast|can be reactivated|reactivat)/i);
  pat('ACTIVATION_CONDITION', /\b(if|when|while|against|on) (the )?(target|enemy|enemies|she|he|it)[^.]{0,60}\b(is|are|has|have|hit|marked|below|above)\b/i);
  return facts;
}
