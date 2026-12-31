/**
 * Razonador de runas y camino de ítems para el final del draft. Sin recomendaciones fijas por campeón:
 *  1. Candidatos = lo que el campeón+rol realmente juega en Diamante 4+ (ladderBuilds.json) con muestra suficiente.
 *  2. Cada candidato se puntúa con su evidencia (win rate contraído) y con su ENCAJE con la situación: la comp aliada y la
 *     rival se leen de las capacidades verificadas de cada campeón (daño AP/AD, frontline, control, movilidad, rango, explosivo).
 *  3. La función de cada runa se lee del texto oficial de Data Dragon (no hay tabla de runas por campeón).
 *  4. Los ítems vienen de lo que el campeón construye (inventario final), ajustado por los contextos reales del ladder
 *     (vs AP/AD, vs campeón concreto, con aliado) y por las necesidades del kit rival (anti-curación, armadura, RM, penetración…).
 * Todo devuelve CÓDIGOS de razón (con parámetros) para que la interfaz los traduzca; nada se inventa sin dato.
 */
import type { Role } from '../types';
import type { CompactBuild } from '../ladder/builds';
import { getChampionCapabilities, normalizeId } from '../utils/championCapabilities';
import type { ItemCatalog, ItemInfo, RuneCatalog, RuneInfo } from './itemCatalog';
import { classifyItem, computeNeeds, enemyTraits, itemExclusiveGroup, type ItemNeed } from './buildAdvisor';
import { eligibleCompletedItems, eligibleSituationalComponents } from './itemSemantics';
import {
  buildItemEvidence,
  resolveChampionBuildProfile,
  semanticNeedFitScore,
  theoreticalItemFitsProfile,
  type ChampionBuildProfile,
  type ItemEvidence,
} from './buildEngine';
import DD from '../data/ddragonAbilityFacts.json';

const FACTS = (DD as unknown as { champions: Record<string, { tags?: string[] }> }).champions;
const tagsOf = (id: string): string[] => FACTS[id]?.tags ?? Object.entries(FACTS).find(([k]) => normalizeId(k) === normalizeId(id))?.[1]?.tags ?? [];

// ───────────── Lectura de la comp ─────────────
export interface TeamProfile {
  size: number;
  /** Fracción del daño que es mágico / físico (0..1). */
  ap: number; ad: number;
  frontline: number; hardCc: number; burst: number; poke: number; mobile: number; autoAttackers: number;
}
export function teamProfile(ids: string[]): TeamProfile {
  const p: TeamProfile = { size: 0, ap: 0, ad: 0, frontline: 0, hardCc: 0, burst: 0, poke: 0, mobile: 0, autoAttackers: 0 };
  for (const id of ids.filter(Boolean)) {
    p.size++;
    const c = getChampionCapabilities(id); const tags = tagsOf(id);
    const st = c.damageProfile.primaryStyle;
    if (st === 'MAGIC') p.ap++; else if (st === 'PHYSICAL') p.ad++; else { p.ap += 0.5; p.ad += 0.5; }
    if (tags.includes('Tank') || c.utility.inflatedResistancesTank) p.frontline++;
    const cc = c.crowdControl;
    if ([cc.hasKnockup, cc.hasSuppression, cc.hasHook, cc.hasWallStun, cc.hasPerimeterStun, cc.hasBanishToRealm].filter(Boolean).length >= 1) p.hardCc++;
    if (tags.includes('Assassin') || c.offensive.hasDelayedExecute) p.burst++;
    if ((c.attackProfile?.teamfightRange ?? c.attackRange) >= 550 && !tags.includes('Tank')) p.poke++;
    if (c.mobility.dashIntensity !== 'NONE' || c.mobility.hasBlinks) p.mobile++;
    if (c.offensive.isAutoAttackReliant) p.autoAttackers++;
  }
  if (p.size > 0) { const t = p.ap + p.ad || 1; p.ap /= t; p.ad /= t; }
  return p;
}

// ───────────── Función de cada runa (texto oficial) ─────────────
export type Trait = 'burst' | 'sustained' | 'mobility' | 'durability' | 'poke' | 'utility';
export const TRAITS: Trait[] = ['burst', 'sustained', 'mobility', 'durability', 'poke', 'utility'];
type Vec = Record<Trait, number>;
const zero = (): Vec => ({ burst: 0, sustained: 0, mobility: 0, durability: 0, poke: 0, utility: 0 });

/** Qué hace una runa, leído de su descripción oficial más un prior suave por su árbol. */
export function runeTraits(r: RuneInfo, treeName: string): Vec {
  const t = zero(); const d = r.desc.toLowerCase();
  const hit = (re: RegExp) => (re.test(d) ? 1 : 0);
  t.mobility += hit(/movement speed|move speed|\bms\b|dash|haste|slow resist|unslow/);
  t.durability += hit(/\bheal|shield|\b(?:armor|magic resist)\b|resistances|restoration|max(?:imum)? health|permanent|damage reduction/);
  t.burst += hit(/separate (?:attacks|abilities)|bonus (?:adaptive |true )?damage|execute|below \d+% health|burst|cooldown.*reset|take down/);
  t.sustained += hit(/attack speed|stacks?|empower|in combat|per (?:stack|hit)|each (?:attack|hit)|on-hit|burns? them over time|increasing amounts|restore.*(?:mana|energy)/);
  t.poke += hit(/ranged|at range|from afar|bolt|orb|comet|summon|projectile|ability hit|first ability|damaging a champion with an ability/);
  t.utility += hit(/gold|free boots|elixir|potion|cooldown|item|ally|allies|teammate|cheaper|experience|ignite|slow(?:s|ing)? (?:the )?target|immobiliz/);
  const n = treeName.toLowerCase();
  const prior = n.includes('domination') ? { burst: 0.6 } : n.includes('precision') ? { sustained: 0.6 } : n.includes('sorcery') ? { poke: 0.4, mobility: 0.3 } : n.includes('resolve') ? { durability: 0.6 } : n.includes('inspiration') ? { utility: 0.5 } : {};
  for (const [k, v] of Object.entries(prior)) t[k as Trait] += v as number;
  return t;
}

// ───────────── Qué pide la situación ─────────────
export interface Needs extends Vec { }
/** Qué le conviene a este jugador según su propio kit, su equipo y el rival. 0..~1.5 por rasgo. */
export function situationNeeds(own: string, ally: TeamProfile, enemy: TeamProfile): Needs {
  const c = getChampionCapabilities(own); const tags = tagsOf(own);
  const melee = c.isMelee; const range = c.attackProfile?.teamfightRange ?? c.attackRange;
  const e = Math.max(1, enemy.size);
  const n = zero();
  const squishy = 1 - Math.min(1, enemy.frontline / Math.max(2, e * 0.6));
  n.burst = 0.3 + squishy * 0.9 + (tags.includes('Assassin') ? 0.4 : 0) - Math.min(0.5, enemy.frontline * 0.15);
  n.sustained = 0.3 + Math.min(1, enemy.frontline / 2) * 0.8 + (c.offensive.isAutoAttackReliant ? 0.4 : 0) - enemy.burst * 0.1;
  n.mobility = 0.2 + (enemy.hardCc / e) * 0.9 + (melee ? 0.35 : 0) + (enemy.poke / e) * 0.4 - (c.mobility.dashIntensity === 'HIGH' ? 0.4 : 0);
  n.durability = 0.2 + (enemy.burst / e) * 1.0 + (enemy.hardCc / e) * 0.3 + (c.utility.lowMobilitySquishy ? 0.3 : 0) + (tags.includes('Tank') ? 0.4 : 0) + Math.max(0, 0.4 - ally.frontline * 0.2);
  n.poke = 0.1 + (range >= 550 ? 0.5 : 0) + (enemy.poke / e) * 0.3 + (enemy.mobile / e < 0.4 ? 0.2 : 0);
  n.utility = 0.2 + (ally.size ? 0.2 : 0);
  return n;
}

// ───────────── Opciones de runas ─────────────
export type WhyCode = { code: 'longFights' | 'burst' | 'mobility' | 'tank' | 'poke' | 'utility' | 'evidence' | 'lowSample'; params?: Record<string, string | number> };
export interface RuneOption {
  keystoneId: number; keystone: string; tree: string; secondaryTree: string | null;
  main: string[]; sub: string[]; shards: number[] | null;
  /** Ids de la página completa (para importarla al cliente): árbol principal, secundario y las 6 runas (4 + 2). */
  pageIds: { primary: number; secondary: number; main: number[]; sub: number[] } | null;
  games: number; pickRate: number; winRate: number;
  /** Rasgo dominante del encaje (define la etiqueta de la opción). */
  focus: Trait; why: WhyCode[]; score: number;
  /** true cuando proviene de la opción opt-in lowSampleRunes (muestra dividida: n_ks < 25, ≥ 8 y ≥ 30%). */
  lowSample?: boolean;
  /** true cuando no hay página completa en b.pages (datos parciales; nunca se inventan runas). */
  partial?: boolean;
}
export interface RecommendRunesOptions {
  /** OFF por defecto: cuando ninguna keystone alcanza 25 partidas, devuelve la más frecuente si cumple n≥8 y share≥30%. */
  lowSampleRunes?: boolean;
}
export const MIN_RUNE_KEYSTONE_GAMES = 25;
export const MIN_RUNE_KEYSTONE_SHARE = 0.05;
export const LOW_SAMPLE_RUNE_MIN_GAMES = 8;
export const LOW_SAMPLE_RUNE_MIN_SHARE = 0.30;

const K = 25;
const shrunk = (n: number, w: number, k = K) => (w + 0.5 * k) / (n + k);

export function recommendRunes(
  b: CompactBuild,
  runes: RuneCatalog | null,
  needs: Needs,
  max = 4,
  opts?: RecommendRunesOptions,
): RuneOption[] {
  if (!runes || b.keystones.length === 0) return [];
  const nm = (id: number) => runes.runes.get(id)?.name ?? `#${id}`;
  let cands = b.keystones.filter(([, n]) => n >= MIN_RUNE_KEYSTONE_GAMES && n / b.n >= MIN_RUNE_KEYSTONE_SHARE);
  let usedLowSampleFallback = false;
  if (cands.length === 0 && opts?.lowSampleRunes) {
    const topKs = [...b.keystones].sort((a, c) => c[1] - a[1])[0];
    if (topKs && topKs[1] >= LOW_SAMPLE_RUNE_MIN_GAMES && b.n > 0 && topKs[1] / b.n >= LOW_SAMPLE_RUNE_MIN_SHARE) {
      cands = [topKs];
      usedLowSampleFallback = true;
    }
  }
  if (cands.length === 0) return [];
  const rows = cands.map(([id, n, w]) => {
    const info = runes.runes.get(id); const tree = runes.trees.get(info?.tree ?? 0) ?? '';
    const page = b.pages.filter((p) => p.main[0] === id).sort((a, c) => c.n - a.n)[0];
    // La función de la página: la de su keystone, con aporte de las runas del resto de la página.
    const tr = info ? runeTraits(info, tree) : zero();
    const rest = page ? [...page.main.slice(1), ...page.sub].map((rid) => runes.runes.get(rid)).filter((x): x is RuneInfo => !!x) : [];
    for (const r of rest) { const rt = runeTraits(r, runes.trees.get(r.tree) ?? ''); for (const k of TRAITS) tr[k] += rt[k] * 0.25; }
    const fit = TRAITS.reduce((a, k) => a + needs[k] * tr[k], 0);
    const topTrait = TRAITS.map((k) => ({ k, v: needs[k] * tr[k] })).sort((a, c) => c.v - a.v)[0].k;
    return { id, n, w, info, tree, page, tr, fit, topTrait, wr: shrunk(n, w, 80) };
  });
  const meanFit = rows.reduce((a, r) => a + r.fit, 0) / rows.length;
  const meanWr = rows.reduce((a, r) => a + r.wr, 0) / rows.length;
  const spreadFit = Math.max(0.0001, Math.max(...rows.map((r) => Math.abs(r.fit - meanFit))));
  const shards = b.shards?.[0]?.ids ?? null;
  const out: RuneOption[] = rows.map((r) => {
    // Evidencia (win rate) pesa 55%, encaje con la situación 45%; en puntos porcentuales equivalentes.
    const score = (r.wr - meanWr) * 100 * 0.55 + ((r.fit - meanFit) / spreadFit) * 2 * 0.45 + Math.log10(r.n / b.n + 0.01);
    const why: WhyCode[] = [];
    const code: Record<Trait, WhyCode['code']> = { sustained: 'longFights', burst: 'burst', mobility: 'mobility', durability: 'tank', poke: 'poke', utility: 'utility' };
    if (r.fit >= meanFit) why.push({ code: code[r.topTrait] });
    why.push({ code: 'evidence', params: { wr: Math.round(((r.w / r.n) || 0) * 1000) / 10, n: Math.round(r.n) } });
    if (r.n < 40 || usedLowSampleFallback) why.push({ code: 'lowSample' });
    const opt: RuneOption = {
      keystoneId: r.id, keystone: r.info?.name ?? `#${r.id}`, tree: r.tree,
      secondaryTree: r.page ? runes.trees.get(r.page.secondary) ?? null : null,
      main: r.page ? r.page.main.slice(1).map(nm) : [], sub: r.page ? r.page.sub.map(nm) : [], shards,
      pageIds: r.page ? { primary: r.page.primary, secondary: r.page.secondary, main: [...r.page.main], sub: [...r.page.sub] } : null,
      games: Math.round(r.n), pickRate: Math.round((r.n / b.n) * 1000) / 10, winRate: Math.round((r.w / r.n) * 1000) / 10,
      focus: r.topTrait, why, score,
    };
    if (usedLowSampleFallback) opt.lowSample = true;
    if (!r.page) opt.partial = true;
    return opt;
  });
  return out.sort((a, c) => c.score - a.score).slice(0, max);
}

// ───────────── Camino de ítems ─────────────
export type ItemWhy = { code: 'popular' | 'ctxLift' | 'need' | 'altCore' | 'boots'; params?: Record<string, string | number> };
export interface PathItem {
  id: number;
  name: string;
  pickRate?: number;
  winRate?: number;
  why: ItemWhy[];
  evidence?: ItemEvidence;
}
export interface SituationalSuggestion {
  id: number;
  name: string;
  need: ItemNeed;
  isComponent: boolean;
  evidence: ItemEvidence;
}
export interface BuildOption {
  key: 'standard' | 'adapted' | 'alt';
  items: PathItem[];
  boots: PathItem | null;
  summary: ItemNeed[];
  ownDamage: 'AP' | 'AD' | 'MIX';
  profile?: ChampionBuildProfile;
  /** Sugerencias situacionales (componentes reales o ítems teóricos de 0 partidas) separadas de la build histórica. */
  situational?: SituationalSuggestion[];
  /** Necesidades del draft sin cobertura histórica ni alternativa teórica compatible. */
  uncoveredNeeds?: ItemNeed[];
}

export interface ItemCtx {
  adjustments: {
    key: string;
    label: string;
    up: { id: number; lift: number; games?: number; winRate?: number }[];
    down: { id: number; lift: number; games?: number; winRate?: number }[];
    raw: number;
  }[];
  isFallbackToPrimary?: boolean;
  lowSample?: boolean;
}

export function recommendBuilds(b: CompactBuild, items: ItemCatalog | null, champion: string, enemies: string[], ctx: ItemCtx): BuildOption[] {
  if (!items) return [];
  const byId = new Map(items.items.map((i) => [i.id, i]));
  const rows = b.items.map(([id, n, w]) => ({ id, n, w, it: byId.get(String(id)) })).filter((r): r is typeof r & { it: ItemInfo } => !!r.it);
  const finals = rows.filter((r) => classifyItem(r.it).completed);
  const compRows = rows.filter((r) => classifyItem(r.it).situationalComponent);
  const bootsRows = rows.filter((r) => r.it.tags.includes('Boots') && r.it.goldTotal >= 800 && r.it.purchasable && r.it.onSummonersRift);
  if (finals.length === 0) return [];

  const profile = resolveChampionBuildProfile(champion, b, byId, {
    isFallbackToPrimary: ctx.isFallbackToPrimary,
    lowSample: ctx.lowSample,
  });
  const ownDamage: BuildOption['ownDamage'] = profile.damageProfile === 'MAGIC'
    ? 'AP'
    : profile.damageProfile === 'PHYSICAL'
      ? 'AD'
      : 'MIX';

  const makeEvidence = (r: { n: number; w: number }, prov: ItemEvidence['provenance'] = 'LADDER_HISTORY', contextRaw?: number): ItemEvidence =>
    buildItemEvidence({
      build: b,
      itemGamesWeighted: r.n,
      itemWinsWeighted: r.w,
      provenance: prov,
      isFallbackToPrimary: ctx.isFallbackToPrimary,
      contextRaw,
    });

  const pi = (r: { id: number; n: number; w: number; it: ItemInfo }, why: ItemWhy[]): PathItem => ({
    id: r.id,
    name: r.it.name,
    pickRate: Math.round((r.n / b.n) * 1000) / 10,
    winRate: Math.round((r.w / r.n) * 1000) / 10,
    why,
    evidence: makeEvidence(r, 'LADDER_HISTORY'),
  });

  const popular = [...finals].sort((a, c) => c.n - a.n);
  const pickUniqueItems = <T extends { id: number }>(list: T[], limit: number, seed: T[] = []): T[] => {
    const outList: T[] = [...seed];
    const usedIds = new Set<number>(seed.map((x) => x.id));
    const usedGroups = new Set<string>();
    for (const s of seed) {
      const info = byId.get(String(s.id));
      const g = info ? itemExclusiveGroup(info) : null;
      if (g) usedGroups.add(g);
    }
    for (const item of list) {
      if (outList.length >= limit) break;
      if (usedIds.has(item.id)) continue;
      const info = byId.get(String(item.id));
      const g = info ? itemExclusiveGroup(info) : null;
      if (g && usedGroups.has(g)) continue;
      usedIds.add(item.id);
      if (g) usedGroups.add(g);
      outList.push(item);
    }
    return outList;
  };
  const std = pickUniqueItems(popular, 5).map((r) => pi(r, [{ code: 'popular' }]));
  const bestBoots = (needArmor: boolean, needMr: boolean) => {
    const sc = (r: (typeof bootsRows)[number]) => shrunk(r.n, r.w) * 100 + Math.log10(r.n / b.n + 0.01) + (needArmor ? (r.it.stats.FlatArmorMod ?? 0) / 10 : 0) + (needMr ? (r.it.stats.FlatSpellBlockMod ?? 0) / 10 : 0);
    const r = [...bootsRows].filter((x) => x.n / b.n >= 0.05).sort((a, c) => sc(c) - sc(a))[0];
    return r ? pi(r, [{ code: 'boots' }]) : null;
  };
  const out: BuildOption[] = [{ key: 'standard', items: std, boots: bestBoots(false, false), summary: [], ownDamage, profile }];

  // Adaptada: SOLO evidencia histórica del campeón+rol + lifts reales del ladder (sin fallbacks globales de 0 partidas).
  const hasHistoricalArmorPen = finals.some((r) => classifyItem(r.it).properties.includes('ARMOR_PEN_PCT') && r.n / b.n >= 0.03);
  const hasHistoricalMagicPen = finals.some((r) => classifyItem(r.it).properties.includes('MAGIC_PEN_PCT') && r.n / b.n >= 0.03);
  const tr = enemyTraits(enemies);
  const needs = computeNeeds(profile.damageProfile, tr, {
    playstyle: profile.playstyle,
    hasHistoricalArmorPen,
    hasHistoricalMagicPen,
  }).filter((n) => n.weight >= 0.4);

  const score = new Map<number, { s: number; why: ItemWhy[]; ctxRaw?: number; ctxGames?: number; ctxWins?: number }>();
  const bump = (id: number, s: number, w: ItemWhy, ctxMeta?: { raw: number; games?: number; winRate?: number }) => {
    const e = score.get(id) ?? { s: 0, why: [] };
    e.s += s;
    e.why.push(w);
    if (ctxMeta) {
      e.ctxRaw = Math.max(e.ctxRaw ?? 0, ctxMeta.raw);
      if (typeof ctxMeta.games === 'number' && ctxMeta.games > (e.ctxGames ?? 0)) {
        e.ctxGames = ctxMeta.games;
        if (typeof ctxMeta.winRate === 'number') e.ctxWins = ctxMeta.games * ctxMeta.winRate;
      }
    }
    score.set(id, e);
  };

  for (const r of finals) bump(r.id, (r.n / b.n) * 2, { code: 'popular' });
  for (const a of ctx.adjustments) {
    for (const u of a.up) {
      const info = byId.get(String(u.id));
      if (!info || !classifyItem(info).completed) continue;
      bump(u.id, u.lift * 6 * Math.min(1, a.raw / 40), { code: 'ctxLift', params: { ctx: a.key, pp: Math.round(u.lift * 100) } }, { raw: a.raw, games: u.games, winRate: u.winRate });
    }
    for (const d of a.down) {
      if (!score.has(d.id)) continue;
      const info = byId.get(String(d.id));
      if (!info || !classifyItem(info).completed) continue;
      bump(d.id, d.lift * 4 * Math.min(1, a.raw / 40), { code: 'ctxLift', params: { ctx: a.key, pp: Math.round(d.lift * 100) } }, { raw: a.raw, games: d.games, winRate: d.winRate });
    }
  }

  const situational: SituationalSuggestion[] = [];
  const uncoveredNeeds: ItemNeed[] = [];
  const eligibleCompleted = eligibleCompletedItems(items);
  const eligibleComponents = eligibleSituationalComponents(items);

  for (const n of needs) {
    // Primero: ítems completados que el campeón realmente construye en b.items.
    const have = finals
      .filter((r) => classifyItem(r.it).needs.includes(n.need))
      .sort((a, c) => c.n - a.n);
    if (have.length > 0) {
      // Pondera por frecuencia observada para que una rareza de <5% no desplace automáticamente al core.
      for (const r of have.slice(0, 2)) {
        const supportFactor = Math.min(1, (r.n / b.n) / 0.1 + 0.35);
        bump(r.id, n.weight * 1.1 * supportFactor, { code: 'need', params: { need: n.need } });
      }
      continue;
    }

    // Segundo: componente situacional realmente comprado en b.items (p. ej. Oblivion Orb en Rakan).
    const haveComp = compRows
      .filter((r) => classifyItem(r.it).needs.includes(n.need))
      .sort((a, c) => c.n - a.n)[0];
    if (haveComp) {
      situational.push({
        id: haveComp.id,
        name: haveComp.it.name,
        need: n.need,
        isComponent: true,
        evidence: makeEvidence(haveComp, 'LADDER_HISTORY'),
      });
      continue;
    }

    // Tercero: sugerencia teórica compatible con el perfil funcional (NUNCA entra a scoring histórico ni finge soporte).
    const theoryPool = [...eligibleCompleted, ...eligibleComponents]
      .filter((x) => x.cls.needs.includes(n.need) && theoreticalItemFitsProfile(x.cls, profile))
      .sort((a, c) => {
        const compA = n.need === 'ANTI_HEAL' && profile.playstyle === 'UTILITY_TANK' && a.cls.situationalComponent ? 15 : 0;
        const compC = n.need === 'ANTI_HEAL' && profile.playstyle === 'UTILITY_TANK' && c.cls.situationalComponent ? 15 : 0;
        const fa = semanticNeedFitScore(a.cls, n.need, profile) + compA;
        const fc = semanticNeedFitScore(c.cls, n.need, profile) + compC;
        return fc - fa || a.it.goldTotal - c.it.goldTotal || a.it.name.localeCompare(c.it.name);
      });
    const bestTheory = theoryPool[0];
    if (bestTheory) {
      situational.push({
        id: Number(bestTheory.it.id),
        name: bestTheory.it.name,
        need: n.need,
        isComponent: bestTheory.cls.situationalComponent,
        evidence: buildItemEvidence({
          build: b,
          itemGamesWeighted: 0,
          itemWinsWeighted: 0,
          provenance: 'THEORETICAL',
          isFallbackToPrimary: ctx.isFallbackToPrimary,
        }),
      });
    } else {
      uncoveredNeeds.push(n.need);
    }
  }

  const adaptedRanked = [...score.entries()]
    .map(([id, v]) => ({ id, ...v, it: byId.get(String(id)) }))
    .filter((x): x is typeof x & { it: ItemInfo } => !!x.it && classifyItem(x.it).completed)
    .sort((a, c) => c.s - a.s);
  const adaptedRows = pickUniqueItems(adaptedRanked, 5);
  const adapted = adaptedRows.map((x) => {
    const r = rows.find((q) => q.id === x.id);
    const hasCtx = x.why.some((w) => w.code === 'ctxLift');
    const prov: ItemEvidence['provenance'] = hasCtx ? 'CONTEXT_LIFT' : r ? 'LADDER_HISTORY' : 'THEORETICAL';
    const evidence = r
      ? makeEvidence(r, prov, x.ctxRaw)
      : buildItemEvidence({
        build: b,
        itemGamesWeighted: x.ctxGames ?? 0,
        itemWinsWeighted: x.ctxWins ?? 0,
        provenance: hasCtx ? 'CONTEXT_LIFT' : 'THEORETICAL',
        isFallbackToPrimary: ctx.isFallbackToPrimary,
        contextRaw: x.ctxRaw,
        inBaseBuild: false,
      });
    return {
      id: x.id,
      name: x.it.name,
      pickRate: r ? Math.round((r.n / b.n) * 1000) / 10 : undefined,
      winRate: r ? Math.round((r.w / r.n) * 1000) / 10 : undefined,
      why: x.why.filter((w) => w.code !== 'popular').slice(0, 2),
      evidence,
    } as PathItem;
  });

  const needArmor = needs.some((n) => n.need === 'ARMOR'), needMr = needs.some((n) => n.need === 'MAGIC_RESIST');
  const sameSet = adapted.length === std.length && adapted.every((a) => std.some((s) => s.id === a.id));
  const hasReason = adapted.some((a) => a.why.length > 0) || situational.length > 0;
  if ((!sameSet && hasReason) || situational.length > 0) {
    const opt: BuildOption = {
      key: 'adapted',
      items: adapted,
      boots: bestBoots(needArmor, needMr),
      summary: needs.map((n) => n.need),
      ownDamage,
      profile,
      ...(situational.length > 0 ? { situational } : {}),
      ...(uncoveredNeeds.length > 0 ? { uncoveredNeeds } : {}),
    };
    // El build principal es el que responde a la situación SOLO si cada ítem que entra tiene respaldo propio:
    // ventaja medida en el ladder (ctxLift), o una necesidad del kit rival cubierta por un ítem que el campeón realmente
    // lleva (≥5 % de las partidas, mismo piso que botas y pares) y cuyo win rate no es claramente peor (más de 2 pp) que el
    // de los ítems que desplaza. Un ítem de catálogo sin historial para este campeón (teórico) nunca desplaza al estándar:
    // las sugerencias teóricas viven en `situational`, separadas de la build histórica.
    // (Regresión corregida: el commit 7b9076c eliminó esta regla y el build principal quedó idéntico al estándar en el 100 % de los casos.)
    const stdIds = new Set(std.map((x) => x.id));
    const swappedIn = adapted.filter((a) => !stdIds.has(a.id));
    const displaced = std.filter((x) => !adapted.some((a) => a.id === x.id));
    const wrs = displaced.map((x) => x.winRate).filter((v): v is number => typeof v === 'number');
    const dispWr = wrs.length ? wrs.reduce((p, c) => p + c, 0) / wrs.length : null;
    const evidenced = (a: PathItem) => a.why.some((w) => w.code === 'ctxLift')
      || (a.why.some((w) => w.code === 'need') && (a.pickRate ?? 0) >= 5 && typeof a.winRate === 'number' && (dispWr === null || a.winRate >= dispWr - 2));
    const contextual = swappedIn.length > 0 && swappedIn.every(evidenced);
    if (contextual) out.unshift(opt); else out.push(opt);
  }

  // Alternativa: el núcleo de dos ítems con mejor win rate que NO repite el núcleo estándar ni grupos excluyentes.
  const stdTop = new Set(std.slice(0, 2).map((s) => s.id));
  const pairs = (b.pairs ?? []).map((p) => ({ ...p, a: byId.get(String(p.items[0])), c: byId.get(String(p.items[1])) }))
    .filter((p) => {
      if (!p.a || !p.c || !classifyItem(p.a).completed || !classifyItem(p.c).completed) return false;
      if (p.items.some((i) => stdTop.has(i)) || p.n / b.n < 0.05) return false;
      const ga = itemExclusiveGroup(p.a), gc = itemExclusiveGroup(p.c);
      return !(ga && gc && ga === gc);
    })
    .sort((a, c) => shrunk(c.n, c.w) - shrunk(a.n, a.w));
  const alt = pairs[0];
  if (alt && alt.a && alt.c) {
    const core = [alt.a, alt.c].map((it) => {
      const r = rows.find((q) => q.id === Number(it.id))!;
      return pi({ ...r, it }, [{ code: 'altCore', params: { wr: Math.round((alt.w / alt.n) * 1000) / 10 } }]);
    });
    const coreIds = new Set(alt.items);
    const seedForRest = [alt.a, alt.c].map((it) => ({ id: Number(it.id), n: 0, w: 0, it }));
    const restPicked = pickUniqueItems(popular.filter((r) => !coreIds.has(r.id)), 5, seedForRest).slice(2);
    const rest = restPicked.map((r) => pi(r, [{ code: 'popular' }]));
    out.push({ key: 'alt', items: [...core, ...rest], boots: bestBoots(false, false), summary: [], ownDamage, profile });
  }
  return out;
}
