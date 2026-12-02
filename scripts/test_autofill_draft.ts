import assert from "node:assert/strict";
import { autoFillRandomDraft } from "../src/utils/autoFillDraft";

const champs = Array.from({ length: 40 }, (_, i) => ({ id: `C${i}`, name: `C${i}` })) as any[];
const roles = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];
const empty = (r: string) => ({ role: r, championId: null, isAssigned: false });
const draft: any = {
  playerSide: "BLUE",
  bluePicks: roles.map(empty),
  redPicks: roles.map(empty),
  blueBans: ["C0", "", "", "", ""],
  redBans: ["", "", "", "", ""],
  turnIndex: 0,
};
draft.bluePicks[0] = { role: "TOP", championId: "C1", isAssigned: true, actor: "USER" };
const snapshot = JSON.stringify(draft);

const out = autoFillRandomDraft(draft, champs, {
  fearlessLockedIds: ["C2", "C3"],
  fearlessLockedLower: new Set(["c2", "c3"]),
  getRoles: () => roles as any,
});

assert.equal(JSON.stringify(draft), snapshot, "no muta la entrada");
const all = [...out.bluePicks, ...out.redPicks].map((p) => p.championId).concat(out.blueBans, out.redBans);
assert.ok(all.every(Boolean), "todo completo");
assert.equal(new Set(all).size, all.length, "sin duplicados");
assert.ok(!all.includes("C2") && !all.includes("C3"), "respeta Fearless");
assert.equal(out.bluePicks[0].championId, "C1");
assert.equal((out.bluePicks[0] as any).actor, "USER", "no pisa picks del usuario");
assert.ok(out.bluePicks.slice(1).every((p: any) => p.actor === "AI"));
assert.ok(out.redPicks.every((p: any) => p.actor === "OPPONENT"));
console.log("✅ autoFillRandomDraft OK");
