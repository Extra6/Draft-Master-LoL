import assert from "node:assert/strict";
import { edgeLabel } from "../src/utils/edgeLabel";
import { translate } from "../src/i18n";

const es = (v: number | undefined) => { const l = edgeLabel(v); return l ? translate("es", l.labelKey) : undefined; };
const en = (v: number) => translate("en", edgeLabel(v)!.labelKey);

assert.equal(es(50), "Parejo");
assert.equal(es(52.9), "Parejo");
assert.equal(es(53), "Ligera ventaja");
assert.equal(es(47), "Ligera desventaja");
assert.equal(es(58), "Clara ventaja");
assert.equal(es(35), "Marcada desventaja");
assert.equal(edgeLabel(80)?.tone, "strong");
assert.equal(edgeLabel(60)?.favors, "ally");
assert.equal(edgeLabel(40)?.favors, "enemy");
assert.equal(edgeLabel(50)?.favors, null);
assert.equal(edgeLabel(undefined), null);
assert.equal(edgeLabel(NaN), null);
assert.equal(en(53), "Slight advantage");
assert.equal(en(35), "Strong disadvantage");
console.log("✅ edgeLabel OK");
