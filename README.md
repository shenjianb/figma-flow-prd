# Flow PRD

把需求写成可编辑的 Figma 方案，自动生成可点击的原型和离线 HTML。**无需手动安装 Skill 或 Figma 插件。**

首版完成后即可演示。以后让 Agent 修改方案时，[交互原型](docs/prototype.md) 会一起更新，保留原来的演示入口。手动编辑画布后，在下次运行 Skill 时同步。

中文 · [English](README.en.md)　｜　[下载图文版 HTML](https://github.com/shenjianb/figma-flow-prd/raw/refs/heads/main/examples/zh-screens.html) · [纯文字版](https://github.com/shenjianb/figma-flow-prd/raw/refs/heads/main/examples/zh-text.html) · [完整 ZIP](https://github.com/shenjianb/figma-flow-prd/archive/refs/heads/main.zip)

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

以「山径」的路线收藏为例。中间的 **9 块纯文字规则和 9 块带原型的说明** 交替向下排列。顺着第 13 到 16 块读，可以看到移除范围、确认弹窗、撤销规则和最终反馈。左侧是更新日志，右侧是 3 组美术索引。

![山径路线收藏全貌，18 个规则模块按内容高度交错向下延展](docs/document-zh.png)

### 03　收到 HTML 的人

下载后用浏览器打开，试着搜索「撤销」，或从右侧美术索引跳到「移除反馈」。支持目录、缩放和返回上一处。外部引用仍遵循原文件权限。

![离线 HTML 阅读界面](docs/zh-screens.png)

[Agent 执行说明](docs/agent.md) · [无原型与多语言](docs/format.md) · [可选手动工具](docs/manual.zh.md) · [维护与更新](docs/maintenance.md)
