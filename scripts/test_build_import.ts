import assert from 'node:assert/strict';
import { buildRunePagePayload, validateRunePage, buildItemSetPayload, validateItemSet, championNumericKey } from '../src/companion/buildImport';
import { applyRunePage, applyItemSet, type Requester } from '../src/companion/buildImportLcu';

let n = 0; const ok = (name: string) => { n++; console.log('PASS ', name); };
const page = { primary: 8100, secondary: 8200, main: [8112, 8126, 8138, 8135], sub: [8226, 8237] };

// Payload de runas
const { payload, shardsAssumed } = buildRunePagePayload(page, [5008, 5008, 5001], 'Zed');
assert.equal(validateRunePage(payload), null); assert.equal(shardsAssumed, false);
assert.deepEqual(payload.selectedPerkIds, [8112, 8126, 8138, 8135, 8226, 8237, 5008, 5008, 5001]); ok('página de runas: 4+2+3 en orden');
assert.equal(buildRunePagePayload(page, null, 'Zed').shardsAssumed, true); ok('sin fragmentos usa los más comunes y lo avisa');
assert.equal(buildRunePagePayload(page, [1, 2, 3], 'Zed').shardsAssumed, true); ok('fragmentos inválidos se descartan');
assert.ok(buildRunePagePayload(page, null, 'Nombre larguísimo de campeón xxxxxxxx').payload.name.length <= 24); ok('nombre acotado a 24');
for (const [label, mut] of [
  ['8 runas', (p: any) => { p.selectedPerkIds = p.selectedPerkIds.slice(0, 8); }],
  ['repetidas', (p: any) => { p.selectedPerkIds[1] = p.selectedPerkIds[0]; }],
  ['mismo árbol', (p: any) => { p.subStyleId = p.primaryStyleId; }],
  ['id fuera de rango', (p: any) => { p.selectedPerkIds[0] = 12; }],
  ['fragmento inválido', (p: any) => { p.selectedPerkIds[8] = 9999; }],
  ['nombre vacío', (p: any) => { p.name = ''; }],
  ['no entero', (p: any) => { p.primaryStyleId = 8100.5; }],
] as const) { const c = JSON.parse(JSON.stringify(payload)); mut(c); assert.notEqual(validateRunePage(c), null, label); }
assert.notEqual(validateRunePage(null), null); assert.notEqual(validateRunePage('x'), null); ok('rechaza pedidos mal formados');

// Set de ítems
assert.equal(championNumericKey('Zed'), 238); assert.equal(championNumericKey('NoExiste'), null);
const set = buildItemSetPayload({ championId: 'Zed', role: 'MID', title: 'Zed MID', boots: 3158, core: [6692, 3142, 6693] })!;
assert.equal(validateItemSet(set), null); assert.deepEqual(set.associatedChampions, [238]); assert.equal(set.uid, 'draftmaster-zed-mid'); ok('set de ítems válido con uid estable');
assert.equal(buildItemSetPayload({ championId: 'NoExiste', role: 'MID', title: 't', boots: null, core: [1111] }), null); ok('campeón desconocido → sin set');
assert.equal(buildItemSetPayload({ championId: 'Zed', role: 'MID', title: 't', boots: null, core: [] }), null); ok('sin ítems → sin set');
{ const c = JSON.parse(JSON.stringify(set)); c.uid = '../../etc'; assert.notEqual(validateItemSet(c), null);
  const d = JSON.parse(JSON.stringify(set)); d.blocks[0].items[0].id = 'abc'; assert.notEqual(validateItemSet(d), null);
  const e = JSON.parse(JSON.stringify(set)); e.associatedChampions = [99999]; assert.notEqual(validateItemSet(e), null); ok('rechaza uid, ítem y campeón inválidos'); }

// Escritura con un cliente simulado
type Call = { m: string; p: string; b?: unknown };
const mk = (routes: Record<string, (b?: unknown) => { ok: boolean; status: number; data?: unknown }>) => {
  const calls: Call[] = [];
  const req: Requester = (async (m, p, b) => { calls.push({ m, p, b }); const r = routes[`${m} ${p}`] ?? (() => ({ ok: false, status: 404 })); const x = r(b); return x.ok ? { ok: true, status: x.status, data: x.data } : { ok: false, status: x.status }; }) as Requester;
  return { req, calls };
};
(async () => {
  let t = mk({ 'GET /lol-perks/v1/pages': () => ({ ok: true, status: 200, data: [{ id: 1, name: 'Mi página', isEditable: true }] }), 'POST /lol-perks/v1/pages': () => ({ ok: true, status: 200, data: { id: 55 } }), 'PUT /lol-perks/v1/currentpage': () => ({ ok: true, status: 204 }) });
  let r = await applyRunePage(t.req, payload);
  assert.deepEqual(r, { ok: true, detail: 'created' }); assert.ok(t.calls.some((c) => c.m === 'PUT' && c.p === '/lol-perks/v1/currentpage' && c.b === 55));
  assert.ok(!t.calls.some((c) => c.m === 'DELETE' || (c.m === 'PUT' && c.p === '/lol-perks/v1/pages/1'))); ok('crea página propia, la activa y no toca la del usuario');

  t = mk({ 'GET /lol-perks/v1/pages': () => ({ ok: true, status: 200, data: [{ id: 7, name: 'Draftmaster · Ahri', isEditable: true }] }), 'PUT /lol-perks/v1/pages/7': () => ({ ok: true, status: 200 }), 'PUT /lol-perks/v1/currentpage': () => ({ ok: true, status: 204 }) });
  r = await applyRunePage(t.req, payload); assert.deepEqual(r, { ok: true, detail: 'updated' }); assert.ok(!t.calls.some((c) => c.m === 'POST')); ok('reutiliza su propia página en lugar de crear otra');

  t = mk({ 'GET /lol-perks/v1/pages': () => ({ ok: true, status: 200, data: [] }), 'POST /lol-perks/v1/pages': () => ({ ok: false, status: 400 }) });
  r = await applyRunePage(t.req, payload); assert.equal((r as { code: string }).code, 'NO_SLOT'); ok('sin lugar libre avisa y no borra nada');

  t = mk({}); r = await applyRunePage(t.req, payload); assert.equal((r as { code: string }).code, 'NO_CLIENT');
  t = mk({}); r = await applyRunePage(t.req, { ...payload, selectedPerkIds: [] }); assert.equal((r as { code: string }).code, 'INVALID'); assert.equal(t.calls.length, 0); ok('sin cliente / pedido inválido: no escribe');

  const base = { 'GET /lol-summoner/v1/current-summoner': () => ({ ok: true, status: 200, data: { summonerId: 42 } }) };
  const other = { uid: 'x-otro', title: 'Mío', blocks: [] };
  let putBody: any = null;
  t = mk({ ...base, 'GET /lol-item-sets/v1/item-sets/42/sets': () => ({ ok: true, status: 200, data: { accountId: 9, itemSets: [other, { ...set, title: 'viejo' }] } }), 'PUT /lol-item-sets/v1/item-sets/42/sets': (b) => { putBody = b; return { ok: true, status: 200 }; } });
  r = await applyItemSet(t.req, set); assert.deepEqual(r, { ok: true, detail: 'updated' });
  assert.equal(putBody.accountId, 9); assert.equal(putBody.itemSets.length, 2); assert.ok(putBody.itemSets.some((s: any) => s.uid === 'x-otro')); assert.equal(putBody.itemSets.filter((s: any) => s.uid === set.uid).length, 1);
  assert.equal(putBody.itemSets.find((s: any) => s.uid === set.uid).title, set.title); ok('set de ítems: reemplaza el propio y conserva los del usuario');

  t = mk({ ...base, 'GET /lol-item-sets/v1/item-sets/42/sets': () => ({ ok: true, status: 200, data: { itemSets: [] } }), 'PUT /lol-item-sets/v1/item-sets/42/sets': () => ({ ok: true, status: 200 }) });
  r = await applyItemSet(t.req, set); assert.deepEqual(r, { ok: true, detail: 'created' });
  t = mk({}); r = await applyItemSet(t.req, set); assert.equal((r as { code: string }).code, 'NO_CLIENT'); ok('set de ítems: crea / sin cliente');
  console.log(`\n${n} pruebas de importación OK`);
})();
