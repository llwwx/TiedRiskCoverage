<div align="center">

<img src="assets/banner.zh-CN.svg" width="100%" alt="TiedRiskCoverage · 相同的分数，一起取舍。">

[English](README.md) · **简体中文** · [下载 ZIP](https://github.com/llwwx/TiedRiskCoverage/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/TiedRiskCoverage/actions/workflows/ci.yml) · [反馈问题](https://github.com/llwwx/TiedRiskCoverage/issues)

**在不拆分同分样本的前提下选择风险阈值，查看多接收一批样本需要承担的风险。**

</div>

> **1 分钟上手** · [下载并解压](https://github.com/llwwx/TiedRiskCoverage/archive/refs/heads/main.zip)，双击 [index.html](index.html)，选择 **Example A · Two tied scores**。全程离线。
>
> 为人工复核设置置信度阈值。示例 A 在风险上限 20% 时接受 **6 条中的 2 条**。滑到 25% 后，两条得分为 0.8 的记录一起进入，覆盖数变为 4 条。

风险取自输入的带标签样本，不保证新群体上的表现。 [查看输入](examples/fixture.json) · [核对结果](examples/risk-budget.json)

<a href="assets/demo.png"><img src="assets/demo.png" alt="阈值为 0.95 时，6 条记录中有 2 条满足风险预算。" width="100%"></a>

<div align="center">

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
3. 用 **Open JSON** 载入本地 JSON，也可直接修改输入框。点击 **Analyze**，再用 **Download report** 保存 `report.json`。

**读图提示** · 每个点都是实际可选的阈值。移到下一个点时，两条 0.80 分的记录会同时进入，无法只取其中一条。

[示例 A](examples/fixture.json) · [示例 B](examples/variant.json) · [浏览器截图](assets/demo.png)

<img src="assets/demo.zh-CN.svg" alt="Node.js · fixture.json · 风险上限 0.2 时的接收数" width="960">

### 再提高覆盖率需要多少风险预算

在 **Example A** 下点击 **Save risk-budget.json**，即可单独下载[示例明细](examples/risk-budget.json)。**Download report** 仍导出原版 v1 报告。

一次错误后，后续样本可能使风险再次下降。工具检查所有覆盖更大的可达前缀，找出所需的最低风险，并列时选覆盖更大者。`extra_risk` 是相对当前上限需增加的量。`next` 为 `null` 表示已经全覆盖。大曲线只抽稀圆点，折线和 JSON 保留全部阈值。

用 Node.js 22 或更高版本在仓库根目录调用 `riskBudget`，核对示例 A 的 `next.risk`，预期输出 `0.25`。

```sh
node -p "require('./core.cjs').riskBudget(require('./examples/fixture.json'), 0.2).next.risk"
```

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

<img src="assets/badges.zh-CN.svg" alt="Node.js 22+ · 0BSD">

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
