/**
 * Construye el MatchDetail (scoreboard completo, compras, habilidades, series, kills, wards) desde
 * Match-V5 + timeline. Puro y tolerante: cualquier campo ausente cae a 0/vacío.
 */
import { asNum, isRec } from '../utils/externalData';
import type { MatchDetail, MatchDetailKill, MatchDetailPerks, MatchDetailPlayer, MatchDetailPurchase, MatchDetailSeries, MatchDetailWard } from './matchDetailTypes';

type Rec = Record<string, unknown>;
const num = (v: unknown, d = 0): number => asNum(v) ?? d;
const rec = (v: unknown): Rec => (isRec(v) ? v : {});

function parsePerks(p: Rec): MatchDetailPerks | null {
  const perks = rec(p.perks);
  const styles = Array.isArray(perks.styles) ? (perks.styles as unknown[]).filter(isRec) : [];
  if (styles.length === 0) return null;
  const primary = styles.find((s) => s.description === 'primaryStyle') ?? styles[0];
  const sub = styles.find((s) => s.description === 'subStyle') ?? styles[1];
  const sel = (s?: Rec) => (Array.isArray(s?.selections) ? (s!.selections as unknown[]).filter(isRec).map((x) => num(x.perk)).filter((x) => x > 0) : []);
  const sp = rec(perks.statPerks);
  return {
    primaryStyle: num(primary?.style),
    subStyle: num(sub?.style),
    selections: [...sel(primary), ...sel(sub)],
    shards: [num(sp.offense), num(sp.flex), num(sp.defense)],
  };
}

export function buildMatchDetail(matchDto: unknown, timelineDto: unknown, dur: number): MatchDetail | null {
  const info = rec(rec(matchDto).info);
  const parts = Array.isArray(info.participants) ? (info.participants as unknown[]).filter(isRec) : [];
  if (parts.length === 0) return null;
  const minutes = Math.max(1, dur / 60);

  const teamKills: Record<number, number> = { 100: 0, 200: 0 };
  for (const p of parts) teamKills[num(p.teamId) === 200 ? 200 : 100] += num(p.kills);

  // Timeline
  const tl = rec(timelineDto);
  const rawFrames = ((Array.isArray(rec(tl.info).frames) ? rec(tl.info).frames : Array.isArray(tl.frames) ? tl.frames : []) as unknown[]).filter(isRec);
  const purchases: MatchDetailPurchase[] = [];
  const kills: MatchDetailKill[] = [];
  const wards: MatchDetailWard[] = [];
  const skills = new Map<number, number[]>();
  const seriesMap = new Map<number, MatchDetailSeries>();
  const bump = (pid: number): MatchDetailSeries => {
    let s = seriesMap.get(pid);
    if (!s) { s = { participantId: pid, gold: [], xp: [], cs: [], level: [] }; seriesMap.set(pid, s); }
    return s;
  };
  rawFrames.forEach((f, idx) => {
    const pf = rec(f.participantFrames);
    for (const [k, v] of Object.entries(pf)) {
      const pid = Number(k);
      if (!Number.isInteger(pid) || pid <= 0) continue;
      const fr = rec(v); const s = bump(pid);
      s.gold[idx] = num(fr.totalGold); s.xp[idx] = num(fr.xp); s.level[idx] = num(fr.level, 1);
      s.cs[idx] = num(fr.minionsKilled) + num(fr.jungleMinionsKilled);
    }
    const evs = Array.isArray(f.events) ? (f.events as unknown[]).filter(isRec) : [];
    for (const e of evs) {
      const type = String(e.type ?? ''); const ts = num(e.timestamp);
      const pid = num(e.participantId);
      if (type === 'ITEM_PURCHASED' && pid > 0) purchases.push({ participantId: pid, timestampMs: ts, itemId: num(e.itemId) });
      else if (type === 'ITEM_SOLD' && pid > 0) purchases.push({ participantId: pid, timestampMs: ts, itemId: num(e.itemId), sold: true });
      else if (type === 'ITEM_UNDO' && pid > 0) {
        // Deshacer: elimina la última compra de ese ítem del jugador.
        const before = num(e.beforeId);
        for (let i = purchases.length - 1; i >= 0; i--) {
          const x = purchases[i];
          if (x.participantId === pid && x.itemId === before && !x.sold) { purchases.splice(i, 1); break; }
        }
      } else if (type === 'SKILL_LEVEL_UP' && pid > 0 && String(e.levelUpType ?? 'NORMAL') === 'NORMAL') {
        const arr = skills.get(pid) ?? []; arr.push(num(e.skillSlot)); skills.set(pid, arr);
      } else if (type === 'CHAMPION_KILL') {
        const pos = rec(e.position);
        kills.push({
          timestampMs: ts, killerId: num(e.killerId), victimId: num(e.victimId),
          assistingIds: Array.isArray(e.assistingParticipantIds) ? (e.assistingParticipantIds as unknown[]).map((x) => num(x)).filter((x) => x > 0) : [],
          x: typeof pos.x === 'number' ? pos.x : undefined, y: typeof pos.y === 'number' ? pos.y : undefined,
          bounty: num(e.bounty) + num(e.shutdownBounty) || undefined,
        });
      } else if (type === 'WARD_PLACED' && num(e.creatorId) > 0) wards.push({ timestampMs: ts, participantId: num(e.creatorId), kind: 'PLACED', wardType: String(e.wardType ?? '') });
      else if (type === 'WARD_KILL' && num(e.killerId) > 0) wards.push({ timestampMs: ts, participantId: num(e.killerId), kind: 'KILLED', wardType: String(e.wardType ?? '') });
    }
  });

  const players: MatchDetailPlayer[] = parts.map((p, i) => {
    const pid = num(p.participantId, i + 1);
    const teamId: 100 | 200 = num(p.teamId) === 200 ? 200 : 100;
    const ch = rec(p.challenges);
    const cs = num(p.totalMinionsKilled) + num(p.neutralMinionsKilled);
    const items = [0, 1, 2, 3, 4, 5, 6].map((n) => num(p[`item${n}`]));
    const tk = teamKills[teamId];
    return {
      participantId: pid, teamId,
      championId: null, // lo completa el normalizador con el mapeo Draftmaster
      championName: String(p.championName ?? ''),
      role: typeof p.teamPosition === 'string' && p.teamPosition ? p.teamPosition : null,
      summonerName: String(p.riotIdGameName || p.summonerName || ''),
      tagLine: typeof p.riotIdTagline === 'string' ? p.riotIdTagline : undefined,
      puuid: typeof p.puuid === 'string' ? p.puuid : undefined,
      win: p.win === true, level: num(p.champLevel, 1),
      kills: num(p.kills), deaths: num(p.deaths), assists: num(p.assists),
      cs, csPerMin: Math.round((cs / minutes) * 10) / 10,
      goldEarned: num(p.goldEarned),
      damageToChampions: num(p.totalDamageDealtToChampions),
      damagePhysical: num(p.physicalDamageDealtToChampions),
      damageMagic: num(p.magicDamageDealtToChampions),
      damageTrue: num(p.trueDamageDealtToChampions),
      damageTaken: num(p.totalDamageTaken),
      healing: num(p.totalHeal),
      visionScore: num(p.visionScore), wardsPlaced: num(p.wardsPlaced), wardsKilled: num(p.wardsKilled),
      controlWards: num(p.visionWardsBoughtInGame),
      killParticipation: tk > 0 ? Math.min(1, (num(p.kills) + num(p.assists)) / tk) : 0,
      soloKills: num(ch.soloKills),
      doubleKills: num(p.doubleKills), tripleKills: num(p.tripleKills), quadraKills: num(p.quadraKills), pentaKills: num(p.pentaKills),
      damageToObjectives: num(p.damageDealtToObjectives), turretTakedowns: num(p.turretTakedowns) || num(p.turretKills),
      items, spells: [num(p.summoner1Id), num(p.summoner2Id)],
      perks: parsePerks(p), skillOrder: skills.get(pid) ?? [],
    };
  });

  return {
    version: 1, players, purchases,
    series: [...seriesMap.values()].sort((a, b) => a.participantId - b.participantId),
    kills, wards,
    gameVersion: typeof info.gameVersion === 'string' ? info.gameVersion : undefined,
  };
}
