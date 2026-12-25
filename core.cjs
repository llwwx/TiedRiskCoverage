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
      a.every(
        (r) =>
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
  return (
    '<svg viewBox="0 0 520 265" role="img" aria-label="Attainable risk coverage points"><path d="M30 15 V230 H500" fill="none" stroke="#8296aa"/><path d="M30 ' +
    (230 - 210 * r.details.max_risk) +
    'H500" stroke="#e4ae72" stroke-dasharray="5 5"/><polyline points="' +
    a.map((p) => [30 + 470 * p.coverage, 230 - 210 * p.risk].join(",")).join(" ") +
    '" stroke="#4dcab4" stroke-width="3" fill="none"/>' +
    a
      .map(
        (p) =>
          '<circle cx="' +
          (30 + 470 * p.coverage) +
          '" cy="' +
          (230 - 210 * p.risk) +
          '" r="5" fill="#91b8f9"/>',
      )
      .join("") +
    '<text x="240" y="255" fill="currentColor">Coverage 0–1</text><text x="40" y="19" fill="currentColor">Risk 0–1</text></svg>' +
    table(
      ["Threshold", "Accepted", "Risk"],
      a.slice(0, 40).map((x) => [x.threshold, x.accepted, x.risk.toFixed(3)]),
    )
  );
}

if (typeof module !== "undefined") module.exports = { analyze, render };
