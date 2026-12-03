import assert from "node:assert/strict";
import { edgeLabel } from "../src/utils/edgeLabel";

assert.equal(edgeLabel(50)?.label, "Parejo");
assert.equal(edgeLabel(52.9)?.label, "Parejo");
assert.equal(edgeLabel(53)?.label, "Ligera ventaja");
assert.equal(edgeLabel(47)?.label, "Ligera desventaja");
assert.equal(edgeLabel(58)?.label, "Clara ventaja");
assert.equal(edgeLabel(35)?.label, "Marcada desventaja");
assert.equal(edgeLabel(80)?.tone, "strong");
assert.equal(edgeLabel(60)?.favors, "ally");
assert.equal(edgeLabel(40)?.favors, "enemy");
assert.equal(edgeLabel(50)?.favors, null);
assert.equal(edgeLabel(undefined), null);
assert.equal(edgeLabel(NaN), null);
console.log("✅ edgeLabel OK");
