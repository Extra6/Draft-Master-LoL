/** Formato "rico" v3 de timeline (compacto pero completo: frames por minuto de los 10 participantes + eventos relevantes). */
export const RICH_EVENT_TYPES = ['CHAMPION_KILL', 'ELITE_MONSTER_KILL', 'BUILDING_KILL', 'TURRET_PLATE_DESTROYED', 'ITEM_PURCHASED', 'ITEM_SOLD', 'ITEM_UNDO', 'WARD_PLACED', 'WARD_KILL', 'CHAMPION_SPECIAL_KILL', 'DRAGON_SOUL_GIVEN', 'GAME_END'];
export interface RichEvent { ts: number; type: string; killerId?: number; victimId?: number; assists?: number[]; participantId?: number; itemId?: number; monster?: string; subType?: string; teamId?: number; laneType?: string; x?: number; y?: number }
export interface RichTimeline { v: 3; matchId: string; frameInterval: number; frames: { t: number; p: (number[] | null)[] }[]; ev: RichEvent[]; pids: { pid: number; k: string | null }[] }
/** Convierte la respuesta cruda de /timeline. `keyOf(puuid)` devuelve la clave anonimizada. */
export function richFromRaw(matchId: string, raw: any, keyOf: (puuid?: string) => string | null = () => null): RichTimeline | null {
  const frames = raw?.info?.frames; if (!Array.isArray(frames) || !frames.length) return null;
  const out: RichTimeline = { v: 3, matchId, frameInterval: raw.info.frameInterval ?? 60000, frames: [], ev: [], pids: (raw.info.participants ?? []).map((x: any) => ({ pid: x.participantId, k: keyOf(x.puuid) })) };
  for (const f of frames) {
    const p: (number[] | null)[] = [];
    for (let i = 1; i <= 10; i++) { const pf = f.participantFrames?.[String(i)]; p.push(pf && pf.totalGold !== undefined ? [pf.totalGold, pf.xp ?? NaN, pf.level ?? NaN, (pf.minionsKilled ?? 0) + (pf.jungleMinionsKilled ?? 0), pf.jungleMinionsKilled ?? 0, pf.damageStats?.totalDamageDoneToChampions ?? NaN, pf.position?.x ?? NaN, pf.position?.y ?? NaN, pf.currentGold ?? NaN] : null); }
    out.frames.push({ t: f.timestamp, p });
    for (const e of f.events ?? []) if (RICH_EVENT_TYPES.includes(e.type)) {
      const ev: RichEvent = { ts: e.timestamp, type: e.type };
      const set = (k: keyof RichEvent, v: unknown) => { if (v !== undefined && v !== null) (ev as any)[k] = v; };
      set('killerId', e.killerId); set('victimId', e.victimId); set('assists', e.assistingParticipantIds); set('participantId', e.participantId); set('itemId', e.itemId ?? e.afterId);
      set('monster', e.monsterType); set('subType', e.monsterSubType ?? e.killType ?? e.buildingType); set('teamId', e.teamId ?? e.killerTeamId); set('laneType', e.laneType); set('x', e.position?.x); set('y', e.position?.y);
      out.ev.push(ev);
    }
  }
  return out;
}
/** Conteos reconstruidos desde eventos (para contrastar con las estadísticas finales). */
export function countsFromRich(t: RichTimeline) {
  const k = Array(10).fill(0), d = Array(10).fill(0), a = Array(10).fill(0), pu = Array(10).fill(0); let end: number | null = null;
  for (const e of t.ev) {
    if (e.type === 'CHAMPION_KILL') { if (e.killerId && e.killerId >= 1 && e.killerId <= 10) k[e.killerId - 1]++; if (e.victimId && e.victimId <= 10) d[e.victimId - 1]++; for (const x of e.assists ?? []) if (x >= 1 && x <= 10) a[x - 1]++; }
    if (e.type === 'ITEM_PURCHASED' && e.participantId && e.participantId <= 10) pu[e.participantId - 1]++;
    if (e.type === 'GAME_END') end = e.ts;
  }
  return { kills: k, deaths: d, assists: a, purchases: pu, gameEndTs: end, hasEvents: t.ev.length > 0 };
}
