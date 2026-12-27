/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Mapeo oficial de IDs numéricos de campeones de Riot API (Data Dragon `key`)
 * hacia los identificadores canónicos internos de Draftmaster (`champion.id`).
 */

import { OFFICIAL_173_CHAMPIONS } from './officialChampionsData';

export const STATIC_CHAMPION_KEY_TO_ID: Record<number, string> = {
  1: 'Annie',
  2: 'Olaf',
  3: 'Galio',
  4: 'TwistedFate',
  5: 'XinZhao',
  6: 'Urgot',
  7: 'Leblanc',
  8: 'Vladimir',
  9: 'Fiddlesticks',
  10: 'Kayle',
  11: 'MasterYi',
  12: 'Alistar',
  13: 'Ryze',
  14: 'Sion',
  15: 'Sivir',
  16: 'Soraka',
  17: 'Teemo',
  18: 'Tristana',
  19: 'Warwick',
  20: 'Nunu',
  21: 'MissFortune',
  22: 'Ashe',
  23: 'Tryndamere',
  24: 'Jax',
  25: 'Morgana',
  26: 'Zilean',
  27: 'Singed',
  28: 'Evelynn',
  29: 'Twitch',
  30: 'Karthus',
  31: 'Chogath',
  32: 'Amumu',
  33: 'Rammus',
  34: 'Anivia',
  35: 'Shaco',
  36: 'DrMundo',
  37: 'Sona',
  38: 'Kassadin',
  39: 'Irelia',
  40: 'Janna',
  41: 'Gangplank',
  42: 'Corki',
  43: 'Karma',
  44: 'Taric',
  45: 'Veigar',
  48: 'Trundle',
  50: 'Swain',
  51: 'Caitlyn',
  53: 'Blitzcrank',
  54: 'Malphite',
  55: 'Katarina',
  56: 'Nocturne',
  57: 'Maokai',
  58: 'Renekton',
  59: 'JarvanIV',
  60: 'Elise',
  61: 'Orianna',
  62: 'MonkeyKing',
  63: 'Brand',
  64: 'LeeSin',
  67: 'Vayne',
  68: 'Rumble',
  69: 'Cassiopeia',
  72: 'Skarner',
  74: 'Heimerdinger',
  75: 'Nasus',
  76: 'Nidalee',
  77: 'Udyr',
  78: 'Poppy',
  79: 'Gragas',
  80: 'Pantheon',
  81: 'Ezreal',
  82: 'Mordekaiser',
  83: 'Yorick',
  84: 'Akali',
  85: 'Kennen',
  86: 'Garen',
  89: 'Leona',
  90: 'Malzahar',
  91: 'Talon',
  92: 'Riven',
  96: 'KogMaw',
  98: 'Shen',
  99: 'Lux',
  101: 'Xerath',
  102: 'Shyvana',
  103: 'Ahri',
  104: 'Graves',
  105: 'Fizz',
  106: 'Volibear',
  107: 'Rengar',
  110: 'Varus',
  111: 'Nautilus',
  112: 'Viktor',
  113: 'Sejuani',
  114: 'Fiora',
  115: 'Ziggs',
  117: 'Lulu',
  119: 'Draven',
  120: 'Hecarim',
  121: 'Khazix',
  122: 'Darius',
  126: 'Jayce',
  127: 'Lissandra',
  131: 'Diana',
  133: 'Quinn',
  134: 'Syndra',
  136: 'AurelionSol',
  141: 'Kayn',
  142: 'Zoe',
  143: 'Zyra',
  145: 'Kaisa',
  147: 'Seraphine',
  150: 'Gnar',
  154: 'Zac',
  157: 'Yasuo',
  161: 'Velkoz',
  163: 'Taliyah',
  164: 'Camille',
  166: 'Akshan',
  200: 'Belveth',
  201: 'Braum',
  202: 'Jhin',
  203: 'Kindred',
  221: 'Zeri',
  222: 'Jinx',
  223: 'TahmKench',
  233: 'Briar',
  234: 'Viego',
  235: 'Senna',
  236: 'Lucian',
  238: 'Zed',
  240: 'Kled',
  245: 'Ekko',
  246: 'Qiyana',
  254: 'Vi',
  266: 'Aatrox',
  267: 'Nami',
  268: 'Azir',
  350: 'Yuumi',
  360: 'Samira',
  412: 'Thresh',
  420: 'Illaoi',
  421: 'RekSai',
  427: 'Ivern',
  429: 'Kalista',
  432: 'Bard',
  497: 'Rakan',
  498: 'Xayah',
  516: 'Ornn',
  517: 'Sylas',
  518: 'Neeko',
  523: 'Aphelios',
  526: 'Rell',
  555: 'Pyke',
  711: 'Vex',
  777: 'Yone',
  799: 'Ambessa',
  800: 'Mel',
  804: 'Yunara',
  805: 'Locke',
  875: 'Sett',
  876: 'Lillia',
  887: 'Gwen',
  888: 'Renata',
  893: 'Aurora',
  895: 'Nilah',
  897: 'KSante',
  901: 'Smolder',
  902: 'Milio',
  904: 'Zaahen',
  910: 'Hwei',
  950: 'Naafiri',
};

const CANONICAL_BY_LOWER = new Map<string, string>(
  OFFICIAL_173_CHAMPIONS.flatMap((c) => [
    [c.id.toLowerCase(), c.id] as const,
    [c.name.toLowerCase(), c.id] as const,
  ])
);

/** Alias conocidos que Riot Match-V5 a veces emite con capitalización o nombre distinto a DDragon `id`. */
const RIOT_NAME_ALIASES: Record<string, string> = {
  fiddlesticks: 'Fiddlesticks',
  wukong: 'MonkeyKing',
  monkeyking: 'MonkeyKing',
  renataglasc: 'Renata',
  'renata glasc': 'Renata',
  nunuwillump: 'Nunu',
  'nunu & willump': 'Nunu',
  ksante: 'KSante',
  "k'sante": 'KSante',
  belveth: 'Belveth',
  "bel'veth": 'Belveth',
  chogath: 'Chogath',
  "cho'gath": 'Chogath',
  khazix: 'Khazix',
  "kha'zix": 'Khazix',
  velkoz: 'Velkoz',
  "vel'koz": 'Velkoz',
  reksai: 'RekSai',
  "rek'sai": 'RekSai',
  kaisa: 'Kaisa',
  "kai'sa": 'Kaisa',
  kogmaw: 'KogMaw',
  "kog'maw": 'KogMaw',
  leesin: 'LeeSin',
  masteryi: 'MasterYi',
  missfortune: 'MissFortune',
  tahmkench: 'TahmKench',
  twistedfate: 'TwistedFate',
  xinzhao: 'XinZhao',
  aurelionsol: 'AurelionSol',
  drmundo: 'DrMundo',
  jarvaniv: 'JarvanIV',
};

export function resolveDraftmasterChampionId(params: {
  numericKey?: number | string | null;
  riotChampionName?: unknown;
  dynamicKeyMap?: ReadonlyMap<number, string> | null;
}): string | null {
  const num =
    typeof params.numericKey === 'number'
      ? params.numericKey
      : typeof params.numericKey === 'string' && /^\d+$/.test(params.numericKey.trim())
        ? Number(params.numericKey.trim())
        : null;

  if (num !== null && Number.isInteger(num) && num > 0) {
    const fromDynamic = params.dynamicKeyMap?.get(num);
    if (fromDynamic) return fromDynamic;
    const fromStatic = STATIC_CHAMPION_KEY_TO_ID[num];
    if (fromStatic) return fromStatic;
  }

  const rawName = typeof params.riotChampionName === 'string' ? params.riotChampionName.trim() : undefined;
  if (rawName) {
    const lower = rawName.toLowerCase();
    const compact = lower.replace(/[^a-z0-9]/g, '');
    return (
      CANONICAL_BY_LOWER.get(lower) ||
      RIOT_NAME_ALIASES[lower] ||
      RIOT_NAME_ALIASES[compact] ||
      null
    );
  }

  return null;
}

export function buildChampionKeyMapFromDdragonData(
  ddragonJson: { data?: Record<string, { id?: string; key?: string }> } | null | undefined
): Map<number, string> {
  const map = new Map<number, string>();
  for (const [k, id] of Object.entries(STATIC_CHAMPION_KEY_TO_ID)) {
    map.set(Number(k), id);
  }
  const entries = ddragonJson?.data ? Object.values(ddragonJson.data) : [];
  for (const champ of entries) {
    const keyNum = champ?.key ? Number(champ.key) : NaN;
    const champId = champ?.id?.trim();
    if (Number.isInteger(keyNum) && keyNum > 0 && champId) {
      map.set(keyNum, champId);
    }
  }
  return map;
}
