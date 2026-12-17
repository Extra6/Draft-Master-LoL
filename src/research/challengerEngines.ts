/**
 * Motores "retadores" SOLO PARA INVESTIGACIÓN: no se usan en la app. Cada uno predice quién gana un draft completo con una idea
 * simple y distinta, para compararlos (mismas partidas, prueba pareada) con el motor actual y entre sí.
 * Puro: recibe consultas de datos (winrates de ladder medidos solo con entrenamiento) y devuelve una puntuación para el lado azul
 * (> 0 favorece al azul, < 0 al rojo, 0 sin información). Las unidades son puntos porcentuales de winrate (centrados en 0).
 */
export interface DraftLookups {
  /** Campeones del draft como "Campeón|ROL"; 0–4 azul (TOP, JUNGLE, MID, ADC, SUPPORT), 5–9 rojo en el mismo orden. */
  keys: string[];
  /** Winrate del campeón en su rol (contraído hacia 50 %), centrado en 0. 0 sin datos. */
  strength: (slot: number) => number;
  /** Winrate del slot a contra el slot b (enemigos, cualquier rol), contraído y centrado en 0. null sin datos. */
  vs: (a: number, b: number) => number | null;
  /** Winrate del slot a jugando con el slot b (aliados), contraído y centrado en 0. null sin datos. */
  withAlly: (a: number, b: number) => number | null;
}

export interface ChallengerEngine { id: string; name: string; idea: string; needsRelations: boolean; score: (d: DraftLookups) => number }

const BLUE = [0, 1, 2, 3, 4], RED = [5, 6, 7, 8, 9];
const pairsOf = (team: number[]) => team.flatMap((a) => team.filter((b) => b !== a).map((b) => [a, b] as const));
/** Ventaja del azul en un cruce: promedia las dos observaciones (azul vs rojo y rojo vs azul invertido). */
const edge = (d: DraftLookups, b: number, r: number): number | null => {
  const x = d.vs(b, r), y = d.vs(r, b);
  if (x == null && y == null) return null;
  return ((x ?? 0) - (y ?? 0)) / (x != null && y != null ? 2 : 1);
};
const sum = (xs: (number | null)[]) => xs.reduce<number>((a, v) => a + (v ?? 0), 0);
const lane = (d: DraftLookups) => BLUE.map((i) => edge(d, i, i + 5));
const allVs = (d: DraftLookups) => BLUE.flatMap((b) => RED.map((r) => edge(d, b, r)));
const synergy = (d: DraftLookups, team: number[]) => sum(pairsOf(team).map(([a, b]) => d.withAlly(a, b))) / 2; // cada par cuenta una vez
const strengthDiff = (d: DraftLookups) => sum(BLUE.map((i) => d.strength(i))) - sum(RED.map((i) => d.strength(i)));
const logit = (x: number) => { const p = Math.min(0.99, Math.max(0.01, 0.5 + x / 100)); return Math.log(p / (1 - p)); };

export const CHALLENGERS: ChallengerEngine[] = [
  { id: 'lane-sum', name: 'Suma de líneas', idea: 'Suma el winrate de los 5 cruces de línea (TOP vs TOP, …); gana el lado con la suma mayor.', needsRelations: true,
    score: (d) => sum(lane(d)) },
  { id: 'lane-vote', name: 'Mayoría de líneas', idea: 'Cada línea vota por quien tiene ventaja de winrate; gana quien gana más líneas.', needsRelations: true,
    score: (d) => lane(d).reduce<number>((a, v) => a + (v == null || v === 0 ? 0 : v > 0 ? 1 : -1), 0) },
  { id: 'all-vs', name: 'Todos los cruces', idea: 'Suma el winrate de los 25 cruces entre los 5 campeones azules y los 5 rojos, sin importar la línea.', needsRelations: true,
    score: (d) => sum(allVs(d)) },
  { id: 'all-synergy', name: 'Todas las sinergias', idea: 'Suma el winrate de los 20 pares aliados de cada equipo; gana el equipo que mejor se complementa.', needsRelations: true,
    score: (d) => synergy(d, BLUE) - synergy(d, RED) },
  { id: 'all-relations', name: 'Todo intercambiado', idea: 'Suma todos los cruces enemigos y todas las sinergias aliadas con el mismo peso.', needsRelations: true,
    score: (d) => sum(allVs(d)) + synergy(d, BLUE) - synergy(d, RED) },
  { id: 'champ-wr', name: 'Winrate de campeón', idea: 'Solo suma el winrate de cada campeón en su rol; ignora cómo juegan entre sí.', needsRelations: false,
    score: (d) => strengthDiff(d) },
  { id: 'champ-wr-lane', name: 'Winrate + líneas', idea: 'Winrate de cada campeón en su rol más los cruces directos de línea.', needsRelations: true,
    score: (d) => strengthDiff(d) + sum(lane(d)) },
  { id: 'everything', name: 'Todo (pesos iguales)', idea: 'Winrates individuales, cruces de línea, todos los cruces y sinergias, con pesos iguales.', needsRelations: true,
    score: (d) => strengthDiff(d) + sum(lane(d)) + sum(allVs(d)) + synergy(d, BLUE) - synergy(d, RED) },
  { id: 'logit-sum', name: 'Log-odds acumuladas', idea: 'Como "Todo", pero suma log-odds en vez de puntos: las ventajas grandes pesan más, como en un modelo bayesiano ingenuo.', needsRelations: true,
    score: (d) => [...BLUE.map((i) => logit(d.strength(i))), ...BLUE.map((i) => logit(d.strength(i + 5) * -1)), ...lane(d).map((v) => logit(v ?? 0)), ...allVs(d).map((v) => logit(v ?? 0))].reduce((a, v) => a + v, 0) },
  { id: 'jungle-support', name: 'Solo selva y soporte', idea: 'Solo cuenta los cruces directos de selva y soporte (los roles que más mueven el mapa); ignora el resto.', needsRelations: true,
    score: (d) => sum([edge(d, 1, 6), edge(d, 4, 9)]) },
  { id: 'bot-duo', name: 'Dúo inferior', idea: 'Sinergia ADC+soporte de cada equipo más los 4 cruces entre las dos duplas; el resto del draft no importa.', needsRelations: true,
    score: (d) => (d.withAlly(3, 4) ?? 0) - (d.withAlly(8, 9) ?? 0) + sum([3, 4].flatMap((b) => [8, 9].map((r) => edge(d, b, r)))) },
  { id: 'mid-jungle', name: 'Eje mid-selva', idea: 'Sinergia mid+selva de cada equipo más sus cruces directos (mid vs mid, selva vs selva).', needsRelations: true,
    score: (d) => (d.withAlly(1, 2) ?? 0) - (d.withAlly(6, 7) ?? 0) + sum([edge(d, 2, 7), edge(d, 1, 6)]) },
  { id: 'teamfight-core', name: 'Núcleo de teamfight', idea: 'Sinergias entre los 4 campeones que pelean juntos (selva, mid, ADC, soporte; sin top) más los cruces entre esos cuatro.', needsRelations: true,
    score: (d) => synergy(d, [1, 2, 3, 4]) - synergy(d, [6, 7, 8, 9]) + sum([1, 2, 3, 4].flatMap((b) => [6, 7, 8, 9].map((r) => edge(d, b, r)))) },
  { id: 'coin-blue-side', name: 'Siempre el lado de mayor winrate (control)', idea: 'Ignora el draft: apuesta siempre por el lado que más ganó en entrenamiento. Todo motor debe superarlo.', needsRelations: false,
    score: () => 0 },
];
