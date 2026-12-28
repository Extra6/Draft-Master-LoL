// GENERADO por scripts/build_api.mjs desde server/functions/riot.ts. No editar.

// server/httpSecurity.ts
var DEFAULT_FRAME_ANCESTORS = [
  "'self'",
  "https://aistudio.google.com",
  "https://*.aistudio.google.com",
  "https://*.usercontent.goog",
  "https://*.run.app"
];
function parseExtraFrameAncestors() {
  const raw = (process.env.ALLOWED_FRAME_ANCESTORS || "").trim();
  if (!raw) return [];
  return raw.split(/[,\s]+/).map((s) => s.trim()).filter((s) => /^(https?:\/\/[a-z0-9.*:-]+|'self')$/i.test(s));
}
function buildContentSecurityPolicy(isProduction = process.env.NODE_ENV === "production") {
  const frameAncestors = Array.from(
    /* @__PURE__ */ new Set([...DEFAULT_FRAME_ANCESTORS, ...parseExtraFrameAncestors()])
  ).join(" ");
  const connectSources = isProduction ? "'self' https://ddragon.leagueoflegends.com" : "'self' https://ddragon.leagueoflegends.com ws: wss:";
  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://ddragon.leagueoflegends.com https://*.googleusercontent.com",
    `connect-src ${connectSources}`,
    "worker-src 'self'",
    "manifest-src 'self'"
  ];
  return directives.join("; ");
}
function applySecurityHeaders(res, options = {}) {
  if (!options.preserveCacheControl && options.isApi) {
    res.setHeader("Cache-Control", "no-store");
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  if (options.isHtml || !res.getHeader("Content-Security-Policy")) {
    res.setHeader("Content-Security-Policy", buildContentSecurityPolicy());
  }
}
function isValidHostString(host) {
  return /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) || /^\[::1\](:\d{1,5})?$/i.test(host);
}
function extractTrustedOriginHosts(req) {
  const hosts = /* @__PURE__ */ new Set();
  const addUrlOrHost = (raw) => {
    if (!raw) return;
    for (const part of raw.split(",")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      try {
        const u = trimmed.includes("://") ? new URL(trimmed) : new URL(`https://${trimmed}`);
        if (u.host) hosts.add(u.host.toLowerCase());
      } catch {
      }
    }
  };
  addUrlOrHost(process.env.APP_BASE_URL);
  addUrlOrHost(process.env.APP_URL);
  addUrlOrHost(process.env.ALLOWED_HOSTS);
  addUrlOrHost(process.env.ALLOWED_CORS_ORIGINS);
  addUrlOrHost(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  addUrlOrHost(process.env.VERCEL_BRANCH_URL);
  addUrlOrHost(process.env.VERCEL_URL);
  const addHostHeader = (raw) => {
    if (typeof raw !== "string") return;
    const h = raw.split(",")[0].trim().toLowerCase();
    if (h && isValidHostString(h)) hosts.add(h);
  };
  addHostHeader(req.headers.host);
  addHostHeader(req.headers["x-forwarded-host"]);
  return hosts;
}
function handleApiCors(req, res) {
  res.setHeader("Vary", "Origin");
  const originRaw = typeof req.headers.origin === "string" ? req.headers.origin.trim() : "";
  const method = (req.method || "GET").toUpperCase();
  if (!originRaw) {
    if (method === "OPTIONS") {
      applySecurityHeaders(res, { isApi: true });
      res.statusCode = 204;
      res.setHeader("Allow", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
      res.end();
      return true;
    }
    return false;
  }
  let parsedOrigin = null;
  try {
    parsedOrigin = new URL(originRaw);
  } catch {
    parsedOrigin = null;
  }
  if (!parsedOrigin || parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
    applySecurityHeaders(res, { isApi: true });
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        code: "CSRF_INVALID_ORIGIN",
        error: "Encabezado Origin inv\xE1lido."
      })
    );
    return true;
  }
  const allowedHosts = extractTrustedOriginHosts(req);
  if (!allowedHosts.has(parsedOrigin.host.toLowerCase())) {
    applySecurityHeaders(res, { isApi: true });
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        code: "CSRF_ORIGIN_MISMATCH",
        error: "Origen de solicitud no autorizado."
      })
    );
    return true;
  }
  res.setHeader("Access-Control-Allow-Origin", parsedOrigin.origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token, X-Requested-With");
  if (method === "OPTIONS") {
    applySecurityHeaders(res, { isApi: true });
    res.statusCode = 204;
    res.end();
    return true;
  }
  return false;
}

// server/db/client.ts
import { Pool } from "pg";

// src/teamPrep/masteryProfile.ts
var MASTERY_RELEVANT_MIN_POINTS = 4e4;
var MASTERY_MIN_LEVEL = 4;
var BULK_SHARE = 0.7;
var REL_TO_TOP = 0.1;
function computeMasteryProfile(input) {
  const entries = input.map((x) => typeof x === "number" ? { masteryPoints: x } : x);
  const levelsKnown = entries.length > 0 && entries.every((e) => typeof e.masteryLevel === "number");
  const withLevel4 = levelsKnown ? entries.filter((e) => Number.isFinite(e.masteryPoints) && e.masteryPoints > 0 && e.masteryLevel >= MASTERY_MIN_LEVEL).length : null;
  const points = entries.map((e) => e.masteryPoints);
  const pts = points.filter((p) => Number.isFinite(p) && p > 0).sort((a, b) => b - a);
  const total = pts.reduce((s, p) => s + p, 0);
  if (!pts.length || total <= 0) return { withPoints: 0, relevant: 0, totalPoints: 0, relevantSharePct: 0 };
  const top = pts[0];
  let cum = 0;
  let relevant = 0;
  let relevantPts = 0;
  for (const p of pts) {
    const inBulk = cum / total < BULK_SHARE;
    if (p >= MASTERY_RELEVANT_MIN_POINTS && (inBulk || p >= REL_TO_TOP * top)) {
      relevant++;
      relevantPts += p;
    }
    cum += p;
  }
  return { withPoints: withLevel4 ?? pts.length, relevant, totalPoints: total, relevantSharePct: Math.round(relevantPts / total * 100) };
}

// src/teamPrep/riotRegions.ts
var REGION_ROUTING_TABLE = {
  LA1: { platform: "la1", accountRouting: "americas", matchRouting: "americas" },
  LA2: { platform: "la2", accountRouting: "americas", matchRouting: "americas" },
  NA1: { platform: "na1", accountRouting: "americas", matchRouting: "americas" },
  BR1: { platform: "br1", accountRouting: "americas", matchRouting: "americas" },
  EUW1: { platform: "euw1", accountRouting: "europe", matchRouting: "europe" },
  EUN1: { platform: "eun1", accountRouting: "europe", matchRouting: "europe" },
  TR1: { platform: "tr1", accountRouting: "europe", matchRouting: "europe" },
  RU: { platform: "ru", accountRouting: "europe", matchRouting: "europe" },
  KR: { platform: "kr", accountRouting: "asia", matchRouting: "asia" },
  JP1: { platform: "jp1", accountRouting: "asia", matchRouting: "asia" },
  OC1: { platform: "oc1", accountRouting: "asia", matchRouting: "sea" },
  PH2: { platform: "ph2", accountRouting: "asia", matchRouting: "sea" },
  SG2: { platform: "sg2", accountRouting: "asia", matchRouting: "sea" },
  TH2: { platform: "th2", accountRouting: "asia", matchRouting: "sea" },
  TW2: { platform: "tw2", accountRouting: "asia", matchRouting: "sea" },
  VN2: { platform: "vn2", accountRouting: "asia", matchRouting: "sea" }
};
var REGION_ALIASES = {
  LAS: "LA2",
  LAN: "LA1",
  NA: "NA1",
  BR: "BR1",
  EUW: "EUW1",
  EUNE: "EUN1",
  JP: "JP1",
  OCE: "OC1",
  TR: "TR1"
};
var SUPPORTED_RIOT_REGIONS = Object.keys(REGION_ROUTING_TABLE);
function normalizeRiotRegion(raw) {
  if (typeof raw !== "string") return null;
  const upper = raw.trim().toUpperCase();
  if (upper in REGION_ROUTING_TABLE) {
    return upper;
  }
  if (upper in REGION_ALIASES) {
    return REGION_ALIASES[upper];
  }
  return null;
}
function getRiotRoutingForRegion(rawRegion) {
  const region = normalizeRiotRegion(rawRegion);
  if (!region) return null;
  const spec = REGION_ROUTING_TABLE[region];
  return {
    region,
    platform: spec.platform,
    platformHost: `https://${spec.platform}.api.riotgames.com`,
    accountRouting: spec.accountRouting,
    accountHost: `https://${spec.accountRouting}.api.riotgames.com`,
    matchRouting: spec.matchRouting,
    matchHost: `https://${spec.matchRouting}.api.riotgames.com`
  };
}

// src/utils/externalData.ts
var DECIMAL = /^[+-]?\d+(\.\d+)?$/;
function asNum(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : void 0;
  if (typeof v === "string") {
    const s = v.trim();
    if (!DECIMAL.test(s)) return void 0;
    const n = Number(s);
    return Number.isFinite(n) ? n : void 0;
  }
  return void 0;
}
function asCount(v) {
  const n = asNum(v);
  return n !== void 0 && n >= 0 ? n : void 0;
}
var asStr = (v) => typeof v === "string" ? v : void 0;
var asBool = (v) => typeof v === "boolean" ? v : void 0;
var asTeamId = (v) => {
  const n = asNum(v);
  return n === 100 || n === 200 ? n : void 0;
};
var isRec = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var asRec = (v) => isRec(v) ? v : {};
var asRecs = (v) => Array.isArray(v) ? v.filter(isRec) : [];
var asArr = (v) => Array.isArray(v) ? v : [];
function countReader() {
  const bad = [];
  const cnt = (v, label) => {
    if (v === void 0 || v === null) return 0;
    const n = asCount(v);
    if (n === void 0) {
      bad.push(label);
      return 0;
    }
    return n;
  };
  return { bad, cnt };
}

// src/utils/officialChampionsData.ts
var OFFICIAL_173_CHAMPIONS = [
  {
    "id": "Aatrox",
    "name": "Aatrox",
    "title": "the Darkin Blade",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Ahri",
    "name": "Ahri",
    "title": "the Nine-Tailed Fox",
    "image": "",
    "tags": [
      "Mage",
      "Assassin"
    ]
  },
  {
    "id": "Akali",
    "name": "Akali",
    "title": "the Rogue Assassin",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Akshan",
    "name": "Akshan",
    "title": "the Rogue Sentinel",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Alistar",
    "name": "Alistar",
    "title": "the Minotaur",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Ambessa",
    "name": "Ambessa",
    "title": "Matriarch of War",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Amumu",
    "name": "Amumu",
    "title": "the Sad Mummy",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Anivia",
    "name": "Anivia",
    "title": "the Cryophoenix",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Annie",
    "name": "Annie",
    "title": "the Dark Child",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Aphelios",
    "name": "Aphelios",
    "title": "the Weapon of the Faithful",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Ashe",
    "name": "Ashe",
    "title": "the Frost Archer",
    "image": "",
    "tags": [
      "Marksman",
      "Support"
    ]
  },
  {
    "id": "AurelionSol",
    "name": "Aurelion Sol",
    "title": "The Star Forger",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Aurora",
    "name": "Aurora",
    "title": "the Witch Between Worlds",
    "image": "",
    "tags": [
      "Mage",
      "Assassin"
    ]
  },
  {
    "id": "Azir",
    "name": "Azir",
    "title": "the Emperor of the Sands",
    "image": "",
    "tags": [
      "Mage",
      "Marksman"
    ]
  },
  {
    "id": "Bard",
    "name": "Bard",
    "title": "the Wandering Caretaker",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Belveth",
    "name": "Bel'Veth",
    "title": "the Empress of the Void",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Blitzcrank",
    "name": "Blitzcrank",
    "title": "the Great Steam Golem",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Brand",
    "name": "Brand",
    "title": "the Burning Vengeance",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Braum",
    "name": "Braum",
    "title": "the Heart of the Freljord",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Briar",
    "name": "Briar",
    "title": "the Restrained Hunger",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Caitlyn",
    "name": "Caitlyn",
    "title": "the Sheriff of Piltover",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Camille",
    "name": "Camille",
    "title": "the Steel Shadow",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Cassiopeia",
    "name": "Cassiopeia",
    "title": "the Serpent's Embrace",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Chogath",
    "name": "Cho'Gath",
    "title": "the Terror of the Void",
    "image": "",
    "tags": [
      "Tank",
      "Mage"
    ]
  },
  {
    "id": "Corki",
    "name": "Corki",
    "title": "the Daring Bombardier",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Darius",
    "name": "Darius",
    "title": "the Hand of Noxus",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Diana",
    "name": "Diana",
    "title": "Scorn of the Moon",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Draven",
    "name": "Draven",
    "title": "the Glorious Executioner",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "DrMundo",
    "name": "Dr. Mundo",
    "title": "the Madman of Zaun",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Ekko",
    "name": "Ekko",
    "title": "the Boy Who Shattered Time",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Elise",
    "name": "Elise",
    "title": "the Spider Queen",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Evelynn",
    "name": "Evelynn",
    "title": "Agony's Embrace",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Ezreal",
    "name": "Ezreal",
    "title": "the Prodigal Explorer",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Fiddlesticks",
    "name": "Fiddlesticks",
    "title": "the Ancient Fear",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Fiora",
    "name": "Fiora",
    "title": "the Grand Duelist",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Fizz",
    "name": "Fizz",
    "title": "the Tidal Trickster",
    "image": "",
    "tags": [
      "Assassin",
      "Fighter"
    ]
  },
  {
    "id": "Galio",
    "name": "Galio",
    "title": "the Colossus",
    "image": "",
    "tags": [
      "Tank",
      "Mage"
    ]
  },
  {
    "id": "Gangplank",
    "name": "Gangplank",
    "title": "the Saltwater Scourge",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Garen",
    "name": "Garen",
    "title": "The Might of Demacia",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Gnar",
    "name": "Gnar",
    "title": "the Missing Link",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Gragas",
    "name": "Gragas",
    "title": "the Rabble Rouser",
    "image": "",
    "tags": [
      "Fighter",
      "Mage"
    ]
  },
  {
    "id": "Graves",
    "name": "Graves",
    "title": "the Outlaw",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Gwen",
    "name": "Gwen",
    "title": "The Hallowed Seamstress",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Hecarim",
    "name": "Hecarim",
    "title": "the Shadow of War",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Heimerdinger",
    "name": "Heimerdinger",
    "title": "the Revered Inventor",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Hwei",
    "name": "Hwei",
    "title": "the Visionary",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Illaoi",
    "name": "Illaoi",
    "title": "the Kraken Priestess",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Irelia",
    "name": "Irelia",
    "title": "the Blade Dancer",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Ivern",
    "name": "Ivern",
    "title": "the Green Father",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Janna",
    "name": "Janna",
    "title": "the Storm's Fury",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "JarvanIV",
    "name": "Jarvan IV",
    "title": "the Exemplar of Demacia",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Jax",
    "name": "Jax",
    "title": "Grandmaster at Arms",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Jayce",
    "name": "Jayce",
    "title": "the Defender of Tomorrow",
    "image": "",
    "tags": [
      "Fighter",
      "Marksman"
    ]
  },
  {
    "id": "Jhin",
    "name": "Jhin",
    "title": "the Virtuoso",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Jinx",
    "name": "Jinx",
    "title": "the Loose Cannon",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Kaisa",
    "name": "Kai'Sa",
    "title": "Daughter of the Void",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Kalista",
    "name": "Kalista",
    "title": "the Spear of Vengeance",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Karma",
    "name": "Karma",
    "title": "the Enlightened One",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Karthus",
    "name": "Karthus",
    "title": "the Deathsinger",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Kassadin",
    "name": "Kassadin",
    "title": "the Void Walker",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Katarina",
    "name": "Katarina",
    "title": "the Sinister Blade",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Kayle",
    "name": "Kayle",
    "title": "the Righteous",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Kayn",
    "name": "Kayn",
    "title": "the Shadow Reaper",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Kennen",
    "name": "Kennen",
    "title": "the Heart of the Tempest",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Khazix",
    "name": "Kha'Zix",
    "title": "the Voidreaver",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Kindred",
    "name": "Kindred",
    "title": "The Eternal Hunters",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Kled",
    "name": "Kled",
    "title": "the Cantankerous Cavalier",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "KogMaw",
    "name": "Kog'Maw",
    "title": "the Mouth of the Abyss",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "KSante",
    "name": "K'Sante",
    "title": "the Pride of Nazumah",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Leblanc",
    "name": "LeBlanc",
    "title": "the Deceiver",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "LeeSin",
    "name": "Lee Sin",
    "title": "the Blind Monk",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Leona",
    "name": "Leona",
    "title": "the Radiant Dawn",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Lillia",
    "name": "Lillia",
    "title": "the Bashful Bloom",
    "image": "",
    "tags": [
      "Fighter",
      "Mage"
    ]
  },
  {
    "id": "Lissandra",
    "name": "Lissandra",
    "title": "the Ice Witch",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Locke",
    "name": "Locke",
    "title": "the Ashen Exorcist",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Lucian",
    "name": "Lucian",
    "title": "the Purifier",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Lulu",
    "name": "Lulu",
    "title": "the Fae Sorceress",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Lux",
    "name": "Lux",
    "title": "the Lady of Luminosity",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Malphite",
    "name": "Malphite",
    "title": "Shard of the Monolith",
    "image": "",
    "tags": [
      "Tank",
      "Mage"
    ]
  },
  {
    "id": "Malzahar",
    "name": "Malzahar",
    "title": "the Prophet of the Void",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Maokai",
    "name": "Maokai",
    "title": "the Twisted Treant",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "MasterYi",
    "name": "Master Yi",
    "title": "the Wuju Bladesman",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Mel",
    "name": "Mel",
    "title": "the Soul's Reflection",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Milio",
    "name": "Milio",
    "title": "The Gentle Flame",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "MissFortune",
    "name": "Miss Fortune",
    "title": "the Bounty Hunter",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "MonkeyKing",
    "name": "Wukong",
    "title": "the Monkey King",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Mordekaiser",
    "name": "Mordekaiser",
    "title": "the Iron Revenant",
    "image": "",
    "tags": [
      "Fighter",
      "Mage"
    ]
  },
  {
    "id": "Morgana",
    "name": "Morgana",
    "title": "the Fallen",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Naafiri",
    "name": "Naafiri",
    "title": "the Hound of a Hundred Bites",
    "image": "",
    "tags": [
      "Assassin",
      "Fighter"
    ]
  },
  {
    "id": "Nami",
    "name": "Nami",
    "title": "the Tidecaller",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Nasus",
    "name": "Nasus",
    "title": "the Curator of the Sands",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Nautilus",
    "name": "Nautilus",
    "title": "the Titan of the Depths",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Neeko",
    "name": "Neeko",
    "title": "the Curious Chameleon",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Nidalee",
    "name": "Nidalee",
    "title": "the Bestial Huntress",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Nilah",
    "name": "Nilah",
    "title": "the Joy Unbound",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Nocturne",
    "name": "Nocturne",
    "title": "the Eternal Nightmare",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Nunu",
    "name": "Nunu & Willump",
    "title": "the Boy and His Yeti",
    "image": "",
    "tags": [
      "Tank",
      "Mage"
    ]
  },
  {
    "id": "Olaf",
    "name": "Olaf",
    "title": "the Berserker",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Orianna",
    "name": "Orianna",
    "title": "the Lady of Clockwork",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Ornn",
    "name": "Ornn",
    "title": "The Fire below the Mountain",
    "image": "",
    "tags": [
      "Tank"
    ]
  },
  {
    "id": "Pantheon",
    "name": "Pantheon",
    "title": "the Unbreakable Spear",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Poppy",
    "name": "Poppy",
    "title": "Keeper of the Hammer",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Pyke",
    "name": "Pyke",
    "title": "the Bloodharbor Ripper",
    "image": "",
    "tags": [
      "Support",
      "Assassin"
    ]
  },
  {
    "id": "Qiyana",
    "name": "Qiyana",
    "title": "Empress of the Elements",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Quinn",
    "name": "Quinn",
    "title": "Demacia's Wings",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Rakan",
    "name": "Rakan",
    "title": "The Charmer",
    "image": "",
    "tags": [
      "Support"
    ]
  },
  {
    "id": "Rammus",
    "name": "Rammus",
    "title": "the Armordillo",
    "image": "",
    "tags": [
      "Tank"
    ]
  },
  {
    "id": "RekSai",
    "name": "Rek'Sai",
    "title": "the Void Burrower",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Rell",
    "name": "Rell",
    "title": "the Iron Maiden",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Renata",
    "name": "Renata Glasc",
    "title": "the Chem-Baroness",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Renekton",
    "name": "Renekton",
    "title": "the Butcher of the Sands",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Rengar",
    "name": "Rengar",
    "title": "the Pridestalker",
    "image": "",
    "tags": [
      "Assassin",
      "Fighter"
    ]
  },
  {
    "id": "Riven",
    "name": "Riven",
    "title": "the Exile",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Rumble",
    "name": "Rumble",
    "title": "the Mechanized Menace",
    "image": "",
    "tags": [
      "Fighter",
      "Mage"
    ]
  },
  {
    "id": "Ryze",
    "name": "Ryze",
    "title": "the Rune Mage",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Samira",
    "name": "Samira",
    "title": "the Desert Rose",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Sejuani",
    "name": "Sejuani",
    "title": "Fury of the North",
    "image": "",
    "tags": [
      "Tank"
    ]
  },
  {
    "id": "Senna",
    "name": "Senna",
    "title": "the Redeemer",
    "image": "",
    "tags": [
      "Support",
      "Marksman"
    ]
  },
  {
    "id": "Seraphine",
    "name": "Seraphine",
    "title": "the Starry-Eyed Songstress",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Sett",
    "name": "Sett",
    "title": "the Boss",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Shaco",
    "name": "Shaco",
    "title": "the Demon Jester",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Shen",
    "name": "Shen",
    "title": "the Eye of Twilight",
    "image": "",
    "tags": [
      "Tank"
    ]
  },
  {
    "id": "Shyvana",
    "name": "Shyvana",
    "title": "the Half-Dragon",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Singed",
    "name": "Singed",
    "title": "the Mad Chemist",
    "image": "",
    "tags": [
      "Tank",
      "Mage"
    ]
  },
  {
    "id": "Sion",
    "name": "Sion",
    "title": "The Undead Juggernaut",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Sivir",
    "name": "Sivir",
    "title": "the Battle Mistress",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Skarner",
    "name": "Skarner",
    "title": "the Primordial Sovereign",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Smolder",
    "name": "Smolder",
    "title": "the Fiery Fledgling",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Sona",
    "name": "Sona",
    "title": "Maven of the Strings",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Soraka",
    "name": "Soraka",
    "title": "the Starchild",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Swain",
    "name": "Swain",
    "title": "the Noxian Grand General",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Sylas",
    "name": "Sylas",
    "title": "the Unshackled",
    "image": "",
    "tags": [
      "Mage",
      "Assassin"
    ]
  },
  {
    "id": "Syndra",
    "name": "Syndra",
    "title": "the Dark Sovereign",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "TahmKench",
    "name": "Tahm Kench",
    "title": "The River King",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Taliyah",
    "name": "Taliyah",
    "title": "the Stoneweaver",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Talon",
    "name": "Talon",
    "title": "the Blade's Shadow",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Taric",
    "name": "Taric",
    "title": "the Shield of Valoran",
    "image": "",
    "tags": [
      "Support",
      "Tank"
    ]
  },
  {
    "id": "Teemo",
    "name": "Teemo",
    "title": "the Swift Scout",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Thresh",
    "name": "Thresh",
    "title": "the Chain Warden",
    "image": "",
    "tags": [
      "Support",
      "Tank"
    ]
  },
  {
    "id": "Tristana",
    "name": "Tristana",
    "title": "the Yordle Gunner",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Trundle",
    "name": "Trundle",
    "title": "the Troll King",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Tryndamere",
    "name": "Tryndamere",
    "title": "the Barbarian King",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "TwistedFate",
    "name": "Twisted Fate",
    "title": "the Card Master",
    "image": "",
    "tags": [
      "Mage",
      "Marksman"
    ]
  },
  {
    "id": "Twitch",
    "name": "Twitch",
    "title": "the Plague Rat",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Udyr",
    "name": "Udyr",
    "title": "the Spirit Walker",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Urgot",
    "name": "Urgot",
    "title": "the Dreadnought",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Varus",
    "name": "Varus",
    "title": "the Arrow of Retribution",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Vayne",
    "name": "Vayne",
    "title": "the Night Hunter",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Veigar",
    "name": "Veigar",
    "title": "the Tiny Master of Evil",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Velkoz",
    "name": "Vel'Koz",
    "title": "the Eye of the Void",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Vex",
    "name": "Vex",
    "title": "the Gloomist",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Vi",
    "name": "Vi",
    "title": "the Piltover Enforcer",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Viego",
    "name": "Viego",
    "title": "The Ruined King",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Viktor",
    "name": "Viktor",
    "title": "the Herald of the Arcane",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Vladimir",
    "name": "Vladimir",
    "title": "the Crimson Reaper",
    "image": "",
    "tags": [
      "Mage",
      "Fighter"
    ]
  },
  {
    "id": "Volibear",
    "name": "Volibear",
    "title": "the Relentless Storm",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Warwick",
    "name": "Warwick",
    "title": "the Uncaged Wrath of Zaun",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Xayah",
    "name": "Xayah",
    "title": "the Rebel",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Xerath",
    "name": "Xerath",
    "title": "the Magus Ascendant",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "XinZhao",
    "name": "Xin Zhao",
    "title": "the Seneschal of Demacia",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Yasuo",
    "name": "Yasuo",
    "title": "the Unforgiven",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Yone",
    "name": "Yone",
    "title": "the Unforgotten",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Yorick",
    "name": "Yorick",
    "title": "Shepherd of Souls",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Yunara",
    "name": "Yunara",
    "title": "the Unbroken Faith",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Yuumi",
    "name": "Yuumi",
    "title": "the Magical Cat",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Zaahen",
    "name": "Zaahen",
    "title": "The Unsundered",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Zac",
    "name": "Zac",
    "title": "the Secret Weapon",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Zed",
    "name": "Zed",
    "title": "the Master of Shadows",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Zeri",
    "name": "Zeri",
    "title": "The Spark of Zaun",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Ziggs",
    "name": "Ziggs",
    "title": "the Hexplosives Expert",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Zilean",
    "name": "Zilean",
    "title": "the Chronokeeper",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Zoe",
    "name": "Zoe",
    "title": "the Aspect of Twilight",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Zyra",
    "name": "Zyra",
    "title": "Rise of the Thorns",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  }
];

// src/utils/championNumericKeys.ts
var STATIC_CHAMPION_KEY_TO_ID = {
  1: "Annie",
  2: "Olaf",
  3: "Galio",
  4: "TwistedFate",
  5: "XinZhao",
  6: "Urgot",
  7: "Leblanc",
  8: "Vladimir",
  9: "Fiddlesticks",
  10: "Kayle",
  11: "MasterYi",
  12: "Alistar",
  13: "Ryze",
  14: "Sion",
  15: "Sivir",
  16: "Soraka",
  17: "Teemo",
  18: "Tristana",
  19: "Warwick",
  20: "Nunu",
  21: "MissFortune",
  22: "Ashe",
  23: "Tryndamere",
  24: "Jax",
  25: "Morgana",
  26: "Zilean",
  27: "Singed",
  28: "Evelynn",
  29: "Twitch",
  30: "Karthus",
  31: "Chogath",
  32: "Amumu",
  33: "Rammus",
  34: "Anivia",
  35: "Shaco",
  36: "DrMundo",
  37: "Sona",
  38: "Kassadin",
  39: "Irelia",
  40: "Janna",
  41: "Gangplank",
  42: "Corki",
  43: "Karma",
  44: "Taric",
  45: "Veigar",
  48: "Trundle",
  50: "Swain",
  51: "Caitlyn",
  53: "Blitzcrank",
  54: "Malphite",
  55: "Katarina",
  56: "Nocturne",
  57: "Maokai",
  58: "Renekton",
  59: "JarvanIV",
  60: "Elise",
  61: "Orianna",
  62: "MonkeyKing",
  63: "Brand",
  64: "LeeSin",
  67: "Vayne",
  68: "Rumble",
  69: "Cassiopeia",
  72: "Skarner",
  74: "Heimerdinger",
  75: "Nasus",
  76: "Nidalee",
  77: "Udyr",
  78: "Poppy",
  79: "Gragas",
  80: "Pantheon",
  81: "Ezreal",
  82: "Mordekaiser",
  83: "Yorick",
  84: "Akali",
  85: "Kennen",
  86: "Garen",
  89: "Leona",
  90: "Malzahar",
  91: "Talon",
  92: "Riven",
  96: "KogMaw",
  98: "Shen",
  99: "Lux",
  101: "Xerath",
  102: "Shyvana",
  103: "Ahri",
  104: "Graves",
  105: "Fizz",
  106: "Volibear",
  107: "Rengar",
  110: "Varus",
  111: "Nautilus",
  112: "Viktor",
  113: "Sejuani",
  114: "Fiora",
  115: "Ziggs",
  117: "Lulu",
  119: "Draven",
  120: "Hecarim",
  121: "Khazix",
  122: "Darius",
  126: "Jayce",
  127: "Lissandra",
  131: "Diana",
  133: "Quinn",
  134: "Syndra",
  136: "AurelionSol",
  141: "Kayn",
  142: "Zoe",
  143: "Zyra",
  145: "Kaisa",
  147: "Seraphine",
  150: "Gnar",
  154: "Zac",
  157: "Yasuo",
  161: "Velkoz",
  163: "Taliyah",
  164: "Camille",
  166: "Akshan",
  200: "Belveth",
  201: "Braum",
  202: "Jhin",
  203: "Kindred",
  221: "Zeri",
  222: "Jinx",
  223: "TahmKench",
  233: "Briar",
  234: "Viego",
  235: "Senna",
  236: "Lucian",
  238: "Zed",
  240: "Kled",
  245: "Ekko",
  246: "Qiyana",
  254: "Vi",
  266: "Aatrox",
  267: "Nami",
  268: "Azir",
  350: "Yuumi",
  360: "Samira",
  412: "Thresh",
  420: "Illaoi",
  421: "RekSai",
  427: "Ivern",
  429: "Kalista",
  432: "Bard",
  497: "Rakan",
  498: "Xayah",
  516: "Ornn",
  517: "Sylas",
  518: "Neeko",
  523: "Aphelios",
  526: "Rell",
  555: "Pyke",
  711: "Vex",
  777: "Yone",
  799: "Ambessa",
  800: "Mel",
  804: "Yunara",
  805: "Locke",
  875: "Sett",
  876: "Lillia",
  887: "Gwen",
  888: "Renata",
  893: "Aurora",
  895: "Nilah",
  897: "KSante",
  901: "Smolder",
  902: "Milio",
  904: "Zaahen",
  910: "Hwei",
  950: "Naafiri"
};
var CANONICAL_BY_LOWER = new Map(
  OFFICIAL_173_CHAMPIONS.flatMap((c) => [
    [c.id.toLowerCase(), c.id],
    [c.name.toLowerCase(), c.id]
  ])
);
var RIOT_NAME_ALIASES = {
  fiddlesticks: "Fiddlesticks",
  wukong: "MonkeyKing",
  monkeyking: "MonkeyKing",
  renataglasc: "Renata",
  "renata glasc": "Renata",
  nunuwillump: "Nunu",
  "nunu & willump": "Nunu",
  ksante: "KSante",
  "k'sante": "KSante",
  belveth: "Belveth",
  "bel'veth": "Belveth",
  chogath: "Chogath",
  "cho'gath": "Chogath",
  khazix: "Khazix",
  "kha'zix": "Khazix",
  velkoz: "Velkoz",
  "vel'koz": "Velkoz",
  reksai: "RekSai",
  "rek'sai": "RekSai",
  kaisa: "Kaisa",
  "kai'sa": "Kaisa",
  kogmaw: "KogMaw",
  "kog'maw": "KogMaw",
  leesin: "LeeSin",
  masteryi: "MasterYi",
  missfortune: "MissFortune",
  tahmkench: "TahmKench",
  twistedfate: "TwistedFate",
  xinzhao: "XinZhao",
  aurelionsol: "AurelionSol",
  drmundo: "DrMundo",
  jarvaniv: "JarvanIV"
};
function resolveDraftmasterChampionId(params) {
  const num2 = typeof params.numericKey === "number" ? params.numericKey : typeof params.numericKey === "string" && /^\d+$/.test(params.numericKey.trim()) ? Number(params.numericKey.trim()) : null;
  if (num2 !== null && Number.isInteger(num2) && num2 > 0) {
    const fromDynamic = params.dynamicKeyMap?.get(num2);
    if (fromDynamic) return fromDynamic;
    const fromStatic = STATIC_CHAMPION_KEY_TO_ID[num2];
    if (fromStatic) return fromStatic;
  }
  const rawName = typeof params.riotChampionName === "string" ? params.riotChampionName.trim() : void 0;
  if (rawName) {
    const lower = rawName.toLowerCase();
    const compact = lower.replace(/[^a-z0-9]/g, "");
    return CANONICAL_BY_LOWER.get(lower) || RIOT_NAME_ALIASES[lower] || RIOT_NAME_ALIASES[compact] || null;
  }
  return null;
}
function buildChampionKeyMapFromDdragonData(ddragonJson) {
  const map = /* @__PURE__ */ new Map();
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

// src/companion/playerProfile.ts
function laneToRole(lane, role) {
  const l = (typeof lane === "string" ? lane : "").toUpperCase();
  const r = (typeof role === "string" ? role : "").toUpperCase();
  if (l === "TOP") return "TOP";
  if (l === "JUNGLE") return "JUNGLE";
  if (l === "MIDDLE" || l === "MID") return "MID";
  if (l === "BOTTOM" || l === "BOT") {
    if (r.includes("SUPPORT")) return "SUPPORT";
    if (r.includes("CARRY") || r === "SOLO" || r === "NONE" || r === "") return "ADC";
    return "ADC";
  }
  if (l === "UTILITY" || l === "SUPPORT") return "SUPPORT";
  return null;
}

// src/companion/matchDetail.ts
var num = (v, d = 0) => asNum(v) ?? d;
var rec = (v) => isRec(v) ? v : {};
function parsePerks(p) {
  const perks = rec(p.perks);
  const styles = Array.isArray(perks.styles) ? perks.styles.filter(isRec) : [];
  if (styles.length === 0) return null;
  const primary = styles.find((s) => s.description === "primaryStyle") ?? styles[0];
  const sub = styles.find((s) => s.description === "subStyle") ?? styles[1];
  const sel = (s) => Array.isArray(s?.selections) ? s.selections.filter(isRec).map((x) => num(x.perk)).filter((x) => x > 0) : [];
  const sp = rec(perks.statPerks);
  return {
    primaryStyle: num(primary?.style),
    subStyle: num(sub?.style),
    selections: [...sel(primary), ...sel(sub)],
    shards: [num(sp.offense), num(sp.flex), num(sp.defense)]
  };
}
function buildMatchDetail(matchDto, timelineDto, dur) {
  const info = rec(rec(matchDto).info);
  const parts = Array.isArray(info.participants) ? info.participants.filter(isRec) : [];
  if (parts.length === 0) return null;
  const minutes = Math.max(1, dur / 60);
  const teamKills = { 100: 0, 200: 0 };
  for (const p of parts) teamKills[num(p.teamId) === 200 ? 200 : 100] += num(p.kills);
  const tl = rec(timelineDto);
  const rawFrames = (Array.isArray(rec(tl.info).frames) ? rec(tl.info).frames : Array.isArray(tl.frames) ? tl.frames : []).filter(isRec);
  const purchases = [];
  const kills = [];
  const wards = [];
  const skills = /* @__PURE__ */ new Map();
  const seriesMap = /* @__PURE__ */ new Map();
  const bump = (pid) => {
    let s = seriesMap.get(pid);
    if (!s) {
      s = { participantId: pid, gold: [], xp: [], cs: [], level: [] };
      seriesMap.set(pid, s);
    }
    return s;
  };
  rawFrames.forEach((f, idx) => {
    const pf = rec(f.participantFrames);
    for (const [k, v] of Object.entries(pf)) {
      const pid = Number(k);
      if (!Number.isInteger(pid) || pid <= 0) continue;
      const fr = rec(v);
      const s = bump(pid);
      s.gold[idx] = num(fr.totalGold);
      s.xp[idx] = num(fr.xp);
      s.level[idx] = num(fr.level, 1);
      s.cs[idx] = num(fr.minionsKilled) + num(fr.jungleMinionsKilled);
    }
    const evs = Array.isArray(f.events) ? f.events.filter(isRec) : [];
    for (const e of evs) {
      const type = String(e.type ?? "");
      const ts = num(e.timestamp);
      const pid = num(e.participantId);
      if (type === "ITEM_PURCHASED" && pid > 0) purchases.push({ participantId: pid, timestampMs: ts, itemId: num(e.itemId) });
      else if (type === "ITEM_SOLD" && pid > 0) purchases.push({ participantId: pid, timestampMs: ts, itemId: num(e.itemId), sold: true });
      else if (type === "ITEM_UNDO" && pid > 0) {
        const before = num(e.beforeId);
        for (let i = purchases.length - 1; i >= 0; i--) {
          const x = purchases[i];
          if (x.participantId === pid && x.itemId === before && !x.sold) {
            purchases.splice(i, 1);
            break;
          }
        }
      } else if (type === "SKILL_LEVEL_UP" && pid > 0 && String(e.levelUpType ?? "NORMAL") === "NORMAL") {
        const arr = skills.get(pid) ?? [];
        arr.push(num(e.skillSlot));
        skills.set(pid, arr);
      } else if (type === "CHAMPION_KILL") {
        const pos = rec(e.position);
        kills.push({
          timestampMs: ts,
          killerId: num(e.killerId),
          victimId: num(e.victimId),
          assistingIds: Array.isArray(e.assistingParticipantIds) ? e.assistingParticipantIds.map((x) => num(x)).filter((x) => x > 0) : [],
          x: typeof pos.x === "number" ? pos.x : void 0,
          y: typeof pos.y === "number" ? pos.y : void 0,
          bounty: num(e.bounty) + num(e.shutdownBounty) || void 0
        });
      } else if (type === "WARD_PLACED" && num(e.creatorId) > 0) wards.push({ timestampMs: ts, participantId: num(e.creatorId), kind: "PLACED", wardType: String(e.wardType ?? "") });
      else if (type === "WARD_KILL" && num(e.killerId) > 0) wards.push({ timestampMs: ts, participantId: num(e.killerId), kind: "KILLED", wardType: String(e.wardType ?? "") });
    }
  });
  const players = parts.map((p, i) => {
    const pid = num(p.participantId, i + 1);
    const teamId = num(p.teamId) === 200 ? 200 : 100;
    const ch = rec(p.challenges);
    const cs = num(p.totalMinionsKilled) + num(p.neutralMinionsKilled);
    const items = [0, 1, 2, 3, 4, 5, 6].map((n) => num(p[`item${n}`]));
    const tk = teamKills[teamId];
    return {
      participantId: pid,
      teamId,
      championId: null,
      // lo completa el normalizador con el mapeo Draftmaster
      championName: String(p.championName ?? ""),
      role: typeof p.teamPosition === "string" && p.teamPosition ? p.teamPosition : null,
      summonerName: String(p.riotIdGameName || p.summonerName || ""),
      tagLine: typeof p.riotIdTagline === "string" ? p.riotIdTagline : void 0,
      puuid: typeof p.puuid === "string" ? p.puuid : void 0,
      win: p.win === true,
      level: num(p.champLevel, 1),
      kills: num(p.kills),
      deaths: num(p.deaths),
      assists: num(p.assists),
      cs,
      csPerMin: Math.round(cs / minutes * 10) / 10,
      goldEarned: num(p.goldEarned),
      damageToChampions: num(p.totalDamageDealtToChampions),
      damagePhysical: num(p.physicalDamageDealtToChampions),
      damageMagic: num(p.magicDamageDealtToChampions),
      damageTrue: num(p.trueDamageDealtToChampions),
      damageTaken: num(p.totalDamageTaken),
      healing: num(p.totalHeal),
      visionScore: num(p.visionScore),
      wardsPlaced: num(p.wardsPlaced),
      wardsKilled: num(p.wardsKilled),
      controlWards: num(p.visionWardsBoughtInGame),
      killParticipation: tk > 0 ? Math.min(1, (num(p.kills) + num(p.assists)) / tk) : 0,
      soloKills: num(ch.soloKills),
      doubleKills: num(p.doubleKills),
      tripleKills: num(p.tripleKills),
      quadraKills: num(p.quadraKills),
      pentaKills: num(p.pentaKills),
      damageToObjectives: num(p.damageDealtToObjectives),
      turretTakedowns: num(p.turretTakedowns) || num(p.turretKills),
      items,
      spells: [num(p.summoner1Id), num(p.summoner2Id)],
      perks: parsePerks(p),
      skillOrder: skills.get(pid) ?? []
    };
  });
  return {
    version: 1,
    players,
    purchases,
    series: [...seriesMap.values()].sort((a, b) => a.participantId - b.participantId),
    kills,
    wards,
    gameVersion: typeof info.gameVersion === "string" ? info.gameVersion : void 0
  };
}

// src/companion/postGameNormalize.ts
var RIOT_ROLE_MAP = {
  TOP: "TOP",
  JUNGLE: "JUNGLE",
  MIDDLE: "MID",
  MID: "MID",
  BOTTOM: "ADC",
  ADC: "ADC",
  UTILITY: "SUPPORT",
  SUPPORT: "SUPPORT"
};
function normalizeRole(teamPos, lane, role) {
  const tp = (asStr(teamPos) ?? "").trim().toUpperCase();
  if (tp && RIOT_ROLE_MAP[tp]) return RIOT_ROLE_MAP[tp];
  return laneToRole(lane, role);
}
function normalizeEliteKind(raw) {
  const s = (asStr(raw) ?? "").toUpperCase();
  if (s === "DRAGON") return "DRAGON";
  if (s === "BARON_NASHOR" || s === "BARON") return "BARON_NASHOR";
  if (s === "RIFTHERALD" || s === "RIFT_HERALD") return "RIFTHERALD";
  if (s === "HORDE" || s === "VOIDGRUB") return "HORDE";
  if (s === "ATAKHAN") return "ATAKHAN";
  return "OTHER";
}
function normalizeTimeline(raw, participantTeams) {
  const rawFramesAny = raw?.info?.frames ?? raw?.frames;
  if (!Array.isArray(rawFramesAny) || rawFramesAny.length === 0) return null;
  const rawFrames = rawFramesAny.filter(isRec);
  if (rawFrames.length === 0) return null;
  const frames = [];
  const events = [];
  const idOf = (v) => {
    const n = asNum(v);
    return n !== void 0 && Number.isInteger(n) ? n : void 0;
  };
  for (const f of rawFrames) {
    const ts = Math.max(0, asNum(f.timestamp) ?? 0);
    const pfOut = {};
    for (const [key, val] of Object.entries(asRec(f.participantFrames))) {
      const pid = Number(key);
      if (!Number.isInteger(pid) || pid <= 0 || !isRec(val)) continue;
      const gold = asCount(val.totalGold);
      if (gold === void 0) continue;
      const mk = countReader();
      const minions = mk.cnt(val.minionsKilled, "minionsKilled"), jungle = mk.cnt(val.jungleMinionsKilled, "jungleMinionsKilled");
      if (mk.bad.length) continue;
      const lv = asCount(val.level);
      pfOut[pid] = {
        totalGold: gold,
        xp: asCount(val.xp),
        level: lv !== void 0 && lv >= 1 ? lv : void 0,
        minionsKilled: minions,
        jungleMinionsKilled: jungle
      };
    }
    const complete = [...participantTeams.keys()].every((pid) => pfOut[pid] !== void 0);
    if (complete) frames.push({ timestampMs: ts, minute: Math.round(ts / 6e4), participants: pfOut });
    for (const ev of asRecs(f.events)) {
      const evTs = Math.max(0, asNum(ev.timestamp) ?? ts);
      const assists = asArr(ev.assistingParticipantIds).map(idOf).filter((x) => x !== void 0 && x > 0);
      const killerNum = idOf(ev.killerId);
      const victimNum = idOf(ev.victimId);
      const pos = asRec(ev.position);
      if (ev.type === "CHAMPION_KILL" && victimNum !== void 0 && victimNum > 0) {
        events.push({
          type: "CHAMPION_KILL",
          timestampMs: evTs,
          killerId: killerNum ?? 0,
          victimId: victimNum,
          assistingIds: assists,
          ...typeof pos.x === "number" && typeof pos.y === "number" ? { x: pos.x, y: pos.y } : {}
        });
      } else if (ev.type === "ELITE_MONSTER_KILL") {
        const killerId = killerNum ?? 0;
        const kt = asTeamId(ev.killerTeamId);
        const kTeam = kt ?? (participantTeams.get(killerId) ?? null);
        events.push({
          type: "ELITE_MONSTER_KILL",
          timestampMs: evTs,
          monsterType: normalizeEliteKind(ev.monsterType),
          killerTeamId: kTeam,
          killerId,
          assistingIds: assists
        });
      } else if (ev.type === "BUILDING_KILL" && asTeamId(ev.teamId)) {
        const lostTeamId = asTeamId(ev.teamId);
        const killerTeamId = lostTeamId === 100 ? 200 : 100;
        events.push({
          type: "BUILDING_KILL",
          timestampMs: evTs,
          buildingType: ev.buildingType === "INHIBITOR_BUILDING" ? "INHIBITOR_BUILDING" : "TOWER_BUILDING",
          laneType: asStr(ev.laneType),
          towerType: asStr(ev.towerType),
          lostTeamId,
          killerTeamId,
          killerId: killerNum ?? 0,
          assistingIds: assists
        });
      } else if (ev.type === "TURRET_PLATE_DESTROYED" && asTeamId(ev.teamId)) {
        const lostTeamId = asTeamId(ev.teamId);
        events.push({
          type: "TURRET_PLATE_DESTROYED",
          timestampMs: evTs,
          lostTeamId,
          killerTeamId: lostTeamId === 100 ? 200 : 100,
          killerId: killerNum ?? 0
        });
      }
    }
  }
  frames.sort((a, b) => a.timestampMs - b.timestampMs);
  events.sort((a, b) => a.timestampMs - b.timestampMs);
  return { frames, events };
}
function finalizeTeams(raw, participants) {
  const out = [];
  for (const t of raw) {
    let win = t.win;
    if (win === void 0) {
      const ws = new Set(participants.filter((p) => p.teamId === t.teamId).map((p) => p.win));
      if (ws.size === 1) win = [...ws][0];
    }
    if (win !== void 0) out.push({ ...t, win });
  }
  return out;
}
function normalizeRiotMatchToPostGame(matchDto, timelineDto, myPuuid, dynamicKeyMap) {
  const info = matchDto?.info;
  if (!isRec(info) || !Array.isArray(info.participants) || info.participants.length === 0) return null;
  const rawDuration = asNum(info.gameDuration) ?? 0;
  const durationSec = rawDuration > 25e3 ? Math.round(rawDuration / 1e3) : Math.round(rawDuration);
  const { bad, cnt } = countReader();
  const rawTeams = [];
  const teamWinById = /* @__PURE__ */ new Map();
  for (const t of asRecs(info.teams)) {
    const teamId = asTeamId(t.teamId);
    if (!teamId) continue;
    const obj = asRec(t.objectives);
    const kills = (k) => cnt(asRec(obj[k]).kills, `team${teamId}.${k}`);
    const win = asBool(t.win);
    if (win !== void 0) teamWinById.set(teamId, win);
    rawTeams.push({
      teamId,
      win,
      dragons: kills("dragon"),
      barons: kills("baron"),
      heralds: kills("riftHerald"),
      voidgrubs: kills("horde"),
      atakhan: kills("atakhan"),
      towers: kills("tower"),
      inhibitors: kills("inhibitor"),
      firstBlood: asBool(asRec(obj.champion).first)
    });
  }
  const participants = [];
  for (let idx = 0; idx < info.participants.length; idx++) {
    const p = info.participants[idx];
    if (!isRec(p)) return null;
    const pidRaw = asNum(p.participantId);
    const pid = pidRaw !== void 0 && Number.isInteger(pidRaw) && pidRaw > 0 ? pidRaw : idx + 1;
    const teamId = asTeamId(p.teamId);
    if (!teamId) return null;
    const pWin = asBool(p.win), tWin = teamWinById.get(teamId);
    if (pWin !== void 0 && tWin !== void 0 && pWin !== tWin) return null;
    const win = pWin ?? tWin;
    if (win === void 0) return null;
    const ch = asRec(p.challenges);
    participants.push({
      participantId: pid,
      teamId,
      puuid: asStr(p.puuid),
      summonerName: asStr(p.riotIdGameName) || asStr(p.summonerName),
      championId: resolveDraftmasterChampionId({
        numericKey: asNum(p.championId),
        riotChampionName: asStr(p.championName),
        dynamicKeyMap
      }),
      role: normalizeRole(p.teamPosition || p.individualPosition),
      win,
      kills: cnt(p.kills, "kills"),
      deaths: cnt(p.deaths, "deaths"),
      assists: cnt(p.assists, "assists"),
      cs: cnt(p.totalMinionsKilled, "totalMinionsKilled") + cnt(p.neutralMinionsKilled, "neutralMinionsKilled"),
      goldEarned: cnt(p.goldEarned, "goldEarned"),
      damageToChampions: cnt(p.totalDamageDealtToChampions, "totalDamageDealtToChampions"),
      damageToObjectives: cnt(p.damageDealtToObjectives, "damageDealtToObjectives"),
      visionScore: cnt(p.visionScore, "visionScore"),
      wardsPlaced: cnt(p.wardsPlaced, "wardsPlaced"),
      wardsKilled: cnt(p.wardsKilled, "wardsKilled"),
      controlWardsBought: cnt(p.visionWardsBoughtInGame, "visionWardsBoughtInGame"),
      turretKills: cnt(p.turretKills, "turretKills"),
      soloKills: asCount(ch.soloKills),
      // opcionales del modelo: inválido = ausente (undefined), no 0
      timeCcOthers: asCount(p.timeCCingOthers)
    });
  }
  if (bad.length) return null;
  const teams = finalizeTeams(rawTeams, participants);
  const me = participants.find((p) => p.puuid && p.puuid === myPuuid);
  if (!me) return null;
  const teamMap = /* @__PURE__ */ new Map();
  for (const p of participants) teamMap.set(p.participantId, p.teamId);
  const timeline = normalizeTimeline(timelineDto, teamMap);
  const meta = asRec(matchDto?.metadata);
  const endTs = asNum(info.gameEndTimestamp), createTs = asNum(info.gameCreation), queue = asNum(info.queueId);
  const riotMatchId = asStr(meta.matchId) || (createTs !== void 0 ? `MATCH_${createTs}` : void 0);
  if (!riotMatchId) return null;
  return {
    matchId: riotMatchId,
    source: "RIOT_MATCH_V5",
    queueId: queue ?? null,
    createdAtMs: endTs ?? createTs ?? null,
    durationSec,
    myParticipantId: me.participantId,
    myPuuid,
    participants,
    teams,
    timeline,
    detail: (() => {
      const d = buildMatchDetail(matchDto, timelineDto, durationSec);
      if (d) for (const pl of d.players) {
        const px = participants.find((x) => x.participantId === pl.participantId);
        pl.championId = px?.championId ?? null;
        if (px) {
          pl.win = px.win;
          pl.teamId = px.teamId;
        }
      }
      return d;
    })()
  };
}

// server/riotService.ts
var RiotApiError = class extends Error {
  constructor(status, code, message, retryAfterSec) {
    super(message);
    this.name = "RiotApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
};
var BoundedTtlCache = class {
  constructor(maxEntries = 2e3) {
    this.map = /* @__PURE__ */ new Map();
    this.maxEntries = maxEntries;
  }
  get(key, now) {
    const entry = this.map.get(key);
    if (!entry) return void 0;
    if (now >= entry.expiresAt) {
      this.map.delete(key);
      return void 0;
    }
    return entry.value;
  }
  set(key, value, ttlMs, now) {
    if (this.map.size >= this.maxEntries && !this.map.has(key)) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== void 0) this.map.delete(oldestKey);
    }
    this.map.set(key, { value, expiresAt: now + ttlMs });
  }
  clear() {
    this.map.clear();
  }
};
var TTL_ACCOUNT_MS = 10 * 60 * 1e3;
var TTL_SUMMONER_MS = 10 * 60 * 1e3;
var TTL_LEAGUE_MS = 5 * 60 * 1e3;
var TTL_MASTERY_MS = 10 * 60 * 1e3;
var TTL_LIVE_MS = 15 * 1e3;
var TTL_MATCH_IDS_MS = 3 * 60 * 1e3;
var TTL_MATCH_DETAIL_MS = 24 * 60 * 60 * 1e3;
var TTL_DDRAGON_MAP_MS = 6 * 60 * 60 * 1e3;
var MAX_RETRY_WAIT_MS = 4500;
var FETCH_TIMEOUT_MS = 1e4;
var PUUID_REGEX = /^[a-zA-Z0-9_-]{30,140}$/;
var MATCH_ID_REGEX = /^[A-Z0-9]{2,8}_\d{1,20}$/;
var QUEUE_GROUP = {
  420: "SOLO",
  // Ranked Solo/Duo
  440: "FLEX",
  // Ranked Flex
  400: "NORMAL",
  // Normal Draft
  430: "NORMAL",
  // Blind Pick
  490: "NORMAL",
  // Quickplay
  700: "CLASH"
};
var ID_QUERIES = [
  { group: "SOLO", params: { queue: 420 } },
  { group: "FLEX", params: { queue: 440 } },
  { group: "NORMAL", params: { type: "normal" } },
  { group: "CLASH", params: { queue: 700 } }
];
var ID_PAGE_SIZE = 100;
var ID_MAX_PAGES = 12;
var DEFAULT_NEW_MATCH_BUDGET = 40;
var MAX_NEW_MATCH_BUDGET = 60;
var MAX_KNOWN_IDS = 5e3;
var SYNC_DISCOVERY_BUDGET_MS = 11e3;
var SYNC_TOTAL_BUDGET_MS = 22e3;
var RIOT_POSITION_TO_ROLE = {
  TOP: "TOP",
  JUNGLE: "JUNGLE",
  MIDDLE: "MID",
  MID: "MID",
  BOTTOM: "ADC",
  ADC: "ADC",
  UTILITY: "SUPPORT",
  SUPPORT: "SUPPORT"
};
function parseMatchDraft(dto, matchId) {
  const info = dto?.info;
  if (!info?.participants?.length) return null;
  const roleMap = { TOP: "TOP", JUNGLE: "JUNGLE", MIDDLE: "MID", BOTTOM: "ADC", UTILITY: "SUPPORT" };
  const side = (teamId) => {
    const team = info.teams?.find((t) => t.teamId === teamId);
    return {
      picks: info.participants.filter((p) => p.teamId === teamId && typeof p.championId === "number").map((p) => ({
        role: roleMap[String(p.teamPosition || p.individualPosition || "").toUpperCase()] ?? null,
        championKey: p.championId,
        championName: String(p.championName ?? "")
      })),
      bans: [...team?.bans ?? []].sort((a, b) => (a.pickTurn ?? 0) - (b.pickTurn ?? 0)).map((b) => typeof b.championId === "number" ? b.championId : -1),
      win: typeof team?.win === "boolean" ? team.win : null
    };
  };
  const v = /^(\d+)\.(\d+)/.exec(String(info.gameVersion ?? ""));
  const blue = side(100), red = side(200);
  if (!blue.picks.length || !red.picks.length) return null;
  return { matchId, patch: v ? `${Number(v[1]) + 10}.${Number(v[2])}` : null, queueId: typeof info.queueId === "number" ? info.queueId : null, durationSec: typeof info.gameDuration === "number" ? info.gameDuration : null, blue, red };
}
function sanitizeSecret(text, secret) {
  if (!secret) return text;
  return text.split(secret).join("[REDACTED]");
}
function normalizeRiotIdInput(rawGameName, rawTagLine) {
  if (typeof rawGameName !== "string" || typeof rawTagLine !== "string") {
    throw new RiotApiError(400, "RIOT_INVALID_INPUT", "Deb\xE9s enviar gameName y tagLine v\xE1lidos.");
  }
  const gameName = rawGameName.trim();
  const tagLine = rawTagLine.trim().replace(/^#+/, "");
  if (gameName.length < 1 || gameName.length > 32) {
    throw new RiotApiError(400, "RIOT_INVALID_INPUT", "gameName debe tener entre 1 y 32 caracteres.");
  }
  if (tagLine.length < 1 || tagLine.length > 10) {
    throw new RiotApiError(400, "RIOT_INVALID_INPUT", "tagLine debe tener entre 1 y 10 caracteres.");
  }
  if (/[/?#\\]/.test(gameName) || /[/?#\\]/.test(tagLine)) {
    throw new RiotApiError(400, "RIOT_INVALID_INPUT", "gameName o tagLine contiene caracteres inv\xE1lidos.");
  }
  return { gameName, tagLine };
}
function validatePuuidInput(rawPuuid) {
  if (typeof rawPuuid !== "string") {
    throw new RiotApiError(400, "RIOT_INVALID_PUUID", "PUUID inv\xE1lido.");
  }
  const puuid = rawPuuid.trim();
  if (!PUUID_REGEX.test(puuid)) {
    throw new RiotApiError(400, "RIOT_INVALID_PUUID", "Formato de PUUID inv\xE1lido.");
  }
  return puuid;
}
function validateMatchIdInput(rawMatchId) {
  if (typeof rawMatchId !== "string") {
    throw new RiotApiError(400, "RIOT_INVALID_MATCH_ID", "matchId inv\xE1lido.");
  }
  const matchId = rawMatchId.trim();
  if (!MATCH_ID_REGEX.test(matchId)) {
    throw new RiotApiError(400, "RIOT_INVALID_MATCH_ID", "Formato de matchId inv\xE1lido.");
  }
  return matchId;
}
function validateNumericChampionId(rawChampId) {
  const num2 = typeof rawChampId === "number" ? rawChampId : typeof rawChampId === "string" && /^\d+$/.test(rawChampId.trim()) ? Number(rawChampId.trim()) : NaN;
  if (!Number.isInteger(num2) || num2 <= 0 || num2 > 99999) {
    throw new RiotApiError(400, "RIOT_INVALID_CHAMPION_ID", "ID num\xE9rico de campe\xF3n inv\xE1lido.");
  }
  return num2;
}
function requireRouting(rawRegion) {
  const routing = getRiotRoutingForRegion(rawRegion);
  if (!routing) {
    throw new RiotApiError(400, "RIOT_INVALID_REGION", "Regi\xF3n de Riot no soportada.");
  }
  return routing;
}
function parseRateLimitHeader(header) {
  if (!header) return [];
  return header.split(",").map((part) => {
    const [c, w] = part.trim().split(":").map(Number);
    return Number.isFinite(c) && Number.isFinite(w) && w > 0 ? { count: c, windowSec: w } : null;
  }).filter((x) => x !== null);
}
function normalizeRiotApiKey(raw) {
  let cleaned = raw.replace(/[\r\n]+/g, "").trim();
  if (cleaned.startsWith('"') && cleaned.endsWith('"') || cleaned.startsWith("'") && cleaned.endsWith("'")) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  cleaned = cleaned.replace(/^(?:RIOT_API_KEY\s*=\s*|X-Riot-Token\s*:\s*)/i, "").trim();
  if (cleaned.startsWith('"') && cleaned.endsWith('"') || cleaned.startsWith("'") && cleaned.endsWith("'")) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}
function createRiotService(opts = {}) {
  const cache = new BoundedTtlCache(2500);
  const inFlight = /* @__PURE__ */ new Map();
  let globalCooldownUntilMs = 0;
  const getApiKey = () => normalizeRiotApiKey(opts.apiKey ?? process.env.RIOT_API_KEY ?? "");
  const fetchImpl = opts.fetchFn ?? ((url, init) => fetch(url, init));
  const nowFn = opts.nowFn ?? (() => Date.now());
  const sleepFn = opts.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const isConfigured = () => getApiKey().length > 0;
  async function riotFetchJson(url, cacheKey, ttlMs, options = {}) {
    const apiKey = getApiKey();
    if (!apiKey) {
      throw new RiotApiError(
        503,
        "RIOT_API_NOT_CONFIGURED",
        "La integraci\xF3n con Riot API no est\xE1 configurada en el servidor (falta RIOT_API_KEY)."
      );
    }
    const now = nowFn();
    if (!options.forceRefresh) {
      const cached = cache.get(cacheKey, now);
      if (cached !== void 0) return cached;
    }
    const existingPromise = inFlight.get(cacheKey);
    if (existingPromise) {
      return existingPromise;
    }
    const run = async () => {
      const currentNow = nowFn();
      if (globalCooldownUntilMs > currentNow) {
        const waitMs = globalCooldownUntilMs - currentNow;
        if (waitMs <= MAX_RETRY_WAIT_MS) {
          await sleepFn(waitMs);
        } else {
          throw new RiotApiError(
            429,
            "RIOT_RATE_LIMITED",
            "L\xEDmite de solicitudes de Riot API activo. Esper\xE1 unos segundos antes de reintentar.",
            Math.ceil(waitMs / 1e3)
          );
        }
      }
      const maxAttempts = 3;
      let lastError = null;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        let response;
        try {
          response = await fetchImpl(url, {
            method: "GET",
            headers: {
              "X-Riot-Token": apiKey,
              Accept: "application/json"
            },
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
          });
        } catch (err) {
          lastError = new RiotApiError(
            502,
            "RIOT_NETWORK_ERROR",
            sanitizeSecret(`Error de red al conectar con Riot API: ${err?.message || "sin conexi\xF3n"}`, apiKey)
          );
          if (attempt < maxAttempts - 1) {
            await sleepFn(300 * (attempt + 1));
            continue;
          }
          throw lastError;
        }
        const appLimits = parseRateLimitHeader(response.headers?.get?.("x-app-rate-limit") ?? null);
        const appCounts = parseRateLimitHeader(response.headers?.get?.("x-app-rate-limit-count") ?? null);
        for (const lim of appLimits) {
          const used = appCounts.find((c) => c.windowSec === lim.windowSec);
          if (used && used.count >= lim.count) {
            const softWait = Math.min(1e3, lim.windowSec * 100);
            globalCooldownUntilMs = Math.max(globalCooldownUntilMs, nowFn() + softWait);
          }
        }
        if (response.ok) {
          const data = await response.json();
          cache.set(cacheKey, data, ttlMs, nowFn());
          return data;
        }
        const status = response.status;
        if (status === 404 && options.allow404Null) {
          cache.set(cacheKey, null, ttlMs, nowFn());
          return null;
        }
        if (status === 429) {
          const retryRaw = response.headers?.get?.("retry-after");
          const retrySec = retryRaw && /^\d+$/.test(retryRaw.trim()) ? Number(retryRaw.trim()) : 2;
          const waitMs = Math.max(500, retrySec * 1e3);
          globalCooldownUntilMs = Math.max(globalCooldownUntilMs, nowFn() + waitMs);
          if (attempt < maxAttempts - 1 && waitMs <= MAX_RETRY_WAIT_MS) {
            await sleepFn(waitMs);
            continue;
          }
          throw new RiotApiError(
            429,
            "RIOT_RATE_LIMITED",
            `L\xEDmite de solicitudes de Riot API alcanzado (HTTP 429). Reintent\xE1 en ${retrySec}s.`,
            retrySec
          );
        }
        if (status >= 500 && status <= 599) {
          lastError = new RiotApiError(
            502,
            "RIOT_UPSTREAM_ERROR",
            `Riot API devolvi\xF3 un error temporal del servidor (HTTP ${status}).`
          );
          if (attempt < maxAttempts - 1) {
            await sleepFn(350 * (attempt + 1));
            continue;
          }
          throw lastError;
        }
        if (status === 401 || status === 403) {
          let upstreamMsg = "";
          try {
            const errBody = await response.json();
            if (typeof errBody?.status?.message === "string") {
              upstreamMsg = sanitizeSecret(errBody.status.message, apiKey).slice(0, 120);
            }
          } catch {
            upstreamMsg = "";
          }
          const hasRgapiFormat = /^RGAPI-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            apiKey
          );
          const formatHint = !hasRgapiFormat ? " El formato de RIOT_API_KEY no coincide con una clave RGAPI-<UUID>." : upstreamMsg ? ` (${upstreamMsg}).` : ".";
          throw new RiotApiError(
            status,
            "RIOT_AUTH_ERROR",
            `Riot API rechaz\xF3 la credencial del servidor (HTTP ${status})${formatHint} Verific\xE1 que RIOT_API_KEY sea v\xE1lida y est\xE9 vigente.`
          );
        }
        if (status === 404) {
          throw new RiotApiError(
            404,
            "RIOT_NOT_FOUND",
            "No se encontr\xF3 el jugador o recurso solicitado en esa regi\xF3n de Riot."
          );
        }
        if (status === 400) {
          throw new RiotApiError(
            400,
            "RIOT_BAD_REQUEST",
            "La solicitud a Riot API contiene par\xE1metros inv\xE1lidos (HTTP 400)."
          );
        }
        throw new RiotApiError(
          status || 502,
          "RIOT_HTTP_ERROR",
          `Riot API devolvi\xF3 un estado inesperado (HTTP ${status}).`
        );
      }
      throw lastError ?? new RiotApiError(502, "RIOT_UPSTREAM_ERROR", "Error al consultar Riot API.");
    };
    const promise = run().finally(() => {
      inFlight.delete(cacheKey);
    });
    inFlight.set(cacheKey, promise);
    return promise;
  }
  async function getChampionKeyMap() {
    const cacheKey = "ddragon:championKeyMap";
    const cached = cache.get(cacheKey, nowFn());
    if (cached) return cached;
    try {
      const versionsRes = await fetchImpl("https://ddragon.leagueoflegends.com/api/versions.json", { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (versionsRes.ok) {
        const versions = await versionsRes.json();
        const latest = Array.isArray(versions) && versions[0] ? versions[0] : null;
        if (latest) {
          const champRes = await fetchImpl(
            `https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(latest)}/data/en_US/champion.json`,
            { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }
          );
          if (champRes.ok) {
            const champJson = await champRes.json();
            const map = buildChampionKeyMapFromDdragonData(champJson);
            cache.set(cacheKey, map, TTL_DDRAGON_MAP_MS, nowFn());
            return map;
          }
        }
      }
    } catch {
    }
    const fallback = buildChampionKeyMapFromDdragonData(null);
    cache.set(cacheKey, fallback, 5 * 60 * 1e3, nowFn());
    return fallback;
  }
  async function getAccountByRiotId(rawGameName, rawTagLine, rawRegion, forceRefresh = false) {
    const { gameName, tagLine } = normalizeRiotIdInput(rawGameName, rawTagLine);
    const routing = requireRouting(rawRegion);
    const url = `${routing.accountHost}/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(
      gameName
    )}/${encodeURIComponent(tagLine)}`;
    const key = `account:riot-id:${routing.accountRouting}:${gameName.toLowerCase()}#${tagLine.toLowerCase()}`;
    return riotFetchJson(url, key, TTL_ACCOUNT_MS, { forceRefresh });
  }
  async function getAccountByPuuid(rawPuuid, rawRegion, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.accountHost}/riot/account/v1/accounts/by-puuid/${encodeURIComponent(puuid)}`;
    const key = `account:puuid:${routing.accountRouting}:${puuid}`;
    return riotFetchJson(url, key, TTL_ACCOUNT_MS, { forceRefresh });
  }
  async function getSummonerByPuuid(rawPuuid, rawRegion, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(puuid)}`;
    const key = `summoner:puuid:${routing.platform}:${puuid}`;
    return riotFetchJson(url, key, TTL_SUMMONER_MS, { forceRefresh });
  }
  async function getChampionMasteriesByPuuid(rawPuuid, rawRegion, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(
      puuid
    )}`;
    const key = `mastery:all:${routing.platform}:${puuid}`;
    return riotFetchJson(url, key, TTL_MASTERY_MS, { forceRefresh });
  }
  async function getChampionMasteryByChampion(rawPuuid, rawRegion, rawChampionId, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const championId = validateNumericChampionId(rawChampionId);
    const url = `${routing.platformHost}/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(
      puuid
    )}/by-champion/${championId}`;
    const key = `mastery:one:${routing.platform}:${puuid}:${championId}`;
    return riotFetchJson(url, key, TTL_MASTERY_MS, {
      forceRefresh,
      allow404Null: true
    });
  }
  async function getActiveGameByPuuid(rawPuuid, rawRegion, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/spectator/v5/active-games/by-summoner/${encodeURIComponent(puuid)}`;
    const key = `live:${routing.platform}:${puuid}`;
    return riotFetchJson(url, key, TTL_LIVE_MS, { forceRefresh, allow404Null: true });
  }
  async function getLeagueEntriesByPuuid(rawPuuid, rawRegion, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`;
    const key = `league:puuid:${routing.platform}:${puuid}`;
    return riotFetchJson(url, key, TTL_LEAGUE_MS, { forceRefresh });
  }
  async function getMatchIdsByPuuid(rawPuuid, rawRegion, options = {}) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const count = Math.max(1, Math.min(ID_PAGE_SIZE, Math.floor(options.count ?? 15)));
    const start = Math.max(0, Math.floor(options.start ?? 0));
    const params = new URLSearchParams({
      start: String(start),
      count: String(count)
    });
    if (typeof options.queue === "number" && Number.isInteger(options.queue) && options.queue > 0) {
      params.set("queue", String(options.queue));
    }
    if (typeof options.type === "string" && ["ranked", "normal", "tourney", "tutorial"].includes(options.type)) {
      params.set("type", options.type);
    }
    const url = `${routing.matchHost}/lol/match/v5/matches/by-puuid/${encodeURIComponent(
      puuid
    )}/ids?${params.toString()}`;
    const key = `matchIds:${routing.matchRouting}:${puuid}:${params.toString()}`;
    return riotFetchJson(url, key, TTL_MATCH_IDS_MS, {
      forceRefresh: options.forceRefresh
    });
  }
  async function getMatchById(rawMatchId, rawRegion) {
    const matchId = validateMatchIdInput(rawMatchId);
    const routing = requireRouting(rawRegion);
    const url = `${routing.matchHost}/lol/match/v5/matches/${encodeURIComponent(matchId)}`;
    const key = `match:${routing.matchRouting}:${matchId}`;
    return riotFetchJson(url, key, TTL_MATCH_DETAIL_MS, {
      allow404Null: true
    });
  }
  async function getMatchDraft(rawMatchId, rawRegion) {
    const matchId = validateMatchIdInput(rawMatchId);
    return parseMatchDraft(await getMatchById(matchId, rawRegion), matchId);
  }
  async function getMatchTimeline(rawMatchId, rawRegion) {
    const matchId = validateMatchIdInput(rawMatchId);
    const routing = requireRouting(rawRegion);
    const url = `${routing.matchHost}/lol/match/v5/matches/${encodeURIComponent(matchId)}/timeline`;
    const key = `matchTimeline:${routing.matchRouting}:${matchId}`;
    return riotFetchJson(url, key, TTL_MATCH_DETAIL_MS, {
      allow404Null: true
    });
  }
  async function getMatchAnalysis(rawMatchId, rawRegion, rawPuuid) {
    const matchId = validateMatchIdInput(rawMatchId);
    const routing = requireRouting(rawRegion);
    const puuid = validatePuuidInput(rawPuuid);
    const [matchDto, timelineDto, keyMap] = await Promise.all([
      getMatchById(matchId, routing.region),
      getMatchTimeline(matchId, routing.region).catch(() => null),
      getChampionKeyMap()
    ]);
    if (!matchDto) return null;
    return normalizeRiotMatchToPostGame(matchDto, timelineDto, puuid, keyMap);
  }
  function extractRankedSummary(entries) {
    const toEntry = (raw) => {
      if (!raw || !raw.tier) return null;
      return {
        queueType: raw.queueType || "UNKNOWN",
        tier: raw.tier,
        rank: raw.rank || "",
        leaguePoints: typeof raw.leaguePoints === "number" ? raw.leaguePoints : 0,
        wins: typeof raw.wins === "number" ? raw.wins : 0,
        losses: typeof raw.losses === "number" ? raw.losses : 0,
        hotStreak: Boolean(raw.hotStreak)
      };
    };
    const solo = entries.find((e) => e.queueType === "RANKED_SOLO_5x5");
    const flex = entries.find((e) => e.queueType === "RANKED_FLEX_SR");
    return {
      rankedSolo: toEntry(solo),
      rankedFlex: toEntry(flex)
    };
  }
  async function resolveAccount(input) {
    const routing = requireRouting(input.region);
    const force = Boolean(input.forceRefresh);
    const account = input.puuid ? await getAccountByPuuid(input.puuid, routing.region, force) : await getAccountByRiotId(input.gameName, input.tagLine, routing.region, force);
    const puuid = validatePuuidInput(account.puuid);
    let summoner;
    try {
      summoner = await getSummonerByPuuid(puuid, routing.region, force);
    } catch (err) {
      if (err instanceof RiotApiError && err.status === 404) {
        throw new RiotApiError(
          404,
          "RIOT_SUMMONER_NOT_IN_REGION",
          `La cuenta ${account.gameName || ""}#${account.tagLine || ""} existe en Riot, pero no tiene perfil de League of Legends en ${routing.region}. Verific\xE1 la regi\xF3n elegida.`
        );
      }
      throw err;
    }
    const leagueEntries = await getLeagueEntriesByPuuid(puuid, routing.region, force).catch(() => []);
    const { rankedSolo, rankedFlex } = extractRankedSummary(leagueEntries);
    return {
      puuid,
      gameName: account.gameName || String(input.gameName || "").trim(),
      tagLine: account.tagLine || String(input.tagLine || "").trim(),
      region: routing.region,
      accountRouting: routing.accountRouting,
      matchRouting: routing.matchRouting,
      summonerLevel: typeof summoner.summonerLevel === "number" ? summoner.summonerLevel : null,
      profileIconId: typeof summoner.profileIconId === "number" ? summoner.profileIconId : null,
      rankedSolo,
      rankedFlex,
      resolvedAt: new Date(nowFn()).toISOString(),
      ownershipVerified: false
    };
  }
  function sanitizeKnownIds(raw) {
    const out = /* @__PURE__ */ new Set();
    if (!Array.isArray(raw)) return out;
    for (const id of raw.slice(0, MAX_KNOWN_IDS)) {
      if (typeof id === "string" && MATCH_ID_REGEX.test(id.trim())) out.add(id.trim());
    }
    return out;
  }
  async function syncPlayer(input) {
    const resolved = await resolveAccount(input);
    const routing = requireRouting(resolved.region);
    const force = Boolean(input.forceRefresh);
    const budget = Math.max(
      1,
      Math.min(MAX_NEW_MATCH_BUDGET, Math.floor(input.maxNewMatches ?? input.matchCount ?? DEFAULT_NEW_MATCH_BUDGET))
    );
    const syncedAt = new Date(nowFn()).toISOString();
    const known = typeof input.expectedPuuid === "string" && input.expectedPuuid === resolved.puuid ? sanitizeKnownIds(input.knownMatchIds) : /* @__PURE__ */ new Set();
    const [masteries, keyMap] = await Promise.all([
      getChampionMasteriesByPuuid(resolved.puuid, routing.region, force),
      getChampionKeyMap()
    ]);
    const masteryEntries = [];
    const numericByChamp = /* @__PURE__ */ new Map();
    for (const m of [...masteries].sort((a, b) => b.championPoints - a.championPoints)) {
      const champId = resolveDraftmasterChampionId({ numericKey: m.championId, dynamicKeyMap: keyMap });
      if (!champId) continue;
      numericByChamp.set(champId, m.championId);
      masteryEntries.push({
        championId: champId,
        masteryLevel: m.championLevel,
        masteryPoints: m.championPoints,
        lastPlayTime: m.lastPlayTime ? new Date(m.lastPlayTime).toISOString() : null
      });
    }
    const masteryHighlights = masteryEntries.slice(0, 12).map((m) => ({ ...m, numericChampionId: numericByChamp.get(m.championId) ?? 0 }));
    const startedAt = Date.now();
    const pending = [];
    let moreHistoryPossible = false;
    const discovered = await Promise.all(
      ID_QUERIES.map(async (q) => {
        const items = [];
        let more2 = false;
        for (let page = 0; page < ID_MAX_PAGES; page++) {
          if (Date.now() - startedAt > SYNC_DISCOVERY_BUDGET_MS) {
            more2 = true;
            break;
          }
          let ids = [];
          try {
            ids = await getMatchIdsByPuuid(resolved.puuid, routing.region, {
              count: ID_PAGE_SIZE,
              start: page * ID_PAGE_SIZE,
              ...q.params,
              forceRefresh: force
            });
          } catch (err) {
            if (err instanceof RiotApiError && (err.status === 401 || err.status === 403 || err.status === 429)) throw err;
            break;
          }
          const unknown = ids.filter((id) => !known.has(id));
          unknown.forEach((id) => items.push({ id, group: q.group }));
          const fullPage = ids.length >= ID_PAGE_SIZE;
          if (unknown.length > 0) {
            if (fullPage) more2 = true;
            break;
          }
          if (!fullPage) break;
          if (page === ID_MAX_PAGES - 1 && fullPage) more2 = true;
        }
        return { items, more: more2 };
      })
    );
    for (const d of discovered) {
      pending.push(...d.items);
      if (d.more) moreHistoryPossible = true;
    }
    const byGroup = /* @__PURE__ */ new Map();
    for (const p of pending) byGroup.set(p.group, [...byGroup.get(p.group) || [], p.id]);
    const order = [];
    let more = true;
    for (let i = 0; more; i++) {
      more = false;
      for (const q of ID_QUERIES) {
        const list = byGroup.get(q.group) || [];
        if (i < list.length) {
          order.push({ id: list[i] });
          more = true;
        }
      }
    }
    const seen = /* @__PURE__ */ new Set();
    const toFetch = order.filter((o) => seen.has(o.id) ? false : (seen.add(o.id), true));
    const batchIds = toFetch.slice(0, budget).map((o) => o.id);
    const matches = [];
    let matchesFailed = 0;
    let rateLimitError = null;
    let timeBudgetHit = false;
    for (let i = 0; i < batchIds.length; i += 4) {
      if (Date.now() - startedAt > SYNC_TOTAL_BUDGET_MS) {
        timeBudgetHit = true;
        break;
      }
      const settled = await Promise.all(
        batchIds.slice(i, i + 4).map(
          (mid) => getMatchById(mid, routing.region).then((dto) => dto ? { id: mid, dto } : null).catch((err) => {
            matchesFailed++;
            if (err instanceof RiotApiError && err.status === 429 && !rateLimitError) rateLimitError = err;
            return null;
          })
        )
      );
      for (const m of settled) if (m) matches.push(m);
      if (rateLimitError) break;
    }
    if (rateLimitError && matches.length === 0) throw rateLimitError;
    const backlogRemaining = Math.max(0, toFetch.length - matches.length);
    if (timeBudgetHit && backlogRemaining > 0) moreHistoryPossible = true;
    const newMatches = [];
    const ignoredMatchIds = [];
    let remakesSkipped = 0;
    let nonSrSkipped = 0;
    for (const { id: requestedId, dto: match } of matches) {
      const info = match.info;
      const matchId = requestedId;
      if (!info || !Array.isArray(info.participants)) {
        ignoredMatchIds.push(requestedId);
        continue;
      }
      const group = typeof info.queueId === "number" ? QUEUE_GROUP[info.queueId] : void 0;
      if (!group) {
        nonSrSkipped++;
        ignoredMatchIds.push(matchId);
        continue;
      }
      const duration = typeof info.gameDuration === "number" ? info.gameDuration : 0;
      const me = info.participants.find((p) => p.puuid === resolved.puuid);
      if (!me) {
        ignoredMatchIds.push(matchId);
        continue;
      }
      if (duration < 300 || me.gameEndedInEarlySurrender) {
        remakesSkipped++;
        ignoredMatchIds.push(matchId);
        continue;
      }
      const champId = resolveDraftmasterChampionId({
        numericKey: me.championId,
        riotChampionName: me.championName,
        dynamicKeyMap: keyMap
      });
      if (!champId) {
        ignoredMatchIds.push(matchId);
        continue;
      }
      const endMs = typeof info.gameEndTimestamp === "number" ? info.gameEndTimestamp : typeof info.gameCreation === "number" ? info.gameCreation + duration * 1e3 : 0;
      newMatches.push({
        matchId,
        endMs,
        queueGroup: group,
        championId: champId,
        role: RIOT_POSITION_TO_ROLE[(me.teamPosition || "").trim().toUpperCase()] ?? null,
        win: Boolean(me.win),
        kills: typeof me.kills === "number" ? me.kills : 0,
        deaths: typeof me.deaths === "number" ? me.deaths : 0,
        assists: typeof me.assists === "number" ? me.assists : 0,
        durationSec: duration
      });
    }
    return {
      account: resolved,
      analyzedMatchesCount: newMatches.length,
      remakesSkipped,
      nonSrSkipped,
      matchesFailed,
      // Solo campeones distintos que existen en el juego (la API puede devolver ids sin campeón jugable o repetidos).
      // Solo campeones con maestría nivel 4+ (los puntos residuales de niveles 1-3 no cuentan).
      totalMasteryCount: masteryEntries.filter((m) => m.masteryLevel >= MASTERY_MIN_LEVEL).length,
      masteryProfile: computeMasteryProfile(masteryEntries),
      newMatches,
      ignoredMatchIds,
      backlogRemaining,
      moreHistoryPossible,
      masteries: masteryEntries.slice(0, 80),
      masteryHighlights,
      syncedAt
    };
  }
  return {
    isConfigured,
    clearCache: () => cache.clear(),
    getChampionKeyMap,
    getAccountByRiotId,
    getAccountByPuuid,
    getSummonerByPuuid,
    getChampionMasteriesByPuuid,
    getChampionMasteryByChampion,
    getLeagueEntriesByPuuid,
    getActiveGameByPuuid,
    getMatchIdsByPuuid,
    getMatchById,
    getMatchDraft,
    getMatchTimeline,
    getMatchAnalysis,
    resolveAccount,
    syncPlayer
  };
}

// server/riotHttp.ts
var MAX_RIOT_BODY_BYTES = 500 * 1024;
var sharedRiotService = null;
function getSharedRiotService() {
  if (!sharedRiotService) {
    sharedRiotService = createRiotService();
  }
  return sharedRiotService;
}
function setSecurityHeaders(res, options = {}) {
  applySecurityHeaders(res, {
    isApi: true,
    preserveCacheControl: options.preserveCacheControl
  });
}
function sendJson(res, status, payload, options = {}) {
  setSecurityHeaders(res, options);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}
function sendRiotError(res, err) {
  if (err instanceof RiotApiError) {
    sendJson(res, err.status, {
      code: err.code,
      error: err.message,
      ...err.retryAfterSec ? { retryAfterSec: err.retryAfterSec } : {}
    });
    return;
  }
  console.error("Unexpected Riot API route error");
  sendJson(res, 500, {
    code: "RIOT_INTERNAL_ERROR",
    error: "Error interno al procesar la consulta a Riot API."
  });
}
function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim().slice(0, 80);
  }
  if (Array.isArray(xff) && xff[0]) {
    return xff[0].split(",")[0].trim().slice(0, 80);
  }
  const xRealIp = req.headers["x-real-ip"];
  if (typeof xRealIp === "string" && xRealIp.trim()) {
    return xRealIp.trim().slice(0, 80);
  }
  return (req.socket?.remoteAddress || "unknown").slice(0, 80);
}
function createSlidingWindowRateLimiter(opts) {
  const hitsByIp = /* @__PURE__ */ new Map();
  const nowFn = opts.nowFn ?? (() => Date.now());
  return {
    check(ip) {
      const now = nowFn();
      const windowStart = now - opts.windowMs;
      if (hitsByIp.size > 1e3) {
        for (const [k, stamps] of hitsByIp.entries()) {
          if (stamps.length === 0 || stamps[stamps.length - 1] <= windowStart) {
            hitsByIp.delete(k);
          }
        }
      }
      const prev = (hitsByIp.get(ip) || []).filter((ts) => ts > windowStart);
      if (prev.length >= opts.max) {
        const oldest2 = prev[0] ?? now;
        const resetSec2 = Math.max(1, Math.ceil((oldest2 + opts.windowMs - now) / 1e3));
        hitsByIp.set(ip, prev);
        return { allowed: false, remaining: 0, resetSec: resetSec2, limit: opts.max };
      }
      prev.push(now);
      hitsByIp.set(ip, prev);
      const oldest = prev[0] ?? now;
      const resetSec = Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1e3));
      return {
        allowed: true,
        remaining: Math.max(0, opts.max - prev.length),
        resetSec,
        limit: opts.max
      };
    },
    reset() {
      hitsByIp.clear();
    }
  };
}
async function readJsonBody(req, maxBytes = MAX_RIOT_BODY_BYTES) {
  if (req.body !== void 0) {
    if (req.body === null) return {};
    if (typeof req.body === "string") {
      if (Buffer.byteLength(req.body, "utf8") > maxBytes) {
        throw new RiotApiError(413, "PAYLOAD_TOO_LARGE", "El cuerpo de la solicitud excede el l\xEDmite permitido.");
      }
      if (!req.body.trim()) return {};
      try {
        const parsed = JSON.parse(req.body);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new RiotApiError(400, "RIOT_INVALID_JSON", "El cuerpo JSON debe ser un objeto v\xE1lido.");
        }
        return parsed;
      } catch (err) {
        if (err instanceof RiotApiError) throw err;
        throw new RiotApiError(400, "RIOT_INVALID_JSON", "JSON inv\xE1lido en el cuerpo de la solicitud.");
      }
    }
    if (typeof req.body === "object" && !Array.isArray(req.body)) {
      const serializedBytes = Buffer.byteLength(JSON.stringify(req.body), "utf8");
      if (serializedBytes > maxBytes) {
        throw new RiotApiError(413, "PAYLOAD_TOO_LARGE", "El cuerpo de la solicitud excede el l\xEDmite permitido.");
      }
      return req.body;
    }
    throw new RiotApiError(400, "RIOT_INVALID_JSON", "El cuerpo JSON debe ser un objeto v\xE1lido.");
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    req.on("data", (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        req.pause?.();
        fail(new RiotApiError(413, "PAYLOAD_TOO_LARGE", "El cuerpo de la solicitud excede el l\xEDmite permitido."));
        return;
      }
      chunks.push(buf);
    });
    req.on("end", () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(new RiotApiError(400, "RIOT_INVALID_JSON", "El cuerpo JSON debe ser un objeto v\xE1lido."));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new RiotApiError(400, "RIOT_INVALID_JSON", "JSON inv\xE1lido en el cuerpo de la solicitud."));
      }
    });
    req.on("error", () => {
      fail(new RiotApiError(400, "RIOT_INVALID_BODY", "No se pudo leer el cuerpo de la solicitud."));
    });
  });
}
function decodeSegment(raw) {
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new RiotApiError(400, "RIOT_INVALID_INPUT", "Par\xE1metro de ruta mal codificado.");
  }
}
function resolveRiotSubpath(req) {
  const url = new URL(req.url || "/", "http://localhost");
  const queryPathRaw = req.query?.__riotPath;
  let subPath = "";
  if (typeof queryPathRaw === "string" && queryPathRaw.trim()) {
    subPath = queryPathRaw.trim();
  } else if (Array.isArray(queryPathRaw) && queryPathRaw.length > 0) {
    subPath = queryPathRaw.join("/");
  } else {
    subPath = url.pathname.replace(/^\/api\/riot\/?/, "");
  }
  const segments = subPath.split("/").filter(Boolean).map(decodeSegment);
  return { segments, searchParams: url.searchParams };
}
function readQueryString(req, searchParams, key) {
  const qVal = req.query?.[key];
  if (typeof qVal === "string") return qVal;
  if (Array.isArray(qVal) && typeof qVal[0] === "string") return qVal[0];
  return searchParams.get(key) ?? void 0;
}
async function dispatchRiotApiRequest(req, res, riotService = getSharedRiotService()) {
  if (handleApiCors(req, res)) return;
  const method = (req.method || "GET").toUpperCase();
  try {
    const { segments, searchParams } = resolveRiotSubpath(req);
    if (segments.length === 1 && segments[0] === "resolve-account") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 POST." });
        return;
      }
      const body = await readJsonBody(req);
      const result = await riotService.resolveAccount({
        gameName: body.gameName,
        tagLine: body.tagLine,
        puuid: body.puuid,
        region: body.region,
        forceRefresh: Boolean(body.forceRefresh)
      });
      sendJson(res, 200, result);
      return;
    }
    if (segments.length === 1 && segments[0] === "sync-player") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 POST." });
        return;
      }
      const body = await readJsonBody(req);
      const parsedCount = typeof body.matchCount === "number" && Number.isFinite(body.matchCount) ? body.matchCount : void 0;
      const result = await riotService.syncPlayer({
        gameName: body.gameName,
        tagLine: body.tagLine,
        puuid: body.puuid,
        region: body.region,
        matchCount: parsedCount,
        maxNewMatches: typeof body.maxNewMatches === "number" && Number.isFinite(body.maxNewMatches) ? body.maxNewMatches : void 0,
        knownMatchIds: body.knownMatchIds,
        expectedPuuid: body.expectedPuuid,
        forceRefresh: Boolean(body.forceRefresh)
      });
      sendJson(res, 200, result);
      return;
    }
    if (segments.length === 4 && segments[0] === "account" && segments[1] === "by-puuid") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 GET." });
        return;
      }
      const [, , region, puuid] = segments;
      const result = await riotService.resolveAccount({ region, puuid });
      sendJson(res, 200, result);
      return;
    }
    if (segments.length === 3 && segments[0] === "mastery") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 GET." });
        return;
      }
      const [, region, puuid] = segments;
      const masteries = await riotService.getChampionMasteriesByPuuid(puuid, region);
      sendJson(res, 200, { masteries });
      return;
    }
    if (segments.length === 4 && segments[0] === "mastery") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 GET." });
        return;
      }
      const [, region, puuid, championId] = segments;
      const mastery = await riotService.getChampionMasteryByChampion(puuid, region, championId);
      if (!mastery) {
        sendJson(res, 404, { code: "RIOT_NOT_FOUND", error: "Sin maestr\xEDa para ese campe\xF3n." });
        return;
      }
      sendJson(res, 200, mastery);
      return;
    }
    if (segments.length === 3 && segments[0] === "live") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 GET." });
        return;
      }
      const [, region, puuid] = segments;
      const game = await riotService.getActiveGameByPuuid(puuid, region);
      sendJson(res, 200, { game });
      return;
    }
    if (segments.length === 3 && segments[0] === "ranked") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 GET." });
        return;
      }
      const [, region, puuid] = segments;
      const entries = await riotService.getLeagueEntriesByPuuid(puuid, region);
      sendJson(res, 200, { entries });
      return;
    }
    if (segments.length === 3 && segments[0] === "match-draft") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 GET." });
        return;
      }
      const [, region, matchId] = segments;
      const draft = await riotService.getMatchDraft(matchId, region);
      if (!draft) {
        sendJson(res, 404, { code: "RIOT_MATCH_NOT_FOUND", error: "No se encontr\xF3 esa partida o no tiene un draft utilizable." });
        return;
      }
      sendJson(res, 200, { draft });
      return;
    }
    if (segments.length === 3 && segments[0] === "match-analysis") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 GET." });
        return;
      }
      const [, region, matchId] = segments;
      const puuid = readQueryString(req, searchParams, "puuid");
      const match = await riotService.getMatchAnalysis(matchId, region, puuid);
      if (!match) {
        sendJson(res, 404, { code: "RIOT_MATCH_NOT_FOUND", error: "No se encontr\xF3 la partida o el jugador en esa partida." });
        return;
      }
      sendJson(res, 200, { match });
      return;
    }
    if (segments.length === 3 && segments[0] === "matches") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 GET." });
        return;
      }
      const [, region, puuid] = segments;
      const countStr = readQueryString(req, searchParams, "count");
      const queueStr = readQueryString(req, searchParams, "queue");
      let parsedCount;
      if (countStr !== void 0 && countStr.trim() !== "") {
        const n = Number(countStr);
        if (!Number.isInteger(n) || n < 1 || n > 100) {
          sendJson(res, 400, { code: "RIOT_INVALID_INPUT", error: "El par\xE1metro count debe ser un entero entre 1 y 100." });
          return;
        }
        parsedCount = n;
      }
      let parsedQueue;
      if (queueStr !== void 0 && queueStr.trim() !== "") {
        const q = Number(queueStr);
        if (!Number.isInteger(q) || q <= 0 || q > 99999) {
          sendJson(res, 400, { code: "RIOT_INVALID_INPUT", error: "El par\xE1metro queue debe ser un entero positivo." });
          return;
        }
        parsedQueue = q;
      }
      const matchIds = await riotService.getMatchIdsByPuuid(puuid, region, {
        count: parsedCount,
        queue: parsedQueue
      });
      sendJson(res, 200, { matchIds });
      return;
    }
    sendJson(res, 404, {
      code: "RIOT_ROUTE_NOT_FOUND",
      error: "Ruta de Riot API no encontrada."
    });
  } catch (err) {
    sendRiotError(res, err);
  }
}

// server/functions/riot.ts
var riotRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 60 * 1e3,
  max: 30
});
async function handler(req, res) {
  const ip = getClientIp(req);
  const verdict = riotRateLimiter.check(ip);
  res.setHeader("RateLimit-Limit", String(verdict.limit));
  res.setHeader("RateLimit-Remaining", String(verdict.remaining));
  res.setHeader("RateLimit-Reset", String(verdict.resetSec));
  if (!verdict.allowed) {
    res.setHeader("Retry-After", String(verdict.resetSec));
    sendJson(res, 429, {
      code: "CLIENT_RATE_LIMITED",
      error: "Demasiadas solicitudes a Riot API desde este cliente. Esper\xE1 un momento.",
      retryAfterSec: verdict.resetSec
    });
    return;
  }
  await dispatchRiotApiRequest(req, res, getSharedRiotService());
}
export {
  handler as default
};
