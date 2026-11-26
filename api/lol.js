// GENERADO por scripts/build_api.mjs desde server/functions/lol.ts. No editar.

// server/db/client.ts
import { Pool } from "pg";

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
    "image": "https://ddragon.leagueoflegends.com/cdn/16.19.1/img/champion/Locke.png",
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
var TTL_ACCOUNT_MS = 10 * 60 * 1e3;
var TTL_SUMMONER_MS = 10 * 60 * 1e3;
var TTL_LEAGUE_MS = 5 * 60 * 1e3;
var TTL_MASTERY_MS = 10 * 60 * 1e3;
var TTL_MATCH_IDS_MS = 3 * 60 * 1e3;
var TTL_MATCH_DETAIL_MS = 24 * 60 * 60 * 1e3;
var TTL_DDRAGON_MAP_MS = 6 * 60 * 60 * 1e3;

// server/opggService.ts
var REGION_SLUG = {
  LA2: "las",
  LA1: "lan",
  NA1: "na",
  BR1: "br",
  EUW1: "euw",
  EUN1: "eune",
  KR: "kr",
  JP1: "jp",
  TR1: "tr",
  RU: "ru",
  OC1: "oce",
  ME1: "me",
  SG2: "sg",
  TW2: "tw",
  VN2: "vn",
  PH2: "ph",
  TH2: "th"
};
var KNOWN_SLUGS = new Set(Object.values(REGION_SLUG));

// server/riotHttp.ts
var MAX_RIOT_BODY_BYTES = 500 * 1024;
function setSecurityHeaders(res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
}
function sendJson(res, status, payload) {
  setSecurityHeaders(res);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

// server/lolHttp.ts
var DDRAGON_ORIGIN = "https://ddragon.leagueoflegends.com";
var VERSION_REGEX = /^\d+(\.\d+)+$/;
var CHAMP_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
var UPSTREAM_TIMEOUT_MS = 8e3;
function resolveSegments(req) {
  const url = new URL(req.url || "/", "http://localhost");
  const q = req.query?.__lolPath;
  const raw = typeof q === "string" && q.trim() ? q.trim() : Array.isArray(q) && q.length ? q.join("/") : url.pathname.replace(/^\/api\/lol\/?/, "");
  return raw.split("/").filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return "\0";
    }
  });
}
function sendBinary(res, contentType, body) {
  res.statusCode = 200;
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(body);
}
function sendText(res, status, text) {
  res.statusCode = status;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(text);
}
async function dispatchLolRequest(req, res, fetchFn = (u, i) => fetch(u, i)) {
  const method = (req.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 GET." });
    return;
  }
  const seg = resolveSegments(req);
  const get = (url) => fetchFn(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  try {
    if (seg.length === 1 && seg[0] === "versions") {
      const r = await get(`${DDRAGON_ORIGIN}/api/versions.json`);
      if (!r.ok) return sendJson(res, r.status, { error: "Failed to fetch versions from upstream" });
      res.setHeader("Cache-Control", "public, max-age=300");
      return sendJson(res, 200, await r.json());
    }
    if (seg.length === 2 && seg[0] === "champions") {
      if (!VERSION_REGEX.test(seg[1])) return sendJson(res, 400, { error: "Invalid version format" });
      const r = await get(`${DDRAGON_ORIGIN}/cdn/${seg[1]}/data/en_US/champion.json`);
      if (!r.ok) return sendJson(res, r.status, { error: "Failed to fetch champions from upstream" });
      return sendJson(res, 200, await r.json());
    }
    if (seg.length === 4 && seg[0] === "img" && seg[1] === "champion") {
      if (!VERSION_REGEX.test(seg[2])) return sendText(res, 400, "Invalid version format");
      if (!CHAMP_ID_REGEX.test(seg[3])) return sendText(res, 400, "Invalid champion ID format");
      const r = await get(`${DDRAGON_ORIGIN}/cdn/${seg[2]}/img/champion/${seg[3]}.png`);
      if (!r.ok) return sendText(res, 404, "Image not found");
      return sendBinary(res, r.headers.get("content-type") || "image/png", Buffer.from(await r.arrayBuffer()));
    }
    if (seg.length === 3 && seg[0] === "img" && seg[1] === "splash") {
      if (!CHAMP_ID_REGEX.test(seg[2])) return sendText(res, 400, "Invalid champion ID format");
      const r = await get(`${DDRAGON_ORIGIN}/cdn/img/champion/splash/${seg[2]}_0.jpg`);
      if (!r.ok) return sendText(res, 404, "Splash not found");
      return sendBinary(res, r.headers.get("content-type") || "image/jpeg", Buffer.from(await r.arrayBuffer()));
    }
    return sendJson(res, 404, { code: "LOL_ROUTE_NOT_FOUND", error: "Ruta no encontrada." });
  } catch {
    return sendJson(res, 502, { code: "LOL_UPSTREAM_ERROR", error: "No se pudo contactar a Data Dragon." });
  }
}

// server/functions/lol.ts
async function handler(req, res) {
  await dispatchLolRequest(req, res);
}
export {
  handler as default
};
