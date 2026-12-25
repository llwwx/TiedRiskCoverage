<div align="center">

<img src="assets/banner.zh-CN.svg" alt="TiedRiskCoverage · 按完整并列组选择置信度阈值。" width="960">

**按完整并列组选择置信度阈值。**

<img src="assets/badges.zh-CN.svg" alt="Node.js 22+ · 0BSD">

[English](README.md) · **简体中文** · [下载 ZIP](https://github.com/llwwx/TiedRiskCoverage/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/TiedRiskCoverage/actions/workflows/ci.yml) · [反馈问题](https://github.com/llwwx/TiedRiskCoverage/issues)

[使用场景](#使用场景) · [快速开始](#快速开始) · [计算方法](#计算方法) · [输入与输出](#输入与输出) · [适用边界](#适用边界) · [开发验证](#开发验证) · [许可](#许可)

</div>

## 使用场景

两个样本的置信度完全相同。如果先放行其中正确的一条，就会得到真实阈值无法达到的漂亮结果。

- 普通前缀曲线会随同分样本的输入顺序变化。
- 遇到首次超限就停止，会错过后续重新可行的阈值。
- 用全部样本作分母会低估已接收样本中的错误率。

<img src="assets/concept.zh-CN.svg" alt="阈值降到 0.80 时两条记录同时纳入，风险升至 1/4，超过 0.20 上限。" width="960">

## 快速开始

1. [下载并解压 ZIP](https://github.com/llwwx/TiedRiskCoverage/archive/refs/heads/main.zip)，在解压目录内双击 [index.html](index.html)。页面可独立离线运行，无需安装 Node.js、注册账号或启动服务器。
2. **Maximum selective risk** 设为 `0.2` 时，**Example A** 选择阈值 `0.95`。上限升至 `0.25` 后可接收四条记录。**Example B** 在上限 `0.2` 时没有可行阈值。
3. 用 **Open local JSON** 载入本地 JSON，也可直接修改输入框。点击 **Analyze**，再用 **Download report** 保存 `report.json`。

[示例 A](examples/fixture.json) · [示例 B](examples/variant.json) · [浏览器截图](assets/demo.png)

<img src="assets/demo.zh-CN.svg" alt="Node.js · fixture.json · 风险上限 0.2 时的接收数" width="960">

## 计算方法

将完全相同的数值分为一组，按分数降序逐组累加。设接收数为 `a`、错误数为 `e`、总记录数为 `N`，覆盖率为 `a/N`，选择性风险为 `e/a`，广义风险为 `e/N`。

遍历全部可达点，找出满足 `risk ≤ cap` 的最大覆盖率。连线仅用于辅助阅读，候选阈值只取观测到的分数。

在仓库根目录使用 Node.js 22 或以上版本运行以下命令。

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), 0.2).summary)"
```

可把以下代码保存为仓库根目录的 `check.cjs`，运行 `node check.cjs` 接入 CI。断言针对示例 A，换数据时应相应调整。

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, 0.2);
console.log(r.summary);
if (r.details.selected?.threshold !== 0.95 || r.details.selected.accepted !== 2) process.exitCode = 1;
```

## 输入与输出

| 字段 | 约束 |
| --- | --- |
| `records` | 1–100,000 条观测记录，每条均须包含下述字段。 |
| `confidence` | 0 到 1 的有限数值，数值完全相同时视为并列。 |
| `correct` | 表示预测是否正确的布尔值。 |

**Maximum selective risk** · 0–1 (滑块步长 0.05). 网页初始值为 `0.2`，API 默认值为 `0.2`。

示例 A 是完整的输入对象。调用 `analyze` 时把控件值作为第二个参数传入。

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

[预期报告](examples/fixture.report.json) 的版本为 `schema_version: 1`，包含 `summary`、`details` 和 `artifact`。`details.curve` 收录所有可达点。没有可行点时，`details.selected` 和 `summary.selected_risk` 为 `null`，可行覆盖率为 0。浏览器表格预览前 40 个阈值。此工具只导出报告，`artifact` 为 `null`。

## 适用边界

结果描述当前样本上的观测风险，无法保证未来风险。工具不校准分数，也不计算 AURC 或 AUGRC。

示例使用合成数据。浏览器打开的文件上限为 3,000,000 字节。输入在当前标签页内处理，导出的报告可能包含输入值。请使用唯一的 JSON 键和有限数值。编辑器使用 JavaScript 的 `JSON.parse`，重复键只保留最后一个值。

延伸阅读 · [NeurIPS 2024](https://papers.neurips.cc/paper_files/paper/2024/hash/047c84ec50bd8ea29349b996fc64af4b-Abstract-Conference.html).

## 开发验证

[CI](.github/workflows/ci.yml) 覆盖 Linux、Windows、macOS 及 Node.js 22、24，无需安装第三方包。

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

修改 [core.cjs](core.cjs) 或 [src](src/) 后，重新生成并一同提交 [index.html](index.html)。在干净的检出目录运行上述检查，可发现生成页与源码不同步的问题。反馈问题时请附最小合成示例。

[测试](tests/) · [贡献指南](CONTRIBUTING.md) · [更新记录](CHANGELOG.md)

## 许可

[0BSD](LICENSE)
