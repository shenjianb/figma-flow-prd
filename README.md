**中文** · [English](README.en.md)　｜　[下载输出成品 ZIP](https://github.com/shenjianb/figma-flow-prd/raw/refs/heads/main/examples/flow-prd-output.zip)

![Flow PRD](docs/flow-prd.svg)

把需求写成可编辑的 Figma 方案，自动生成可点击的原型和离线 HTML。**无需手动安装 Skill 或 Figma 插件。**

首版完成后即可演示。以后让 Agent 修改方案时，[交互原型](docs/prototype.md) 会一起更新，保留原来的演示入口。手动编辑画布后，在下次运行 Skill 时同步。

**V2.0 · 同一份 HTML，两种读法**　默认「人看」保留原画布。点右上角「AI 看」，选择全文或一个模块，再点「复制 JSON」或「下载」。无需重新导出，也不需要连接 AI 服务。

砖块在同一 Figma 文件内以节点 ID 标识，改名和重排不改变 ID。Agent 可以只读相关模块、检查依赖、原位修改，并[比较两个版本](docs/v2.md)。例如选择「提交与去重」，示例只提供 7 个相关模块，完整文档有 21 个。

### 这种文档怎么读

一块砖讲清一个模块。先看业务规则，再看界面如何响应。短规则和带图说明按编号交错排列，内容增加时保持栏宽，向下延展。美术索引直接跳到对应的交互说明。

**适用场景**　适合有多个页面状态、需要产品和研发一起评审的功能，例如收藏与撤销、预约改期、上传失败重试。接口字段、数据库结构和复杂算法建议另附技术文档。

**自评 8.5 / 10**　以这份路线收藏示例为准，四项等权，属于作者自评。

| 维度 | 评分 | 依据 |
| --- | ---: | --- |
| 可读性 | 9 | 看图按编号找到规则，长文可从目录直达 |
| 简洁性 | 9 | 共用规则只写一次，美术需求用链接引用 |
| 技术逻辑 | 8 | 区分写入结果与界面反馈，接口契约仍需补充 |
| 维护成本 | 8 | 可按模块修改，跨页面分支仍需复核 |

### 使用条件

| 你要做什么 | 需要什么 |
| --- | --- |
| 阅读下载的 HTML | 浏览器即可，无需 Figma 账号 |
| 生成方案和原型 | Agent 能读取仓库，已授权 Figma MCP，能执行 Figma Plugin API 并写入目标设计文件。使用参考稿还需相应读取权限 |
| 自动导出并验证 HTML | Agent 能运行本地命令，有 Node.js 22.4+ 和 Chrome、Edge 或 Chromium |

**一键体验**　把「体验 https://github.com/shenjianb/figma-flow-prd 」发给 Agent。有已授权的演示文件时会新建独立页面，否则用随包快照生成离线样例。

**正式使用**

```text
使用 https://github.com/shenjianb/figma-flow-prd 的自动模式。
根据我提供的功能框架生成方案，返回 Figma 方案链接、原型演示入口和验证过的离线 HTML。
目标位置：[Figma 链接]　原型：[可省略]　语言：[中文或其他语言]
```

Agent 按 [SKILL.md](SKILL.md) 执行，启动前自动检查环境。首次连接时，按提示授权 Figma。

### 01　一个模块

屏内数字对应右侧同号规则。无原型时按行业配色生成示意图，也可以指定纯文字。

<img src="docs/aim-zh.png" width="810" alt="路线详情模块，距离和收藏分别指向规则 1 和 2">

### 02　整份方案

用 12 个模块讲清路线收藏、失败重试、移除与撤销。点击全貌图可放大查看。

<p align="center"><a href="docs/document-zh.png"><img src="docs/document-zh.png" width="540" alt="山径 · 路线收藏方案全貌，12 个模块"></a></p>

### 03　收到 HTML 的人

「AI 看」提供结构化规则、来源 ID、依赖和反向引用。复制前可检查范围，文件不会自动上传。旧版 HTML 需重新导出一次。

下载后用浏览器打开，试着搜索「撤销」，或从右侧美术索引跳到「移除反馈」。支持目录、缩放和返回上一处。外部引用仍遵循原文件权限。

![离线 HTML 阅读界面](docs/zh-screens.png)

### 04　生成后的手动调整

改顺序、补标注、重新发 HTML，直接在 Figma 桌面端完成。这三步在本地运行，无需调用 Agent，也不消耗模型 Token。

![操作示意，按序号重排砖块、指向收藏按钮、导出 HTML](docs/manual-zh.svg)

**[下载三个插件的合集 ZIP](https://github.com/shenjianb/figma-flow-prd/archive/refs/heads/main.zip)**　解压并保留文件夹。打开有编辑权限的 Figma Design 文件，选择 **Plugins → Development → Import plugin from manifest**，按需导入下表目录中的 `manifest.json`。每个插件导入一次，以后从 **Plugins → Development** 运行。

| 要做什么 | 插件与安装目录 | 操作 |
| --- | --- | --- |
| 调顺序 | [Adaptive Flow Layout](plugins/adaptive) · `plugins/adaptive` | 只改「序号」文本，保持从 1 连续编号。选「瀑布容器(FlowLayout)」，开启 **Auto height**，点 **Arrange**。 |
| 补标注 | [Annotate Aim](plugins/aim) · `plugins/aim` | 选「原型」内的控件，点 **Create + aim**。重指向时同时选标记和目标，点 **Point to target**，核对右栏编号。 |
| 发新版 | [Section 发布器 0.16](plugins/publisher) · `plugins/publisher` | 选整份方案的 **Section**，点 **导出 HTML**。未自动下载时点保存图标，用浏览器打开新文件，检查目录和跳转。 |

旧 HTML 不会自动更新。手动调整后若内容超出 Section，先扩高外框，再导出。[查看图文步骤](docs/manual.zh.md)

[Agent 执行说明](docs/agent.md) · [无原型与多语言](docs/format.md) · [可选手动工具](docs/manual.zh.md) · [维护与更新](docs/maintenance.md)
