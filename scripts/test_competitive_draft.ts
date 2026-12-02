import assert from "node:assert/strict";
import { buildCompetitiveDraft } from "../src/utils/competitiveDraft";

const roles = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];
const empty = (r: string) => ({ role: r, championId: null, isAssigned: false });

// Sin draft previo: vacío, lado pedido o azul.
const fresh = buildCompetitiveDraft(null, "RED");
assert.equal(fresh.playerSide, "RED");
assert.equal(fresh.bluePicks.length, 5);
assert.equal(buildCompetitiveDraft(null).playerSide, "BLUE");

// Con draft previo: picks rivales quedan sin rol confirmado y marcados como rival; bans vacíos se limpian.
const prev: any = {
  playerSide: "BLUE",
  bluePicks: roles.map(empty),
  redPicks: roles.map(empty),
  blueBans: ["Ahri", "", "Zed"],
  redBans: [""],
  turnIndex: 7,
};
prev.redPicks[0] = { role: "TOP", championId: "Ornn", isAssigned: true, actor: "AI" };
const snap = JSON.stringify(prev);
const out: any = buildCompetitiveDraft(prev, "BLUE");
assert.equal(JSON.stringify(prev), snap, "no muta la entrada");
assert.deepEqual(out.blueBans, ["Ahri", "Zed"]);
assert.deepEqual(out.redBans, []);
const ornn = out.redPicks.find((p: any) => p.championId === "Ornn");
assert.equal(ornn.isAssigned, false);
assert.equal(ornn.actor, "OPPONENT");
assert.ok(Array.isArray(ornn.typicalRoles) && ornn.typicalRoles.length > 0);
// Cambiar de lado vuelve rival al otro lado.
const flipped: any = buildCompetitiveDraft(prev, "RED");
assert.equal(flipped.playerSide, "RED");
console.log("✅ buildCompetitiveDraft OK");
