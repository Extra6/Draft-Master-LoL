import assert from 'node:assert/strict';
import { buildDiagnosticReport } from '../src/companion/diagnostics';
import { safeGetRecentErrors } from '../src/companion/bridge';
import { DEFAULT_OVERLAY_SETTINGS } from '../src/companion/overlaySettings';

const puuid = 'a'.repeat(30) + 'B'.repeat(30) + '0123456789_-' + 'x'.repeat(6); // 78 chars
const hostile = {
  appVersion: '0.2.5', platform: 'win32', userAgent: 'Mozilla/5.0 Electron/45',
  lcuStatus: 'CHAMP_SELECT', phase: 'PICK', myRole: 'ADC', mySide: 'BLUE',
  clientVersion: null,
  msSinceLastSessionEvent: 1234,
  update: { kind: 'ready', version: '0.2.6' },
  ladder: { mainPatch: '26.24', games: 83887, refDate: '2026-12-21' },
  gamePatch: '26.24',
  settings: { ...DEFAULT_OVERLAY_SETTINGS, recommendMode: 'hybrid', summonerName: 'Faker#KR1', puuid } as never,
  draft: { bluePicks: ['Jinx', null, 'Ahri', 'Faker#KR1', 'Lulu'], redPicks: ['Zed'], blueBans: ['Ekko'], redBans: [] },
  recentErrors: [
    'Error en C:\\Users\\Ignacio\\AppData\\Roaming\\draftmaster\\log.txt',
    `fetch falló https://x.test/?api_key=RGAPI-12345678-abcd-efgh-ijkl&puuid=${puuid}`,
    'Authorization: Bearer abcdef1234567890abcdef',
    'jugador Pepito#EUW fue visto',
    'ruta /home/ignacio/.config/draftmaster',
  ],
};
const out = buildDiagnosticReport(hostile);
assert.ok(!out.includes('Ignacio'), 'sin nombre de usuario de Windows');
assert.ok(!out.includes('ignacio'), 'sin nombre de usuario de Linux');
assert.ok(!out.includes('RGAPI-12345678'), 'sin clave de API');
assert.ok(!out.includes(puuid), 'sin PUUID');
assert.ok(!/Faker#|Pepito#/.test(out), 'sin Riot ID');
assert.ok(!out.includes('abcdef1234567890abcdef'), 'sin token Bearer');
const parsed = JSON.parse(out);
assert.ok(!('summonerName' in parsed.settings) && !('puuid' in parsed.settings), 'campos desconocidos de settings no se copian (lista blanca)');
assert.equal(parsed.settings.recommendMode, 'hybrid');
assert.equal(parsed.data.ladderPatch, '26.24');
assert.equal(parsed.lcu.clientVersion, null);
assert.equal(parsed.lcu.msSinceLastSessionEvent, 1234);
assert.deepEqual(parsed.lastDraft.blueBans, ['Ekko']);
assert.equal(parsed.recentErrors.length, 5);
assert.ok(!out.includes('undefined') && !out.includes('NaN'));
// entrada vacía: no lanza y devuelve JSON válido
const empty = JSON.parse(buildDiagnosticReport({}));
assert.equal(empty.app.version, null);

async function runAsync() {
  assert.deepEqual(await safeGetRecentErrors(null, 20), [], 'fuera de Electron devuelve []');
  assert.deepEqual(await safeGetRecentErrors({ getRecentErrors: async () => { throw new Error('ipc fail'); } } as never, 20), [], 'fallo IPC devuelve []');
  assert.deepEqual(await safeGetRecentErrors({ getRecentErrors: async () => ['[error] a', 123 as unknown as string] } as never, 20), ['[error] a'], 'filtra no-strings');
  console.log('test_diagnostics: OK');
}
runAsync().catch((e) => { console.error(e); process.exit(1); });
