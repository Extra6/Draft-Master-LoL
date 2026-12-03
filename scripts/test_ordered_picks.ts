import assert from "node:assert/strict";
import { orderDraftPicks } from "../src/utils/orderDraftPicks";
import type { DraftSlot, Role } from "../src/types";

const slot = (role: Role | null, championId: string | null, pickNumber?: number): DraftSlot =>
  ({ role, championId, pickNumber, isAssigned: true });

const picks = [slot("MID", "Ahri", 3), slot("TOP", null), slot("SUPPORT", "Lulu", 1), slot("JUNGLE", "Vi", 2)];

// En curso: elegidos por número de pick, vacíos al final.
assert.deepEqual(orderDraftPicks(picks, false).map((p) => p.championId), ["Lulu", "Vi", "Ahri", null]);
// Completo: por rol.
const full = [slot("SUPPORT", "Lulu", 1), slot("TOP", "Ornn", 5), slot("MID", "Ahri", 3)];
assert.deepEqual(orderDraftPicks(full, true).map((p) => p.role), ["TOP", "MID", "SUPPORT"]);
// Completo pero conservando orden de pick.
assert.deepEqual(orderDraftPicks(full, true, true).map((p) => p.championId), ["Lulu", "Ahri", "Ornn"]);
// No muta la entrada.
assert.equal(picks[0].championId, "Ahri");
console.log("✅ orderDraftPicks OK");
