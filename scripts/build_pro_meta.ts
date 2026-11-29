/**
 * Agregador offline de datos competitivos (Oracle's Elixir, 2024-2026) -> src/data/proMeta.json
 *
 * Uso: npx tsx scripts/build_pro_meta.ts
 * Es determinista, local, sin red. El JSON resultante es compacto (solo agregados, ningún dato de jugadores).
 * La app NUNCA lee los CSV: solo el JSON. Ver src/utils/proMeta.ts para el uso con muestreo mínimo y contracción.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

const DIR = path.resolve('data/oracleselixir');
const OUT = path.resolve('src/data/proMeta.json');
// Recencia: peso exponencial continuo por antigüedad respecto de la partida más reciente (vida media en días).
// Con 120 días: una partida de hace 1 año pesa ~0.12 y una de 2024 (≥2 años) ~0.01, es decir casi nada.
const HALF_LIFE_DAYS = 120;
const dayNum = (d: string) => Math.floor(Date.parse(d + 'T00:00:00Z') / 86400000);
const ROLE_MAP: Record<string, string> = { top: 'TOP', jng: 'JUNGLE', mid: 'MID', bot: 'ADC', sup: 'SUPPORT' };
const ALIASES: Record<string, string> = { wukong: 'monkeyking', 'nunu&willump': 'nunu', renataglasc: 'renata' };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9&]/g, '');
const idByNorm = new Map<string, string>();
for (const c of OFFICIAL_173_CHAMPIONS) {
  idByNorm.set(norm(c.id), c.id);
  idByNorm.set(norm(c.name), c.id);
}
const unknownNames = new Map<string, number>();
function toId(name: string): string | null {
  if (!name) return null;
  const k = norm(name);
  const hit = idByNorm.get(ALIASES[k] || k) || idByNorm.get(k.replace(/&/g, ''));
  if (!hit) unknownNames.set(name, (unknownNames.get(name) || 0) + 1);
  return hit || null;
}

function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

interface Row { [k: string]: string }
interface Phase { gd10: number | null; xpd10: number | null; csd10: number | null; gd15: number | null }
interface Game { date: string; year: string; league: string; patch: string; len: number; sides: Record<string, { result: number; players: Record<string, string>; phase: Record<string, Phase>; picks: string[]; bans: string[]; firstPick: number }> }

async function readAll(): Promise<Map<string, Game>> {
  const games = new Map<string, Game>();
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.csv')).sort();
  for (const f of files) {
    const rl = readline.createInterface({ input: fs.createReadStream(path.join(DIR, f)), crlfDelay: Infinity });
    let header: string[] | null = null;
    const idx: Record<string, number> = {};
    for await (const line of rl) {
      if (!header) {
        header = splitCsv(line);
        header.forEach((h, i) => { idx[h] = i; });
        continue;
      }
      if (!line) continue;
      const c = splitCsv(line);
      const get = (k: string) => c[idx[k]] ?? '';
      const gid = get('gameid');
      const side = get('side');
      if (!gid || (side !== 'Blue' && side !== 'Red')) continue;
      let g = games.get(gid);
      if (!g) {
        g = { date: (get('date') || '').slice(0, 10), year: (get('date') || '').slice(0, 4) || get('year'), league: get('league'), patch: get('patch'), len: Number(get('gamelength')) || 0, sides: {} };
        games.set(gid, g);
      }
      const s = (g.sides[side] ||= { result: Number(get('result')) || 0, players: {}, phase: {}, picks: [], bans: [], firstPick: 0 });
      const pos = get('position');
      if (pos === 'team') {
        s.picks = [1, 2, 3, 4, 5].map(i => get(`pick${i}`));
        s.bans = [1, 2, 3, 4, 5].map(i => get(`ban${i}`));
        s.firstPick = Number(get('firstPick')) || 0;
        s.result = Number(get('result')) || s.result;
      } else if (ROLE_MAP[pos]) {
        s.players[ROLE_MAP[pos]] = get('champion');
        const num = (k: string) => { const v = get(k); return v === '' || !Number.isFinite(Number(v)) ? null : Number(v); };
        s.phase[ROLE_MAP[pos]] = { gd10: num('golddiffat10'), xpd10: num('xpdiffat10'), csd10: num('csdiffat10'), gd15: num('golddiffat15') };
        if (!g.len) g.len = Number(get('gamelength')) || 0;
        s.result = Number(get('result')) || s.result;
      }
    }
  }
  return games;
}

type Cnt = { n: number; w: number; raw: number }; // n = partidas efectivas (ponderadas), w = victorias ponderadas, raw = partidas reales
const bump = (m: Map<string, Cnt>, k: string, win: number, wt: number) => {
  const e = m.get(k) || { n: 0, w: 0, raw: 0 };
  e.n += wt; e.w += win * wt; e.raw++;
  m.set(k, e);
};

async function main() {
  const games = await readAll();
  const champ = new Map<string, { n: number; w: number; ww: number; nw: number; bans: number; nwBans: number; roles: Record<string, number>; slotSum: number; slotN: number; firstRot: number; firstRotN: number; ban13: number; ban45: number; blue: number; blueN: number }>();
  const pair = { botDuo: new Map<string, Cnt>(), jngMid: new Map<string, Cnt>(), topJng: new Map<string, Cnt>(), jngSup: new Map<string, Cnt>() };
  const lane = new Map<string, Cnt>();
  // Fase de línea empírica por campeón+rol: diferenciales vs el rival directo (ya relativos, media 0) y rendimiento por duración.
  const phaseAcc = new Map<string, { n: number; gd10: number; csd10: number; xpd10: number; gd15: number; nS: number; wS: number; nL: number; wL: number; nM: number }>();
  const supGivenAdc = new Map<string, Map<string, number>>();
  let total = 0;
  let totalW = 0;
  let blueWins = 0;
  const leagues = new Map<string, number>();
  const patches = new Set<string>();
  let minDate = '9999';
  let maxDate = '0000';

  const getC = (id: string) => {
    let e = champ.get(id);
    if (!e) { e = { n: 0, w: 0, ww: 0, nw: 0, bans: 0, nwBans: 0, roles: {}, slotSum: 0, slotN: 0, firstRot: 0, firstRotN: 0, ban13: 0, ban45: 0, blue: 0, blueN: 0 }; champ.set(id, e); }
    return e;
  };

  let refDay = 0;
  for (const g of games.values()) if (g.date) refDay = Math.max(refDay, dayNum(g.date));

  for (const g of games.values()) {
    const b = g.sides.Blue, r = g.sides.Red;
    if (!b || !r) continue;
    if (Object.keys(b.players).length < 5 || Object.keys(r.players).length < 5) continue;
    if (b.result === r.result) continue; // sin resultado válido
    const wt = g.date ? Math.pow(0.5, Math.max(0, refDay - dayNum(g.date)) / HALF_LIFE_DAYS) : 0.01;
    total++;
    totalW += wt;
    if (g.date) { if (g.date < minDate) minDate = g.date; if (g.date > maxDate) maxDate = g.date; }
    if (b.result === 1) blueWins++;
    leagues.set(g.league, (leagues.get(g.league) || 0) + 1);
    if (g.patch) patches.add(g.patch);
    for (const sName of ['Blue', 'Red'] as const) {
      const s = g.sides[sName];
      const o = g.sides[sName === 'Blue' ? 'Red' : 'Blue'];
      const win = s.result === 1 ? 1 : 0;
      const ids: Record<string, string | null> = {};
      for (const role of Object.keys(s.players)) ids[role] = toId(s.players[role]);
      for (const role of Object.keys(s.players)) {
        const id = ids[role];
        if (!id) continue;
        const e = getC(id);
        e.n++; e.w += win; e.ww += win * wt; e.nw += wt;
        {
          const ph = s.phase[role];
          const k = `${id}|${role}`;
          const a = phaseAcc.get(k) || { n: 0, gd10: 0, csd10: 0, xpd10: 0, gd15: 0, nS: 0, wS: 0, nL: 0, wL: 0, nM: 0 };
          if (ph && ph.gd10 !== null && ph.csd10 !== null && ph.xpd10 !== null && ph.gd15 !== null) {
            a.n += wt; a.gd10 += ph.gd10 * wt; a.csd10 += ph.csd10 * wt; a.xpd10 += ph.xpd10 * wt; a.gd15 += ph.gd15 * wt;
          }
          if (g.len > 0) {
            if (g.len <= 1740) { a.nS += wt; a.wS += win * wt; }
            else if (g.len >= 1980) { a.nL += wt; a.wL += win * wt; }
            else a.nM += wt;
          }
          phaseAcc.set(k, a);
        }
        e.roles[role] = (e.roles[role] || 0) + wt;
        e.blueN += wt; if (sName === 'Blue') e.blue += wt;
        const slot = s.picks.findIndex(p => p === s.players[role]);
        if (slot >= 0) {
          e.slotSum += (slot + 1) * wt; e.slotN += wt;
          e.firstRotN += wt; if (slot < 3) e.firstRot += wt;
        }
      }
      s.bans.forEach((bn, i) => {
        const id = toId(bn);
        if (!id) return;
        const e = getC(id);
        e.bans++; e.nwBans += wt;
        if (i < 3) e.ban13 += wt; else e.ban45 += wt;
      });
      const pk = (a: string, b2: string) => `${ids[a]}|${ids[b2]}`;
      if (ids.ADC && ids.SUPPORT) {
        bump(pair.botDuo, pk('ADC', 'SUPPORT'), win, wt);
        const m = supGivenAdc.get(ids.ADC) || new Map<string, number>();
        m.set(ids.SUPPORT, (m.get(ids.SUPPORT) || 0) + wt);
        supGivenAdc.set(ids.ADC, m);
      }
      if (ids.JUNGLE && ids.MID) bump(pair.jngMid, pk('JUNGLE', 'MID'), win, wt);
      if (ids.TOP && ids.JUNGLE) bump(pair.topJng, pk('TOP', 'JUNGLE'), win, wt);
      if (ids.JUNGLE && ids.SUPPORT) bump(pair.jngSup, pk('JUNGLE', 'SUPPORT'), win, wt);
      // matchups de línea (cada lado una vez, orden canónico por clave)
      const oIds: Record<string, string | null> = {};
      for (const role of Object.keys(o.players)) oIds[role] = toId(o.players[role]);
      for (const role of ['TOP', 'MID', 'ADC', 'SUPPORT', 'JUNGLE']) {
        if (ids[role] && oIds[role]) bump(lane, `${role}|${ids[role]}|${oIds[role]}`, win, wt);
      }
    }
  }

  // ───── compactación con umbrales de muestra ─────
  const r4 = (n: number) => Math.round(n * 10000) / 10000;
  const champions: Record<string, unknown> = {};
  for (const [id, e] of [...champ.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const roles: Record<string, number> = {};
    for (const [role, k] of Object.entries(e.roles)) roles[role] = r4(k);
    champions[id] = {
      n: e.n, w: e.w, ww: r4(e.ww), bans: e.bans,
      roles,
      slot: e.slotN ? r4(e.slotSum / e.slotN) : null,
      firstRot: e.firstRotN ? r4(e.firstRot / e.firstRotN) : null,
      ban13: r4(e.ban13), ban45: r4(e.ban45),
      nw: r4(e.nw), nwBans: r4(e.nwBans),
      blue: e.blueN ? r4(e.blue / e.blueN) : null,
    };
  }
  const compact = (m: Map<string, Cnt>, min: number) => {
    const out: Record<string, [number, number]> = {};
    // [partidas efectivas ponderadas por recencia, victorias efectivas]; el umbral se aplica a la muestra efectiva.
    for (const [k, v] of [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))) if (v.n >= min) out[k] = [r4(v.n), r4(v.w)];
    return out;
  };
  const supDist: Record<string, Record<string, number>> = {};
  for (const [adc, m] of [...supGivenAdc.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const sum = [...m.values()].reduce((x, y) => x + y, 0);
    const o: Record<string, number> = {};
    for (const [sup, w] of [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)) o[sup] = r4(w / sum);
    supDist[adc] = o;
  }
  // [n_eff, gd10, csd10, xpd10, gd15, nCortas, winsCortas, nLargas, winsLargas] — medias ponderadas por recencia.
  const lanePhase: Record<string, number[]> = {};
  for (const [k, a] of [...phaseAcc.entries()].sort((x, y) => x[0].localeCompare(y[0]))) {
    if (a.n < 4) continue;
    lanePhase[k] = [r4(a.n), Math.round(a.gd10 / a.n), r4(a.csd10 / a.n), Math.round(a.xpd10 / a.n), Math.round(a.gd15 / a.n), r4(a.nS), r4(a.wS), r4(a.nL), r4(a.wL)];
  }
  const out = {
    meta: {
      source: "Oracle's Elixir (datos de competitivo profesional; no solo queue)",
      games: total,
      weightedGames: r4(totalW),
      blueWinRate: r4(blueWins / total),
      years: ['2024', '2025', '2026'],
      recency: { halfLifeDays: HALF_LIFE_DAYS, refDate: new Date(refDay * 86400000).toISOString().slice(0, 10) },
      dateRange: [minDate === '9999' ? null : minDate, maxDate === '0000' ? null : maxDate],
      leagues: Object.fromEntries([...leagues.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15)),
      patches: patches.size,
      note: 'Agregados: n=partidas, w=victorias, nw/ww/pares/lane = partidas y victorias ponderadas por recencia (decaimiento exponencial, vida media 120 días); n/bans = partidas reales. Ninguna estadística individual de jugadores.',
    },
    champions,
    botDuo: compact(pair.botDuo, 1.5),
    jngMid: compact(pair.jngMid, 2),
    topJng: compact(pair.topJng, 2),
    jngSup: compact(pair.jngSup, 2),
    lane: compact(lane, 1.5),
    lanePhase,
    supGivenAdc: supDist,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out));
  const kb = Math.round(fs.statSync(OUT).size / 1024);
  console.log(`proMeta.json: ${total} partidas, ${Object.keys(champions).length} campeones, ${kb} KB`);
  console.log('Pares botDuo:', Object.keys(out.botDuo).length, ' lane:', Object.keys(out.lane).length);
  const unk = [...unknownNames.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (unk.length) console.log('Nombres sin mapear (revisar alias):', unk.map(([n, c]) => `${n}×${c}`).join(', '));
}

main().catch(e => { console.error(e); process.exit(1); });
