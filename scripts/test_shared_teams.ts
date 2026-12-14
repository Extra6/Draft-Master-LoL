import assert from 'node:assert/strict';
import { createSqliteDatabase, type SqlDatabase } from '../server/db/client';
import { runMigrations, type SqlExecutor } from '../server/db/migrations';
import { createTeamsService } from '../server/teams/service';

async function createPgliteTestDb(): Promise<SqlDatabase> {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite({ parsers: { 20: (v: string) => v } });
  const mk = (c: { query: (sql: string, params?: any[]) => Promise<any> }): SqlExecutor => ({
    async query(sql, params = []) { return (await c.query(sql, params as any[])).rows as any[]; },
    async queryOne(sql, params = []) { return ((await c.query(sql, params as any[])).rows[0] as any) ?? null; },
    async execute(sql, params = []) { const r = await c.query(sql, params as any[]); return { rowCount: r.affectedRows ?? 0 }; },
  });
  const root = mk(pg as any);
  await runMigrations(root, 'postgres');
  return {
    mode: 'POSTGRESQL',
    ...root,
    async transaction(fn) { return pg.transaction(async (tx) => fn(mk(tx as any))); },
    async close() { await pg.close(); },
  };
}

async function expectErr(p: Promise<unknown>, code: string) {
  try { await p; } catch (e) { assert.equal((e as { code?: string }).code, code, `esperaba ${code}, fue ${(e as Error).message}`); return; }
  assert.fail(`esperaba error ${code}`);
}

(async () => {
  const db = process.env.TEST_DB === 'pglite' ? await createPgliteTestDb() : await createSqliteDatabase(':memory:');
  await runMigrations(db, db.mode === 'POSTGRESQL' ? 'postgres' : 'sqlite');
  const mkUser = async (id: string, name: string) => db.execute(
    `INSERT INTO users (id, username, username_lower, email, email_lower, display_name, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,'t','t')`,
    [id, name, name.toLowerCase(), `${id}@x.com`, `${id}@x.com`, name]);
  await mkUser('u1', 'Ana'); await mkUser('u2', 'Beto'); await mkUser('u3', 'Cami'); await mkUser('u4', 'Dani');
  let clock = 1_000_000;
  const svc = createTeamsService(db, () => clock);

  const { id: teamId } = await svc.createTeam('u1', { name: 'Los Pibes', tag: 'LP', region: 'LA2', data: { roster: [{ id: 'p1' }] } });
  let list = await svc.listMine('u1');
  assert.equal(list.teams.length, 1); assert.equal(list.teams[0].role, 'Owner');
  await expectErr(svc.getTeam('u2', teamId), 'TEAM_NOT_FOUND');

  // Invitación por usuario: Beto la ve, la acepta y entra con el rol asignado
  await expectErr(svc.createInvite('u1', teamId, { username: 'nadie', role: 'Player' }), 'USER_NOT_FOUND');
  await expectErr(svc.createInvite('u1', teamId, { username: 'beto', role: 'Owner' }), 'INVALID_ROLE');
  const inv = await svc.createInvite('u1', teamId, { username: '@beto', role: 'Player' });
  await expectErr(svc.createInvite('u1', teamId, { username: 'Beto', role: 'Player' }), 'INVITE_EXISTS');
  await expectErr(svc.respondInvite('u3', inv.id, true), 'INVITE_NOT_FOUND');
  list = await svc.listMine('u2');
  assert.equal(list.invites.length, 1); assert.equal(list.invites[0].teamName, 'Los Pibes');
  await svc.respondInvite('u2', inv.id, true);
  assert.equal((await svc.listMine('u2')).teams[0].role, 'Player');
  await expectErr(svc.respondInvite('u2', inv.id, true), 'INVITE_NOT_FOUND');
  await expectErr(svc.createInvite('u1', teamId, { username: 'beto', role: 'Coach' }), 'ALREADY_MEMBER');

  // Rechazo
  const inv2 = await svc.createInvite('u1', teamId, { username: 'cami', role: 'Analyst' });
  await svc.respondInvite('u3', inv2.id, false);
  assert.equal((await svc.listMine('u3')).teams.length, 0);

  // Código/enlace de un solo uso, vence a los 7 días
  const link = await svc.createInvite('u1', teamId, { link: true, role: 'View Only' });
  assert.equal(link.kind, 'LINK');
  await svc.joinByCode('u3', (link as { code: string }).code.toLowerCase());
  assert.equal((await svc.listMine('u3')).teams[0].role, 'View Only');
  await expectErr(svc.joinByCode('u4', (link as { code: string }).code), 'INVITE_NOT_FOUND');
  const link2 = await svc.createInvite('u1', teamId, { link: true, role: 'Player' });
  clock += 8 * 24 * 3600 * 1000;
  await expectErr(svc.joinByCode('u4', (link2 as { code: string }).code), 'INVITE_EXPIRED');

  // Permisos aplicados en el servidor
  await expectErr(svc.createInvite('u2', teamId, { username: 'dani', role: 'Player' }), 'FORBIDDEN'); // Player no invita
  await expectErr(svc.putData('u3', teamId, { data: {} }), 'TEAM_READ_ONLY'); // View Only
  await expectErr(svc.putData('u2', teamId, { data: {} }), 'TEAM_READ_ONLY'); // Player (v1: solo staff escribe)
  await expectErr(svc.setMemberRole('u2', teamId, 'u3', 'Coach'), 'FORBIDDEN');
  await svc.setMemberRole('u1', teamId, 'u2', 'Analyst');
  const w = await svc.putData('u2', teamId, { expectedRevision: 1, data: { roster: [{ id: 'p1' }, { id: 'p2' }] } });
  assert.equal(w.revision, 2);
  await expectErr(svc.putData('u1', teamId, { expectedRevision: 1, data: {} }), 'TEAM_REVISION_CONFLICT');
  const d = await svc.getData('u3', teamId);
  assert.equal(d.revision, 2); assert.equal((d.data as { roster: unknown[] }).roster.length, 2);

  // Un Manager no puede promover a otro a Coach/Manager; el Owner sí
  await svc.setMemberRole('u1', teamId, 'u2', 'Manager');
  await expectErr(svc.setMemberRole('u2', teamId, 'u3', 'Coach'), 'FORBIDDEN');
  await svc.createInvite('u2', teamId, { link: true, role: 'Player' });
  const t = await svc.getTeam('u2', teamId);
  assert.equal(t.permissions.manageMembers, true); assert.equal(t.members.length, 3);
  assert.ok(t.invites.some((i) => i.kind === 'LINK'));
  assert.equal((await svc.getTeam('u3', teamId)).invites.length, 0, 'solo quien gestiona ve invitaciones/códigos');

  // Salir, expulsar, transferir, eliminar
  await expectErr(svc.removeMember('u1', teamId, 'u1'), 'OWNER_CANNOT_LEAVE');
  await svc.removeMember('u3', teamId, 'u3');
  assert.equal((await svc.listMine('u3')).teams.length, 0);
  await svc.setMemberRole('u1', teamId, 'u2', 'Owner');
  assert.equal((await svc.getTeam('u1', teamId)).myRole, 'Coach');
  await expectErr(svc.deleteTeam('u1', teamId), 'FORBIDDEN');
  await svc.deleteTeam('u2', teamId);
  assert.equal((await svc.listMine('u2')).teams.length, 0);

  await db.close();
  console.log('PASS  equipos compartidos: invitaciones, roles, permisos y revisiones');
})().catch((e) => { console.error(e); process.exit(1); });
