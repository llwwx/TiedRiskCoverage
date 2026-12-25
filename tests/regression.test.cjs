"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");

test("the default browser control reproduces the complete published example", () => {
  const expected = require("../examples/fixture.report.json");
  const snapshot = structuredClone(fixture);
  assert.deepEqual(analyze(fixture, config.default), expected);
  assert.deepEqual(fixture, snapshot);
  assert.doesNotMatch(render(expected), /\b(?:NaN|Infinity|undefined)\b/);
  for (const data of [fixture, variant]) {
    for (const arg of config.options?.map(([v]) => v) ?? [config.min, config.default, config.max]) {
      const r = analyze(data, arg);
      assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
      assert.equal(render(r), render(analyze(data, arg)));
    }
  }
});
test("a non-object root or missing required field cannot produce a report", () => {
  for (const d of [null, false, 0, [], "text"]) assert.throws(() => analyze(d));
  for (const field of Object.keys(fixture)) {
    const data = structuredClone(fixture);
    delete data[field];
    assert.throws(() => analyze(data), field);
  }
});

test("each attainable point matches a direct threshold filter and keeps all ties", () => {
  const records = fixture.records;
  const r = analyze(fixture, 0.25);
  for (const point of r.details.curve) {
    const accepted = records.filter((x) => x.confidence >= point.threshold);
    const errors = accepted.filter((x) => !x.correct).length;
    assert.equal(point.accepted, accepted.length);
    assert.equal(point.risk, errors / accepted.length);
    assert.equal(point.generalized_risk, errors / records.length);
  }
  assert.equal(r.details.selected.accepted, 4);
  assert.equal(analyze(fixture, 0.25 - Number.EPSILON).details.selected.accepted, 2);
  assert.equal(analyze(variant, 0.25).details.selected.threshold, 0.1);
  const none = analyze(variant, 0);
  assert.equal(none.summary.max_feasible_coverage, 0);
  assert.equal(none.summary.selected_risk, null);
});

test("all tied, all incorrect, exact score bounds and maximum record count", () => {
  const data = { records: Array(100000).fill({ correct: false, confidence: 0 }) };
  const r = analyze(data, 1);
  assert.equal(r.details.curve.length, 1);
  assert.equal(r.details.selected.risk, 1);
  assert.equal(analyze(data, 0).details.selected, null);
  data.records.push({ correct: true, confidence: 1 });
  assert.throws(() => analyze(data));
  for (const v of [-1, 1.01, "0", false, Infinity, NaN]) {
    assert.throws(() => analyze({ records: [{ confidence: v, correct: true }] }));
    assert.throws(() => analyze(fixture, v));
  }
  for (const v of [1, 0, "true", null])
    assert.throws(() => analyze({ records: [{ confidence: 1, correct: v }] }));
});
