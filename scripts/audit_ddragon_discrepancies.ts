/**
 * Auditoría de discrepancias perfil mecánico ↔ Data Dragon 16.24.1.
 * Cada caso se clasifica con una regla general y evidencia textual. No modifica los perfiles:
 * el modelo (abilityModels) ya combina ambas fuentes, y la resolución queda documentada.
 */
import fs from 'node:fs';
import { ALL_173_ABILITY_PROFILES } from '../src/utils/abilityProfilesData';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const dd = JSON.parse(fs.readFileSync('src/data/ddragonAbilityFacts.json', 'utf8'));
const ddById = new Map<string, any>(Object.entries(dd.champions).map(([k, v]) => [norm(k), v]));

/** Estados que el perfil usa pero que los tags <status> de Data Dragon no pueden expresar */
const OUT_OF_VOCAB = new Set(['STEALTH', 'ARMOR_REDUCTION', 'MR_REDUCTION', 'POISON', 'MARK', 'BLEED', 'TRUE_DAMAGE', 'PERCENT_HP_DAMAGE', 'SHIELD', 'ANTI_HEAL', 'DAMAGE_AMPLIFICATION', 'IMMOBILIZED']);
const HARD = new Set(['STUN', 'ROOT', 'KNOCKUP', 'SUPPRESSION', 'CHARM', 'FEAR', 'TAUNT', 'SLEEP', 'POLYMORPH', 'DISPLACEMENT']);

type Cls = 'DIFERENCIA_DE_ALCANCE' | 'TOOLTIP_INCOMPLETO' | 'EFECTO_IMPLICITO_O_CONDICIONAL' | 'DATO_DESACTUALIZADO' | 'ERROR_DEL_PERFIL' | 'ERROR_DE_EXTRACCION' | 'REQUIERE_VERIFICACION';
interface Item { champion: string; slot: string; state: string; direction: 'SOLO_PERFIL' | 'SOLO_DATA_DRAGON'; class: Cls; evidence: string; resolution: string }

const rows: { id: string; slot: string; profile: Set<string>; profName?: string; tags: Map<string, any[]>; text: Map<string, any[]>; ab: any }[] = [];
for (const [pid, prof] of Object.entries(ALL_173_ABILITY_PROFILES)) {
  const c = ddById.get(norm(pid)); if (!c) continue;
  for (const slot of ['Q', 'W', 'E', 'R']) {
    const ab = c.abilities.find((a: any) => a.slot === slot);
    const ps = prof.appliesStates.filter(s => s.abilityKey === slot);
    const tags = new Map<string, any[]>(), text = new Map<string, any[]>();
    for (const f of ab.facts) {
      if (f.prop === 'STATUS') tags.set(f.value, [...(tags.get(f.value) ?? []), f]);
      if (f.prop === 'STATUS_TEXT') text.set(f.value, [...(text.get(f.value) ?? []), f]);
    }
    rows.push({ id: norm(pid), slot, profile: new Set(ps.map(s => String(s.state))), profName: ps[0]?.abilityName, tags, text, ab });
  }
}
// Cobertura global del perfil por estado (para decidir alcance sistemático)
const bothBy: Record<string, number> = {}, ddOnlyBy: Record<string, number> = {};
for (const r of rows) for (const [st, fs_] of r.tags) {
  if (!fs_.some(f => !f.condition)) continue;
  if (r.profile.has(st)) bothBy[st] = (bothBy[st] ?? 0) + 1; else ddOnlyBy[st] = (ddOnlyBy[st] ?? 0) + 1;
}

const items: Item[] = [];
for (const r of rows) {
  const desc = (r.ab.description as string).toLowerCase();
  for (const st of r.profile) {
    if (r.tags.get(st)?.some(f => !f.condition)) continue;
    const base = { champion: r.id, slot: r.slot, state: st, direction: 'SOLO_PERFIL' as const };
    const t = r.text.get(st);
    if (r.profName && norm(r.profName) !== norm(r.ab.name)) items.push({ ...base, class: 'DATO_DESACTUALIZADO', evidence: `Nombre en perfil "${r.profName}" ≠ 16.24.1 "${r.ab.name}"`, resolution: 'Requiere revisar el perfil contra el parche 16.24.1' });
    else if (OUT_OF_VOCAB.has(st)) items.push({ ...base, class: 'DIFERENCIA_DE_ALCANCE', evidence: `${st} no se expresa mediante tags <status> de Data Dragon`, resolution: 'Se conserva el estado del perfil; no hay fuente cruzada disponible' });
    else if (t) items.push({ ...base, class: t.some((f: any) => f.condition) ? 'EFECTO_IMPLICITO_O_CONDICIONAL' : 'TOOLTIP_INCOMPLETO', evidence: `La descripción oficial lo nombra sin tag <status>: "${t[0].evidence}"`, resolution: 'Confirmado por texto (confianza baja); se conserva el estado del perfil' });
    else items.push({ ...base, class: 'REQUIERE_VERIFICACION', evidence: `Ni la descripción ni los tags de 16.24.1 mencionan ${st}`, resolution: 'Se conserva el estado del perfil marcado como una sola fuente; no se corrige sin evidencia' });
  }
  for (const [st, fl] of r.tags) {
    if (r.profile.has(st)) continue;
    const base = { champion: r.id, slot: r.slot, state: st, direction: 'SOLO_DATA_DRAGON' as const };
    const uncond = fl.some((f: any) => !f.condition);
    const ev = fl[0].evidence;
    if (!uncond) items.push({ ...base, class: 'EFECTO_IMPLICITO_O_CONDICIONAL', evidence: `El tag aparece solo en una cláusula condicional: "${ev}"`, resolution: 'El modelo lo trata como efecto condicional (zona/intercepción), no como control base' });
    else if (/\b(if|when|while|after|next|empowered|enhanced|second|recast|instead|unless|or be|collid\w*|hit a wall|walls?|terrain|minions?|monsters?|allies|ally)\b/i.test(ev)) items.push({ ...base, class: 'EFECTO_IMPLICITO_O_CONDICIONAL', evidence: `Tag con condición en la misma frase: "${ev}"`, resolution: 'El modelo incorpora el estado como hecho de Data Dragon; la condición queda en la evidencia' });
    else {
      const cov = (bothBy[st] ?? 0) / ((bothBy[st] ?? 0) + (ddOnlyBy[st] ?? 0));
      if (HARD.has(st) && cov >= 0.7) items.push({ ...base, class: 'ERROR_DEL_PERFIL', evidence: `Tag <status> incondicional de Riot: "${ev}"; el perfil cubre el ${Math.round(cov * 100)}% de los casos de ${st}, esta es una omisión`, resolution: 'Resuelto en el modelo: se incorpora el tag oficial (fuente DATA_DRAGON). El archivo del perfil no se reescribe automáticamente' });
      else items.push({ ...base, class: 'DIFERENCIA_DE_ALCANCE', evidence: `El perfil no sigue sistemáticamente ${st} (${Math.round(cov * 100)}% de cobertura); tag: "${ev}"`, resolution: 'El modelo incorpora el tag oficial como hecho de Data Dragon' });
    }
  }
}
const byClass: Record<string, number> = {};
for (const i of items) byClass[i.class] = (byClass[i.class] ?? 0) + 1;
fs.writeFileSync('src/data/ddragonDiscrepancies.json', JSON.stringify({ version: dd.version, note: 'Clasificación automática por reglas generales con evidencia textual. No sobrescribe perfiles.', total: items.length, byClass, items }, null, 1));
console.log(`Discrepancias: ${items.length}`, byClass);
