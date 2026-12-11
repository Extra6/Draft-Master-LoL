// GENERADO por scripts/build_api.mjs desde server/functions/client-errors.ts. No editar.

// server/db/client.ts
import { Pool } from "pg";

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
    "script-src 'self' 'unsafe-inline'",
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
var SECRET_ENV_KEYS = [
  "RIOT_API_KEY",
  "GEMINI_API_KEY",
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
  "GOOGLE_CLIENT_SECRET",
  "RIOT_RSO_CLIENT_SECRET",
  "RESEND_API_KEY"
];
function redactSensitiveText(input) {
  let out = input;
  for (const key of SECRET_ENV_KEYS) {
    const val = (process.env[key] || "").trim();
    if (val && val.length >= 4) {
      out = out.split(val).join("[REDACTED]");
    }
  }
  return out.replace(/RGAPI-[A-Za-z0-9-]+/g, "[REDACTED_RIOT_KEY]").replace(/AIza[0-9A-Za-z_-]{15,}/g, "[REDACTED_API_KEY]").replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, "[REDACTED_DB_URL]").replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]").replace(/([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, "[REDACTED_EMAIL]");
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
var SUPPORTED_RIOT_REGIONS = Object.keys(REGION_ROUTING_TABLE);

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
var CANONICAL_BY_LOWER = new Map(
  OFFICIAL_173_CHAMPIONS.flatMap((c) => [
    [c.id.toLowerCase(), c.id],
    [c.name.toLowerCase(), c.id]
  ])
);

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
var TTL_ACCOUNT_MS = 10 * 60 * 1e3;
var TTL_SUMMONER_MS = 10 * 60 * 1e3;
var TTL_LEAGUE_MS = 5 * 60 * 1e3;
var TTL_MASTERY_MS = 10 * 60 * 1e3;
var TTL_LIVE_MS = 15 * 1e3;
var TTL_MATCH_IDS_MS = 3 * 60 * 1e3;
var TTL_MATCH_DETAIL_MS = 24 * 60 * 60 * 1e3;
var TTL_DDRAGON_MAP_MS = 6 * 60 * 60 * 1e3;

// server/riotHttp.ts
var MAX_RIOT_BODY_BYTES = 500 * 1024;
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

// server/observability.ts
var ClientErrorValidationError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
var testLogSink = null;
function sanitizeLogString(raw, maxLen) {
  if (typeof raw !== "string") return void 0;
  const cleaned = redactSensitiveText(raw.replace(/[\r\n\t]+/g, " ").trim()).slice(0, maxLen);
  return cleaned || void 0;
}
function buildStructuredLogRecord(input) {
  const record = {
    ts: (/* @__PURE__ */ new Date()).toISOString(),
    level: input.level,
    event: sanitizeLogString(input.event, 64) || "app_event"
  };
  const route = sanitizeLogString(input.route, 120);
  if (route) record.route = route;
  const method = sanitizeLogString(input.method, 16);
  if (method) record.method = method.toUpperCase();
  if (typeof input.status === "number" && Number.isFinite(input.status)) {
    record.status = Math.trunc(input.status);
  }
  if (typeof input.durationMs === "number" && Number.isFinite(input.durationMs)) {
    record.durationMs = Math.max(0, Math.round(input.durationMs));
  }
  const code = sanitizeLogString(input.code, 64);
  if (code) record.code = code;
  const message = sanitizeLogString(input.message, 320);
  if (message) record.message = message;
  if (input.meta) {
    const cleanMeta = {};
    for (const [k, v] of Object.entries(input.meta)) {
      if (v === void 0 || v === null) continue;
      const safeKey = k.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 40);
      if (!safeKey) continue;
      if (typeof v === "string") {
        const s = sanitizeLogString(v, 160);
        if (s !== void 0) cleanMeta[safeKey] = s;
      } else if (typeof v === "number" && Number.isFinite(v)) {
        cleanMeta[safeKey] = v;
      } else if (typeof v === "boolean") {
        cleanMeta[safeKey] = v;
      }
    }
    if (Object.keys(cleanMeta).length > 0) {
      record.meta = cleanMeta;
    }
  }
  return record;
}
function logStructured(input) {
  const record = buildStructuredLogRecord(input);
  if (testLogSink) {
    testLogSink(record);
  }
  if (process.env.DM_SILENT_LOGS === "1") {
    return record;
  }
  const line = JSON.stringify(record);
  if (record.level === "error") {
    console.error(line);
  } else if (record.level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
  return record;
}
var CLIENT_ERROR_WINDOW_MS = 6e4;
var CLIENT_ERROR_MAX_PER_MIN = 20;
var clientErrorBuckets = /* @__PURE__ */ new Map();
function allowClientErrorReport(ip) {
  const now = Date.now();
  const timestamps = (clientErrorBuckets.get(ip) || []).filter(
    (t) => now - t < CLIENT_ERROR_WINDOW_MS
  );
  if (timestamps.length >= CLIENT_ERROR_MAX_PER_MIN) {
    clientErrorBuckets.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  clientErrorBuckets.set(ip, timestamps);
  if (clientErrorBuckets.size > 1e3) {
    for (const [k, list] of clientErrorBuckets.entries()) {
      if (list.length === 0 || now - list[list.length - 1] >= CLIENT_ERROR_WINDOW_MS) {
        clientErrorBuckets.delete(k);
      }
    }
  }
  return true;
}
var ALLOWED_CLIENT_ERROR_TYPES = /* @__PURE__ */ new Set(["error", "unhandledrejection", "boundary"]);
function validateClientErrorPayload(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ClientErrorValidationError(400, "INVALID_CLIENT_ERROR_PAYLOAD", "Payload inv\xE1lido.");
  }
  const body = raw;
  const type = typeof body.type === "string" && ALLOWED_CLIENT_ERROR_TYPES.has(body.type) ? body.type : null;
  if (!type) {
    throw new ClientErrorValidationError(400, "INVALID_CLIENT_ERROR_TYPE", "Tipo de error inv\xE1lido.");
  }
  if (typeof body.message !== "string" || !body.message.trim()) {
    throw new ClientErrorValidationError(400, "INVALID_CLIENT_ERROR_MESSAGE", "Mensaje de error requerido.");
  }
  if (body.message.length > 600) {
    throw new ClientErrorValidationError(400, "CLIENT_ERROR_MESSAGE_TOO_LONG", "Mensaje demasiado largo.");
  }
  const message = sanitizeLogString(body.message, 300) || "Unknown client error";
  const source = typeof body.source === "string" ? sanitizeLogString(body.source, 160) : void 0;
  const route = typeof body.route === "string" ? sanitizeLogString(body.route, 120) : void 0;
  const parseCoord = (v) => {
    if (v === void 0 || v === null) return void 0;
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1e6) {
      throw new ClientErrorValidationError(400, "INVALID_CLIENT_ERROR_COORDS", "Coordenadas inv\xE1lidas.");
    }
    return Math.trunc(v);
  };
  return {
    type,
    message,
    ...source ? { source } : {},
    ...route ? { route } : {},
    ...parseCoord(body.line) !== void 0 ? { line: parseCoord(body.line) } : {},
    ...parseCoord(body.col) !== void 0 ? { col: parseCoord(body.col) } : {}
  };
}
async function dispatchClientErrorRequest(req, res) {
  applySecurityHeaders(res, { isApi: true });
  if (handleApiCors(req, res)) return;
  const method = (req.method || "GET").toUpperCase();
  if (method !== "POST") {
    res.setHeader("Allow", "POST");
    sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 POST." });
    return;
  }
  const ip = getClientIp(req);
  if (!allowClientErrorReport(ip)) {
    sendJson(res, 429, {
      code: "CLIENT_ERROR_RATE_LIMITED",
      error: "Demasiados reportes de error desde este cliente."
    });
    return;
  }
  try {
    const raw = await readJsonBody(req, 16 * 1024);
    const parsed = validateClientErrorPayload(raw);
    logStructured({
      level: "warn",
      event: "client_error",
      route: parsed.route,
      code: `CLIENT_${parsed.type.toUpperCase()}`,
      message: parsed.message,
      meta: {
        ...parsed.source ? { source: parsed.source } : {},
        ...parsed.line !== void 0 ? { line: parsed.line } : {},
        ...parsed.col !== void 0 ? { col: parsed.col } : {}
      }
    });
    sendJson(res, 202, { accepted: true });
  } catch (err) {
    if (err instanceof ClientErrorValidationError || err instanceof RiotApiError) {
      sendJson(res, err.status, { code: err.code, error: err.message });
      return;
    }
    sendJson(res, 400, { code: "INVALID_CLIENT_ERROR_PAYLOAD", error: "Payload inv\xE1lido." });
  }
}

// server/functions/client-errors.ts
async function handler(req, res) {
  await dispatchClientErrorRequest(req, res);
}
export {
  handler as default
};
