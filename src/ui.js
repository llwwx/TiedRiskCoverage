"use strict";
const $ = (id) => document.getElementById(id);
const field = $("input"),
  state = $("status"),
  metrics = $("metrics"),
  chart = $("chart"),
  output = $("output"),
  option = $("option");
let last = null;
let revision = 0;
let pendingRaw = false;

function val() {
  return option.type === "range" ? Number(option.value) : option.value;
}
function clearResults(message, invalid = false) {
  revision++;
  last = null;
  for (const key of ["download", "artifact", "exportExtra"]) $(key).disabled = true;
  for (const el of [metrics, chart, output, $("diagnostic")]) el.replaceChildren();
  $("overview").replaceChildren();
  $("resultBlock").hidden = true;
  state.textContent = message;
  state.className = invalid ? "status error" : "status";
}
function card(key, value) {
  const label = document.createElement("small");
  const labels = { max_feasible_coverage: "Coverage at cap" };
  label.textContent = labels[key] ?? key.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
  const text = document.createElement("b");
  const rate = ["max_feasible_coverage", "selected_risk"].includes(key);
  if (typeof value !== "number") text.textContent = value === null ? "—" : String(value);
  else {
    text.title = String(value);
    text.textContent = rate ? Number((value * 100).toFixed(2)) + "%" : Number(value.toPrecision(6));
    if (text.textContent.length > 9) text.textContent = value.toExponential(3);
  }
  const node = document.createElement("div");
  node.className = "card";
  if (!text.title) text.title = text.textContent;
  node.append(label, text);
  return node;
}
function run() {
  clearResults("Analyzing…");
  if (option.type === "range") $("value").textContent = String(val());
  try {
    const data = JSON.parse(field.value);
    const r = analyze(data, val());
    const extra = nextBudget(r);
    metrics.replaceChildren(...Object.entries(r.summary).map(([key, value]) => card(key, value)));
    chart.innerHTML = render(r);
    // The labeled overview replaces the unannotated miniature curve.
    chart.querySelector("svg")?.remove();
    $("diagnostic").innerHTML = renderBudget(extra);
    output.textContent = JSON.stringify(r, null, 2);
    drawOverview(data, r, extra);
    $("resultBlock").hidden = false;
    pendingRaw = false;

    last = { report: r, extra };
    $("download").disabled = false;
    $("artifact").disabled = !r.artifact;
    $("exportExtra").disabled = false;
    state.textContent = "Ready · computed locally";
  } catch (error) {
    clearResults("Invalid input · " + error.message, true);
  }
}
function setSample(data, id) {
  field.value = JSON.stringify(data, null, 2);
  for (const key of ["fixture", "variant"]) $(key).setAttribute("aria-pressed", String(id === key));
  run();
}
function edited(message) {
  clearResults(message);
  for (const key of ["fixture", "variant"]) $(key).setAttribute("aria-pressed", "false");
}
function save(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("run").onclick = run;
$("fixture").onclick = () => setSample(samples.fixture, "fixture");
$("variant").onclick = () => setSample(samples.variant, "variant");
option.addEventListener("input", () => {
  if (!pendingRaw) run();
});
field.addEventListener("input", () => {
  pendingRaw = false;
  edited("Edited · run analysis");
});
$("download").onclick = () =>
  last && save("report.json", "application/json", JSON.stringify(last.report, null, 2));
$("exportExtra").onclick = () =>
  last && save("risk-budget.json", "application/json", JSON.stringify(last.extra, null, 2));
$("artifact").onclick = () => {
  const artifact = last?.report.artifact;
  if (artifact) save(artifact.name, artifact.type, artifact.content);
};
$("file").addEventListener("change", async () => {
  const file = $("file").files[0];
  if (!file) return;
  // Let the same file be selected again after an edit or rejection.
  $("file").value = "";
  edited("Reading file…");
  const id = revision;
  try {
    need(file.size <= 3000000, "File exceeds 3 MB");
    const bytes = await file.arrayBuffer();
    if (id !== revision) return;
    field.value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    run();
  } catch (error) {
    if (id === revision) clearResults("File rejected · " + error.message, true);
  }
});

// Build the overview from the same analysis that drives the downloadable report.
// Insert source values as text, even when a label happens to contain markup.
function drawOverview(data, report, extra) {
  const target = $("overview");
  target.replaceChildren();
  const { details, summary } = report;
  const number = (v) => Number(v.toPrecision(5)).toString();
  function item(parent, tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = String(text);
    parent.append(el);
    return el;
  }
  const heading = item(target, "div", "viewhead");
  function caption(name, note) {
    item(heading, "h3", "", name);
    item(heading, "span", "viewnote", note);
  }

  function paint(width, height, title) {
    const root = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    root.setAttribute("role", "img");
    root.setAttribute("aria-label", title);
    root.setAttribute("viewBox", [0, 0, width, height].join(" "));
    root.setAttribute("class", "plot");
    target.append(root);
    function shape(name, attrs, text) {
      const node = document.createElementNS(root.namespaceURI, name);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
      if (text !== undefined) node.textContent = String(text);
      root.append(node);
      return node;
    }
    function segment(x1, y1, x2, y2, color = "var(--edge)", width = 1, dash = "") {
      shape("line", {
        x1,
        y1,
        x2,
        y2,
        stroke: color,
        "stroke-width": width,
        ...(dash ? { "stroke-dasharray": dash } : {}),
      });
    }
    function label(x, y, text, anchor = "middle") {
      shape("text", { x, y, "text-anchor": anchor, fill: "var(--muted)" }, text);
    }
    return { shape, segment, label };
  }

  const points = details.curve;
  const x = (c) => 56 + 554 * c,
    y = (r) => 162 - 130 * r;
  caption("Attainable thresholds", "Risk ceiling · " + number(100 * details.max_risk) + "%");
  const { shape, segment, label } = paint(
    648,
    201,
    "Risk at each attainable coverage. A highlighted circle marks the selection.",
  );
  shape("rect", {
    x: 56,
    y: y(details.max_risk),
    width: 554,
    height: 130 * details.max_risk,
    fill: "var(--second)",
    opacity: 0.08,
  });
  for (const r of [0, 0.5, 1]) {
    segment(56, y(r), 610, y(r));
    label(46, y(r) + 4, 100 * r + "%", "end");
  }
  for (const c of [0, 0.25, 0.5, 0.75, 1]) label(x(c), 185, c * 100 + "%");
  segment(56, y(details.max_risk), 610, y(details.max_risk), "var(--second)", 1.6, "5 4");
  // A path keeps the number of DOM nodes fixed on long score lists.
  for (const [valid, color] of [
    [true, "var(--accent)"],
    [false, "var(--muted)"],
  ]) {
    const d = points
      .filter((p) => p.risk <= details.max_risk === valid)
      .map((p) => "M" + x(p.coverage).toFixed(2) + " " + y(p.risk).toFixed(2) + "h.01")
      .join("");
    if (d)
      shape("path", {
        d,
        stroke: color,
        "stroke-width": points.length > 200 ? 3 : 8,
        "stroke-linecap": "round",
        fill: "none",
      });
  }
  const pick = details.selected;
  if (pick)
    shape("circle", {
      cx: x(pick.coverage),
      cy: y(pick.risk),
      r: 8,
      fill: "var(--third)",
      stroke: "var(--paper)",
      "stroke-width": 2,
    });
  const key = item(target, "div", "legend");
  item(key, "span", "swatch", "Eligible");
  item(key, "span", "swatch second", "Risk ceiling");
  item(
    key,
    "span",
    "swatch warning",
    pick ? "Chosen · " + number(100 * pick.coverage) + "% coverage" : "No feasible threshold",
  );
}

$("openFile").addEventListener("click", () => $("file").click());
window.analyze = analyze;
setSample(samples.fixture, "fixture");
