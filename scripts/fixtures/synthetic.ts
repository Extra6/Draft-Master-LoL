/** Fixtures SINTÉTICAS en formato Match-V5 para tests de contratos (no son datos reales). */
const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
export function match(i: number): any {
  const parts = Array.from({ length: 10 }, (_, k) => ({ participantId: k + 1, puuid: `puuid-secret-${i}-${k}`, summonerName: 'Nombre', riotIdGameName: 'X', teamId: k < 5 ? 100 : 200, teamPosition: ROLES[k % 5], championId: 1 + k + (i % 7), championName: 'C' + (k + (i % 7)), win: (k < 5) === (i % 2 === 0),
    kills: k, deaths: 2, assists: 3, totalMinionsKilled: 100 + k, neutralMinionsKilled: 0, goldEarned: 9000 + k, champExperience: 9000, champLevel: 14, totalDamageDealtToChampions: 10000, item0: 3006, item1: 0, perks: { styles: [{ style: 8000, selections: [{ perk: 8005 }] }, { style: 8100, selections: [{ perk: 8139 }] }], statPerks: { offense: 5008 } }, challenges: { goldPerMinute: 380 }, summoner1Id: 4, summoner2Id: 14 }));
  return { metadata: { matchId: `LA2_${1000 + i}`, participants: parts.map((p) => p.puuid) }, info: { gameVersion: '16.24.1.1', queueId: 420, gameDuration: 1800, gameCreation: 1, gameEndTimestamp: 2, participants: parts, teams: [{ teamId: 100, win: i % 2 === 0, bans: [{ championId: 5, pickTurn: 1 }] }, { teamId: 200, win: i % 2 !== 0, bans: [{ championId: 6, pickTurn: 2 }] }] } };
}
/** Eventos coherentes con las estadísticas finales del fixture (kills=k, deaths=2, assists=3 por participante). */
function fixtureEvents() {
  const ev: any[] = [];
  for (let k = 1; k <= 10; k++) {
    for (let j = 0; j < k - 1; j++) ev.push({ type: 'CHAMPION_KILL', timestamp: 190000, killerId: k, victimId: 0 });
    for (let j = 0; j < 2; j++) ev.push({ type: 'CHAMPION_KILL', timestamp: 190001, killerId: 0, victimId: k });
    for (let j = 0; j < 3; j++) ev.push({ type: 'CHAMPION_KILL', timestamp: 190002, killerId: 0, victimId: 0, assistingParticipantIds: [k] });
    ev.push({ type: 'ITEM_PURCHASED', timestamp: 1000, participantId: k, itemId: 1055 });
  }
  return ev;
}
export function timeline(i: number) {
  return { metadata: { matchId: `LA2_${1000 + i}` }, info: { frameInterval: 60000, participants: [], frames: Array.from({ length: 31 }, (_, m) => ({ timestamp: m * 60000, participantFrames: Object.fromEntries(Array.from({ length: 10 }, (_, k) => [String(k + 1), { totalGold: 500 + m * 300 + (k < 5 ? 40 * m : 0), currentGold: 100, xp: m * 400, level: 1 + Math.floor(m / 2), minionsKilled: m * 7, jungleMinionsKilled: 0, position: { x: 100 * m + k, y: 50 * m } }])), events: m === 3 ? fixtureEvents() : [] })) } };
}
