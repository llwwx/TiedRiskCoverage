# TiedRiskCoverage

> Compare attainable coverage and selective risk without breaking score ties.

![Actual local browser screenshot](assets/demo.png)

[中文说明](README.zh-CN.md) · [Open index.html](index.html) · [Example A](examples/fixture.json) · [Example B](examples/variant.json)

## Quick start

Download this repository and open `index.html` with a modern browser. No server, build step, account, API key or GPU is needed. Open a local JSON file or paste/edit data, select the analysis control, then download the JSON report. If the operation produces a file (e.g. CSV, SVG or merged text), **Download artifact** saves it separately.

## Input contract

records [{confidence,correct}] with confidence [0,1]; select maximum risk with slider. Include entire equal-confidence groups at once, choose largest attainable coverage satisfying risk bound.

## Boundaries

Descriptive evaluation for supplied records, not a generalization guarantee or automatic threshold calibration. Does not compute AURC/AUGRC. See https://papers.neurips.cc/paper_files/paper/2024/hash/047c84ec50bd8ea29349b996fc64af4b-Abstract-Conference.html.

Data is synthetic in the examples. Everything runs locally, no network requests or persistent storage. JSON numbers use JavaScript number semantics.

## Development

Node.js 22+; no dependencies.

```sh
npm test
npm run build
```

The shipped HTML inlines `core.cjs` and the UI source; regenerate it after changes. `core.cjs` exposes the domain analyzer and render function for Node consumers. Contributions with reproducible counterexamples are welcome.

License: 0BSD.
