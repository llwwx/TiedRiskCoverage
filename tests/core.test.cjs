const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json"),
  variant = require("../examples/variant.json");
const test = require("node:test");
test("domain oracle", () => {
  const r = analyze(fixture, 0.2);
  assert.equal(r.summary.attainable_thresholds, 4);
  assert.equal(r.summary.max_feasible_coverage, 1 / 3);
  assert.equal(r.details.curve[2].accepted, 4);
  assert.equal(r.details.curve[2].risk, 0.25);
  assert.equal(analyze(variant, 0.25).summary.max_feasible_coverage, 1);
  assert.equal(analyze(variant, 0.1).details.selected, null);
  assert.deepEqual(analyze({ ...fixture, records: [...fixture.records].reverse() }, 0.2), r);
  assert.throws(() => analyze({ records: [] }, 0.2));
});
test("both examples and deterministic output", () => {
  for (const data of [fixture, variant]) {
    const a = analyze(data, 0.2);
    assert.deepEqual(a, analyze(data, 0.2));
    assert.equal(a.schema_version, 1);
    assert.doesNotThrow(() => JSON.stringify(a));
    assert.equal(typeof render(a), "string");
  }
});
test("invalid input", () => {
  assert.throws(() => analyze({}, 0.2));
});
