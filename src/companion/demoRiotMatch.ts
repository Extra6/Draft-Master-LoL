/**
 * Partida Match-V5 sintética y determinista (10 jugadores, 34 min) para el modo demo, tests y e2e.
 * Genera los DTO crudos de Riot (partida + timeline) y los pasa por el normalizador real, de modo
 * que ejercita el mismo camino que una partida descargada.
 */
import { normalizeRiotMatchToPostGame, type PostGameMatchInput, type RawTimelineDto, type RiotMatchV5Dto } from './postGame';

export const DEMO_RIOT_MY_PUUID = 'demo-puuid-draven';
const DURATION_MIN = 34;
const CHAMP_IDS: Record<string, number> = {"Draven": 119, "Skarner": 72, "Ahri": 103, "Zeri": 221, "Morgana": 25, "Gwen": 887, "MonkeyKing": 62, "Riven": 92, "Ashe": 22, "Yasuo": 157};

interface P {
  name: string; champ: string; pos: string; team: 100 | 200; kda: [number, number, number]; cs: number; dmg: [number, number, number];
  items: number[]; spells: [number, number]; primary: [number, number[]]; sub: [number, number[]]; level: number;
}

const PLAYERS: P[] = [
  { name: 'Draven18', champ: 'Draven', pos: 'TOP', team: 100, kda: [4, 8, 3], cs: 214, dmg: [19876, 0, 0], items: [1055, 3072, 1037, 6676, 3006, 0, 3340].map((x, i) => (i === 4 ? 3006 : x)), spells: [3, 4], primary: [8100, [8112, 8126, 8138, 8135]], sub: [8300, [8304, 8347]], level: 17 },
  { name: 'Skarner18', champ: 'Skarner', pos: 'JUNGLE', team: 100, kda: [13, 2, 16], cs: 254, dmg: [5200, 13200, 4391], items: [3111, 3068, 3109, 3075, 3143, 3047, 3340], spells: [4, 11], primary: [8400, [8437, 8446, 8429, 8451]], sub: [8300, [8304, 8347]], level: 18 },
  { name: 'Ahri18', champ: 'Ahri', pos: 'MIDDLE', team: 100, kda: [17, 4, 10], cs: 221, dmg: [3200, 17146, 0], items: [3157, 3089, 3118, 3020, 3135, 3165, 3340], spells: [4, 14], primary: [8100, [8112, 8139, 8138, 8135]], sub: [8200, [8226, 8237]], level: 18 },
  { name: 'Zeri18', champ: 'Zeri', pos: 'BOTTOM', team: 100, kda: [8, 7, 13], cs: 257, dmg: [24300, 1004, 1000], items: [3011, 6672, 3031, 3094, 6676, 3006, 3340], spells: [4, 7], primary: [8000, [8005, 9111, 9103, 8014]], sub: [8300, [8345, 8347]], level: 18 },
  { name: 'Morgana15', champ: 'Morgana', pos: 'UTILITY', team: 100, kda: [4, 8, 20], cs: 57, dmg: [2000, 12100, 0], items: [3504, 3065, 3157, 6653, 3158, 3020, 3340], spells: [4, 14], primary: [8200, [8214, 8226, 8210, 8237]], sub: [8300, [8313, 8347]], level: 15 },
  { name: 'Gwen18', champ: 'Gwen', pos: 'TOP', team: 200, kda: [9, 6, 3], cs: 208, dmg: [4000, 15533, 0], items: [6693, 3157, 6655, 3020, 3111, 0, 3340], spells: [4, 6], primary: [8100, [8112, 8143, 8138, 8106]], sub: [8300, [8304, 8347]], level: 16 },
  { name: 'Mono16', champ: 'MonkeyKing', pos: 'JUNGLE', team: 200, kda: [6, 11, 6], cs: 161, dmg: [14000, 3164, 3000], items: [6692, 3078, 3047, 6333, 3053, 3036, 3340], spells: [4, 11], primary: [8000, [8010, 9111, 9104, 8299]], sub: [8100, [8143, 8135]], level: 16 },
  { name: 'Riven16', champ: 'Riven', pos: 'MIDDLE', team: 200, kda: [3, 10, 3], cs: 162, dmg: [9000, 756, 0], items: [1054, 6333, 3036, 6694, 3047, 3026, 3340], spells: [4, 14], primary: [8000, [8010, 9111, 9104, 8299]], sub: [8300, [8304, 8347]], level: 14 },
  { name: 'Ashe15', champ: 'Ashe', pos: 'BOTTOM', team: 200, kda: [3, 9, 4], cs: 225, dmg: [17000, 942, 0], items: [3156, 6675, 3085, 1055, 3006, 1036, 3340], spells: [4, 3], primary: [8000, [8008, 9111, 9103, 8014]], sub: [8300, [8345, 8347]], level: 16 },
  { name: 'Yasuo16', champ: 'Yasuo', pos: 'UTILITY', team: 200, kda: [8, 10, 9], cs: 109, dmg: [22285, 8101, 0], items: [6676, 3031, 3508, 6694, 3006, 3036, 3340], spells: [4, 14], primary: [8100, [8112, 8126, 8138, 8135]], sub: [8300, [8304, 8347]], level: 17 },
];

function matchDto(): RiotMatchV5Dto {
  const dto = buildMatch();
  return dto as unknown as RiotMatchV5Dto;
}
function buildMatch(): unknown {
  const teamKills = { 100: 0, 200: 0 } as Record<number, number>;
  for (const p of PLAYERS) teamKills[p.team] += p.kda[0];
  return {
    metadata: { matchId: 'LA2_1796704276', participants: PLAYERS.map((p) => p.name) },
    info: {
      gameDuration: DURATION_MIN * 60, gameEndTimestamp: 1796704276000, gameCreation: 1796702200000, queueId: 440, gameVersion: '16.23.1',
      participants: PLAYERS.map((p, i) => ({
        participantId: i + 1, teamId: p.team, puuid: i === 0 ? DEMO_RIOT_MY_PUUID : `demo-puuid-${i}`,
        riotIdGameName: p.name, riotIdTagline: 'LAS', championName: p.champ, championId: CHAMP_IDS[p.champ] ?? 0, teamPosition: p.pos, win: p.team === 100,
        kills: p.kda[0], deaths: p.kda[1], assists: p.kda[2], totalMinionsKilled: p.cs - 20, neutralMinionsKilled: 20,
        goldEarned: 9000 + p.cs * 40 + p.kda[0] * 300, totalDamageDealtToChampions: p.dmg[0] + p.dmg[1] + p.dmg[2],
        physicalDamageDealtToChampions: p.dmg[0], magicDamageDealtToChampions: p.dmg[1], trueDamageDealtToChampions: p.dmg[2],
        totalDamageTaken: 14000 + p.kda[1] * 1800, totalHeal: 1500 + p.kda[2] * 200, damageDealtToObjectives: 3000 + p.cs * 20,
        visionScore: 8 + p.kda[2] + (p.pos === 'UTILITY' ? 30 : 0), wardsPlaced: 6 + (p.pos === 'UTILITY' ? 20 : 3), wardsKilled: 2 + (p.pos === 'JUNGLE' ? 6 : 0),
        visionWardsBoughtInGame: p.pos === 'UTILITY' ? 8 : i === 0 ? 0 : 2, turretKills: p.pos === 'TOP' ? 2 : 0, champLevel: p.level,
        challenges: { soloKills: p.pos === 'MIDDLE' ? 3 : 1 }, timeCCingOthers: 20,
        doubleKills: p.kda[0] > 6 ? 2 : 0, tripleKills: p.kda[0] > 12 ? 1 : 0,
        item0: p.items[0], item1: p.items[1], item2: p.items[2], item3: p.items[3], item4: p.items[4], item5: p.items[5], item6: p.items[6],
        summoner1Id: p.spells[0], summoner2Id: p.spells[1],
        perks: {
          statPerks: { offense: 5008, flex: 5008, defense: 5002 },
          styles: [{ description: 'primaryStyle', style: p.primary[0], selections: p.primary[1].map((perk) => ({ perk })) }, { description: 'subStyle', style: p.sub[0], selections: p.sub[1].map((perk) => ({ perk })) }],
        },
      })),
      teams: [
        { teamId: 100, win: true, objectives: { dragon: { kills: 3 }, baron: { kills: 1 }, riftHerald: { kills: 1 }, horde: { kills: 3 }, tower: { kills: 9 }, inhibitor: { kills: 1 }, champion: { first: false } } },
        { teamId: 200, win: false, objectives: { dragon: { kills: 1 }, baron: { kills: 0 }, riftHerald: { kills: 1 }, horde: { kills: 3 }, tower: { kills: 3 }, inhibitor: { kills: 0 }, champion: { first: true } } },
      ],
    },
  };
}

function timelineDto(): RawTimelineDto {
  return buildTimeline() as unknown as RawTimelineDto;
}
function buildTimeline(): unknown {
  const frames: unknown[] = [];
  const kills = [[2.9, 6, 1], [10.5, 8, 1], [12.3, 7, 2], [14.9, 9, 3], [16.2, 1, 8], [18.8, 5, 1], [21.7, 6, 1], [24.4, 8, 3], [27, 4, 3]] as const;
  for (let m = 0; m <= DURATION_MIN; m++) {
    const participantFrames: Record<string, { totalGold: number; xp: number; level: number; minionsKilled: number; jungleMinionsKilled: number }> = {};
    PLAYERS.forEach((p, i) => {
      const k = Math.min(1, m / DURATION_MIN);
      const edge = p.team === 100 ? 1 + m * 0.004 : 1 - m * 0.002;
      participantFrames[String(i + 1)] = {
        totalGold: Math.round((500 + (9000 + p.cs * 40) * k) * (i === 0 ? 0.95 : edge)),
        xp: Math.round(18000 * k * (p.level / 17)), level: Math.max(1, Math.round(1 + (p.level - 1) * Math.min(1, m / 24))),
        minionsKilled: Math.round((p.cs - 20) * k), jungleMinionsKilled: Math.round(20 * k),
      };
    });
    const events: unknown[] = [];
    // Habilidades: nivel n a los ~ (n * 2) minutos al principio.
    if (m >= 1 && m <= 18) {
      const order = 'QWEQQRQWQWRWWEEREE'.split('');
      const slot = { Q: 1, W: 2, E: 3, R: 4 } as const;
      PLAYERS.forEach((_, i) => events.push({ type: 'SKILL_LEVEL_UP', timestamp: m * 60_000 + 100 * i, participantId: i + 1, skillSlot: slot[order[m - 1] as 'Q'], levelUpType: 'NORMAL' } as never));
    }
    // Compras
    PLAYERS.forEach((p, i) => {
      const idx = Math.floor((m / DURATION_MIN) * p.items.length * 1.3);
      if (m > 0 && idx < p.items.length && p.items[idx] && Math.floor(((m - 1) / DURATION_MIN) * p.items.length * 1.3) !== idx) events.push({ type: 'ITEM_PURCHASED', timestamp: m * 60_000 + 5000, participantId: i + 1, itemId: p.items[idx] } as never);
    });
    for (const [t, victim, killer] of kills) {
      if (Math.floor(t) === m) events.push({ type: 'CHAMPION_KILL', timestamp: Math.round(t * 60_000), killerId: killer, victimId: victim, assistingParticipantIds: m % 2 ? [3] : [], position: { x: 5000 + m * 200, y: 7000 }, bounty: 300 });
    }
    if (m === 21) events.push({ type: 'BUILDING_KILL', timestamp: 21 * 60_000 + 40_000, buildingType: 'TOWER_BUILDING', laneType: 'TOP_LANE', towerType: 'OUTER_TURRET', teamId: 100, killerId: 6 } as never);
    if (m === 25) events.push({ type: 'ELITE_MONSTER_KILL', timestamp: 25 * 60_000, monsterType: 'DRAGON', killerTeamId: 100, killerId: 2, assistingParticipantIds: [1, 3] } as never);
    if (m === 6) events.push({ type: 'WARD_PLACED', timestamp: 6 * 60_000, creatorId: 5, wardType: 'YELLOW_TRINKET' } as never);
    frames.push({ timestamp: m * 60_000, participantFrames, events });
  }
  return { info: { frames } };
}

export function demoRiotMatch(): PostGameMatchInput {
  const m = normalizeRiotMatchToPostGame(matchDto(), timelineDto(), DEMO_RIOT_MY_PUUID, null);
  if (!m) throw new Error('demo match');
  return m;
}
