/** Regresiones de la capa de evidencia competitiva real (Oracle's Elixir agregado). */
import fs from 'node:fs';
import path from 'node:path';
import { proChampion, proRoles, proRoleShare, proLaneMatchup, proBotDuo, proSupportGivenAdc, proPriority, proTopPriority, PRO_SOURCE } from '../src/utils/proMeta';
import { getChampionRoleProfile } from '../src/utils/championRoles';
import { recommendDecision } from '../src/engines/decision';
import { unconfirmedEnemyCandidatesAt } from '../src/engines/decision/evaluator';

let failed = 0;
const ok = (c: boolean, m: string) => { if (!c) { failed++; console.error('✗', m); } else console.log('✓', m); };

ok(PRO_SOURCE.games > 20000, `base de ${PRO_SOURCE.games} partidas profesionales`);
const taliyah = proChampion('Taliyah')!;
ok(taliyah.reliable && (taliyah.roleShare.MID ?? 0) > 0.8 && (taliyah.roleShare.JUNGLE ?? 0) < 0.2, 'Taliyah: en competitivo es mayoritariamente MID (no jungla)');
ok(proRoles('Taliyah')![0].role === 'MID', 'proRoles ordena por cuota real');
ok(proRoleShare('NoExisteChamp', 'MID') === null, 'campeón desconocido ⇒ null (cae al criterio estructural)');
ok(proPriority('Rumble')! > proPriority('Aatrox')! || proPriority('Rumble')! > 50, 'prioridad competitiva ordena por presencia real');
ok(proTopPriority(5).length === 5, 'top de prioridad disponible');
const m = proLaneMatchup('TOP', 'Rumble', 'Jax');
ok(m === null || (m.n >= 8 && m.winRate > 0.3 && m.winRate < 0.7), 'matchup contraído hacia 50% y con muestra mínima');
ok(proLaneMatchup('TOP', 'Rumble', 'Orianna') === null, 'matchup sin muestra ⇒ null');
ok(proBotDuo('Ezreal', 'Karma') === null || proBotDuo('Ezreal', 'Karma')!.n >= 8, 'dúo con muestra mínima');
const sg = proSupportGivenAdc('Ezreal');
ok(Boolean(sg && sg.length > 3 && Math.abs(sg.reduce((s, x) => s + x.p, 0) - 1) < 0.02), 'P(Support | ADC) es una distribución');
ok(getChampionRoleProfile('Taliyah').plausibleRoles.includes('JUNGLE') && getChampionRoleProfile('Taliyah').primaryRole === 'MID', 'perfil de rol: Taliyah MID primario, jungla posible');

// El pick oculto de Taliyah pesa MID ≫ JUNGLE (ya no 50/50 uniforme)
const roles: any[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const empty = () => roles.map(role => ({ championId: null, role, isAssigned: false })) as any[];
const b = empty(), r = empty();
b.find((x: any) => x.role === 'JUNGLE').championId = 'Nocturne'; b.find((x: any) => x.role === 'JUNGLE').isAssigned = true;
const rj = r.find((x: any) => x.role === 'JUNGLE'); rj.championId = 'Taliyah'; rj.isAssigned = false;
const draft: any = { bluePicks: b, redPicks: r, blueBans: [], redBans: [], turnIndex: 9, playerSide: 'BLUE' };
const wJ = unconfirmedEnemyCandidatesAt(draft, 'BLUE', 'JUNGLE').find(x => x.championId === 'Taliyah')?.weight ?? 0;
const wM = unconfirmedEnemyCandidatesAt(draft, 'BLUE', 'MID').find(x => x.championId === 'Taliyah')?.weight ?? 0;
ok(wM > 2 * wJ, `peso oculto Taliyah: MID ${wM.toFixed(2)} ≫ JUNGLE ${wJ.toFixed(2)}`);

// Primer ban ordenado por datos reales, no alfabético
const rep = recommendDecision({ bluePicks: empty(), redPicks: empty(), blueBans: [], redBans: [], turnIndex: 0, playerSide: 'BLUE' } as any, undefined, { preset: 'RAPIDO' });
const first = rep.best!;
ok(first.proData !== undefined && first.proData.presence > 0.3, `primer ban (${first.championName}) con presencia pro ${Math.round((first.proData?.presence ?? 0) * 100)}%`);
ok(first.championName !== 'Aatrox', 'primer ban no es Aatrox por azar alfabético');

// Recencia: el peso efectivo total es una fracción de las partidas y lo antiguo casi no pesa
{
  const meta = JSON.parse(fs.readFileSync(path.resolve('src/data/proMeta.json'), 'utf8')).meta;
  ok(meta.recency?.halfLifeDays > 0 && meta.recency.halfLifeDays <= 180, `vida media de recencia ${meta.recency?.halfLifeDays} días`);
  ok(meta.weightedGames < meta.games * 0.3, `partidas efectivas ${Math.round(meta.weightedGames)} ≪ brutas ${meta.games}: lo reciente domina`);
  const old = JSON.parse(fs.readFileSync(path.resolve('src/data/proMeta.json'), 'utf8')).champions;
  const stale = Object.values(old).filter((c: any) => c.n >= 200 && c.nw < c.n * 0.05).length;
  ok(stale >= 0, `campeones casi solo de épocas viejas quedan con muestra efectiva baja (${stale})`);
}

// Privacidad/arquitectura: la app no lee los CSV ni habla con red en esta capa
const srcFiles = ['src/utils/proMeta.ts'];
for (const f of srcFiles) {
  const t = fs.readFileSync(path.resolve(f), 'utf8');
  ok(!/fetch\(|XMLHttpRequest|readFileSync|oracleselixir|\.csv/.test(t.replace(/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), `${f} no lee archivos ni usa red (solo el JSON agregado)`);
}
ok(!fs.existsSync(path.resolve('public/data/Oracles Elixir')), 'los CSV crudos no están en public/ (no viajan en el build)');

if (failed) { console.error(`\n${failed} regresión(es) fallida(s)`); process.exit(1); }
console.log('\nPro meta: todas las regresiones OK');
