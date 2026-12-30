<div align="center">

<img src="assets/banner.svg" width="100%" alt="TiedRiskCoverage · Equal scores travel together.">

**English** · [简体中文](README.zh-CN.md) · [Download ZIP](https://github.com/llwwx/TiedRiskCoverage/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/TiedRiskCoverage/actions/workflows/ci.yml) · [Issues](https://github.com/llwwx/TiedRiskCoverage/issues)

**Choose a confidence threshold under a risk limit without splitting tied scores. Inspect the next attainable coverage step.**

</div>

> **One-minute demo** · [Download and extract the ZIP](https://github.com/llwwx/TiedRiskCoverage/archive/refs/heads/main.zip), open [index.html](index.html) and select **Example A · Two tied scores**. Everything runs offline.
>
> Choose a confidence threshold for triage. At a 20% risk cap, Example A accepts **2 of 6**. Move the slider to 25% and both records scored 0.8 enter together, raising coverage to 4 of 6.

Risk is empirical on the supplied labeled records. A new population may behave differently. [See the input](examples/fixture.json) · [Check the result](examples/risk-budget.json)

<a href="assets/demo.png"><img src="assets/demo.png" alt="Two of six records fit the risk budget at a threshold of 0.95." width="100%"></a>

<div align="center">

[Why it helps](#why-it-helps) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Input and output](#input-and-output) · [Limits](#limits) · [Development](#development) · [License](#license)

</div>

## Why it helps

A classifier gives two examples exactly the same confidence. Letting the correct example through first would make the operating point look better than any score threshold can achieve.

- Sorting tied rows by their input order changes an ordinary prefix curve.
- Stopping at the first violation misses later feasible points.
- Dividing errors by all records understates the error rate among accepted cases.

<img src="assets/concept.svg" alt="At 0.80 both records enter. Risk rises to 1/4, above the 0.20 cap." width="960">

## Quick start

1. [Download and extract the ZIP](https://github.com/llwwx/TiedRiskCoverage/archive/refs/heads/main.zip). Open [index.html](index.html) **from the extracted folder**. The single page runs offline without Node.js, an account or a server.
2. At **Maximum selective risk** `0.2`, **Example A** selects `0.95`. Raise the cap to `0.25` to accept four records. In **Example B** the cap of `0.2` gives no feasible threshold.
3. Use **Open JSON** or edit the JSON directly, then click **Analyze**. **Download report** saves `report.json`.

**Reading the view** · Each dot is an attainable cutoff. The next dot brings in both records at 0.80 together. The gap between dots is a choice you cannot make.

[Example A](examples/fixture.json) · [Example B](examples/variant.json) · [Browser screenshot](assets/demo.png)

<img src="assets/demo.svg" alt="Node.js · fixture.json · Accepted at risk cap 0.2" width="960">

### What buys more coverage?

On **Example A**, click **Save risk-budget.json** for the [separate diagnostic file](examples/risk-budget.json). **Download report** still exports the original v1 report.

The budget scan checks every larger attainable prefix, since risk can decrease again after an error. It returns the smallest required risk, breaking ties by greater coverage. `extra_risk` is the increase over your cap. A `null` next step means full coverage. Large curves thin the markers while retaining all thresholds in the line and JSON.

From the project root with Node.js 22 or newer, check `next.risk` for Example A using `riskBudget`. Expected output is `0.25`.

```sh
node -p "require('./core.cjs').riskBudget(require('./examples/fixture.json'), 0.2).next.risk"
```

## How it works

Group equal numeric scores and accumulate groups in descending order. With `a` accepted records, `e` errors and `N` records, coverage is `a/N`, selective risk is `e/a` and generalized risk is `e/N`.

Scan all attainable points for the largest coverage satisfying `risk ≤ cap`. Connecting lines are a reading aid. Only the observed thresholds are candidates.

Run the following from the repository root using Node.js 22 or newer.

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), 0.2).summary)"
```

A small CI check for Example A can use the same analyzer. Save this as `check.cjs` in the repository root and run `node check.cjs`. The condition is specific to this example.

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, 0.2);
console.log(r.summary);
if (r.details.selected?.threshold !== 0.95 || r.details.selected.accepted !== 2) process.exitCode = 1;
```

## Input and output

| Field | Contract |
| --- | --- |
| `records` | 1–100,000 observations. Each entry requires both fields below. |
| `confidence` | Finite number from 0 to 1. Exact equality defines ties. |
| `correct` | Boolean indicating whether this prediction is correct. |

**Maximum selective risk** · 0–1 (slider step 0.05). The browser starts at `0.2`. The API default is `0.2`.

Example A is a complete input object. Pass the control value as the second argument to `analyze`.

```json
{
  "records": [
    {
      "confidence": 0.98,
      "correct": true
    },
    {
      "confidence": 0.95,
      "correct": true
    },
    {
      "confidence": 0.8,
      "correct": false
    },
    {
      "confidence": 0.8,
      "correct": true
    },
    {
      "confidence": 0.5,
      "correct": true
    },
    {
      "confidence": 0.5,
      "correct": false
    }
  ]
}
```

The [expected report](examples/fixture.report.json) uses `schema_version: 1` and contains `summary`, `details` and `artifact`. `details.curve` includes every attainable point. If none qualifies then `details.selected` and `summary.selected_risk` are `null` and feasible coverage is 0. The browser table previews 40 thresholds. This tool exports the report only (`artifact: null`).

## Limits

Results describe the supplied observations. They provide no guarantee on future risk and do not calibrate scores or compute AURC or AUGRC.

The examples are synthetic. Files opened in the browser are limited to 3,000,000 bytes. Data stays in the tab until you save a report. Reports may contain your input values. Use distinct JSON keys and finite numbers. The editor uses JavaScript `JSON.parse` and duplicate keys keep the last value.

Related reading · [NeurIPS 2024](https://papers.neurips.cc/paper_files/paper/2024/hash/047c84ec50bd8ea29349b996fc64af4b-Abstract-Conference.html).

## Development

<img src="assets/badges.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) covers Node.js 22 and 24 on Linux, Windows and macOS. No packages are required.

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

Edit [core.cjs](core.cjs) or [src](src/) and rebuild before committing [index.html](index.html). The diff check detects a stale generated page on a clean checkout. Include a minimal synthetic example in a bug report.

[Tests](tests/) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

[0BSD](LICENSE)
