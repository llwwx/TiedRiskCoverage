"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, riskBudget, renderBudget } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");
test("side report is reproducible, serializable and leaves the input unchanged", () => {
  for (const d of [fixture, variant]) {
    const copy = structuredClone(d);
    const x = riskBudget(d, config.default);
    assert.deepEqual(d, copy);
    assert.deepEqual(x, JSON.parse(JSON.stringify(x)));
    assert.deepEqual(x, riskBudget(copy, config.default));
    assert.doesNotMatch(renderBudget(x), /\b(?:undefined|NaN|Infinity)\b/);
  }
  assert.throws(() => riskBudget(null));
});

test("the next attainable group cannot be split", () => {
  const x = riskBudget(fixture, 0.2);
  assert.equal(x.accepted, 2);
  assert.equal(x.additional, 2);
  assert.equal(x.next.risk, 0.25);
  assert.equal(x.next.threshold, 0.8);
  assert.equal(riskBudget(fixture, 1).next, null);
  assert.equal(riskBudget(fixture, 1).extra_risk, null);
});
test("later points can require less risk than the immediately following threshold", () => {
  const x = riskBudget(variant, 0);
  assert.equal(x.accepted, 0);
  assert.equal(x.threshold, null);
  assert.equal(x.next.accepted, 4);
  assert.equal(x.next.risk, 0.25);
  const fail = { records: [1, 0.5, 0].map((confidence) => ({ confidence, correct: false })) };
  assert.equal(riskBudget(fail, 0.9).additional, 3);
  assert.throws(() => riskBudget({ records: Array(1) }));
});
test("risk budget agrees with exhaustive threshold search for every small outcome pattern", () => {
  for (let bits = 0; bits < 64; bits++) {
    const records = fixture.records.map((r, i) => ({ ...r, correct: !!(bits & (1 << i)) }));
    for (const limit of [0, 0.1, 0.25, 0.7, 1]) {
      const x = riskBudget({ records }, limit);
      const larger = analyze({ records }, limit).details.curve.filter(
        (p) => p.accepted > x.accepted,
      );
      if (!larger.length) {
        assert.equal(x.next, null);
        continue;
      }
      const risk = Math.min(...larger.map((p) => p.risk));
      assert.equal(x.next.risk, risk);
      assert.equal(riskBudget({ records }, risk).accepted, x.next.accepted);
    }
  }
});

test("documented diagnostic matches the complete standalone export", () => {
  const expected = require("../examples/risk-budget.json");
  assert.deepEqual(riskBudget(fixture, config.default), expected);
});
