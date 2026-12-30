"use strict";
const need = (condition, message) => {
  if (!condition) throw Error(message);
};
const finite = (x) => typeof x === "number" && Number.isFinite(x);
const esc = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const result = (summary, details, artifact = null) => ({
  schema_version: 1,
  summary,
  details,
  artifact,
});
function table(headers, rows, heat = null) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + esc(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r, i) =>
          "<tr>" +
          r
            .map(
              (v, j) =>
                "<td" +
                (heat && heat[i]?.[j] !== null
                  ? ' style="background:rgba(71,202,180,' +
                    Math.max(0, Math.min(0.75, heat[i][j] * 0.75)) +
                    ')"'
                  : "") +
                ">" +
                esc(v === null ? "—" : v) +
                "</td>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}

function analyze(d, maxRisk = 0.2) {
  const a = d.records;
  need(
    Array.isArray(a) &&
      a.length > 0 &&
      a.length <= 100000 &&
      Array.from(a).every(
        (r) =>
          r != null &&
          finite(r.confidence) &&
          r.confidence >= 0 &&
          r.confidence <= 1 &&
          typeof r.correct === "boolean",
      ) &&
      finite(maxRisk) &&
      maxRisk >= 0 &&
      maxRisk <= 1,
    "Invalid confidence records",
  );
  const groups = new Map();
  for (const x of a) {
    const g = groups.get(x.confidence) || [0, 0];
    g[0]++;
    g[1] += Number(!x.correct);
    groups.set(x.confidence, g);
  }
  let accepted = 0,
    errors = 0;
  const curve = [];
  for (const [threshold, [n, e]] of [...groups].sort((a, b) => b[0] - a[0])) {
    accepted += n;
    errors += e;
    curve.push({
      threshold,
      accepted,
      errors,
      coverage: accepted / a.length,
      risk: errors / accepted,
      generalized_risk: errors / a.length,
    });
  }
  const selected = [...curve].reverse().find((x) => x.risk <= maxRisk) || null;
  return result(
    {
      records: a.length,
      attainable_thresholds: curve.length,
      max_feasible_coverage: selected?.coverage ?? 0,
      selected_risk: selected?.risk ?? null,
    },
    { max_risk: maxRisk, curve, selected },
  );
}
function render(r) {
  const a = r.details.curve;
  const markers =
    a.length <= 120
      ? a
      : a.filter(
          (x, i) =>
            i % Math.ceil(a.length / 120) === 0 || i === a.length - 1 || x === r.details.selected,
        );
  return (
    '<svg viewBox="0 0 520 265" role="img" aria-label="Attainable risk coverage points"><path d="M30 15 V230 H500" fill="none" stroke="#8296aa"/><path d="M30 ' +
    (230 - 210 * r.details.max_risk) +
    'H500" stroke="#e4ae72" stroke-dasharray="5 5"/><polyline points="' +
    a.map((p) => [30 + 470 * p.coverage, 230 - 210 * p.risk].join(",")).join(" ") +
    '" stroke="#4dcab4" stroke-width="3" fill="none"/>' +
    markers
      .map(
        (p) =>
          '<circle cx="' +
          (30 + 470 * p.coverage) +
          '" cy="' +
          (230 - 210 * p.risk) +
          (p === r.details.selected ? '" r="7" fill="#ffc976"/>' : '" r="4" fill="#91b8f9"/>'),
      )
      .join("") +
    '<text x="240" y="255" fill="currentColor">Coverage 0–1</text><text x="40" y="19" fill="currentColor">Risk 0–1</text></svg>' +
    table(
      ["Threshold", "Accepted", "Risk"],
      a.slice(0, 40).map((x) => [x.threshold, x.accepted, x.risk.toFixed(3)]),
    )
  );
}

// Selective risk can fall after rising. Search every attainable larger prefix.
function riskBudget(d, maxRisk = 0.2) {
  return nextBudget(analyze(d, maxRisk));
}
function nextBudget(r) {
  const maxRisk = r.details.max_risk;
  const { selected, curve } = r.details;
  const accepted = selected?.accepted ?? 0;
  let next = null;
  for (const point of curve) {
    if (point.accepted <= accepted) continue;
    // Cross products are exact for at most 100,000 records. Prefer more
    // accepted records when two thresholds require exactly the same risk.
    if (!next || point.errors * next.accepted <= next.errors * point.accepted) next = point;
  }
  return {
    accepted,
    abstained: r.summary.records - accepted,
    threshold: selected?.threshold ?? null,
    next,
    additional: next ? next.accepted - accepted : 0,
    extra_risk: next ? next.risk - maxRisk : null,
  };
}
function renderBudget(x) {
  const pct = (n) => (n * 100).toFixed(2) + "%";
  return (
    '<div class="insight"><strong>' +
    x.accepted +
    "</strong> accepted · " +
    x.abstained +
    " abstained" +
    '<span class="accent">Threshold ' +
    (x.threshold ?? "—") +
    "</span></div>" +
    (x.next
      ? "<p>Allow " +
        pct(x.next.risk) +
        " risk to accept " +
        x.additional +
        " more at confidence ≥ " +
        x.next.threshold +
        ". Coverage becomes " +
        pct(x.next.coverage) +
        ".</p>"
      : "<p>All records already qualify.</p>") +
    '<p class="helper">Thresholds keep equal scores together. Displayed rates are rounded.</p>'
  );
}

if (typeof module !== "undefined") module.exports = { analyze, render, riskBudget, renderBudget };
