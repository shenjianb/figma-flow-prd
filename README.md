# Flow PRD

把需求写成可编辑的 Figma 方案，自动生成可点击的原型和离线 HTML。**无需手动安装 Skill 或 Figma 插件。**

首版完成后即可演示。以后让 Agent 修改方案时，[交互原型](docs/prototype.md) 会一起更新，保留原来的演示入口。手动编辑画布后，在下次运行 Skill 时同步。

中文 · [English](README.en.md)　｜　[下载含 HTML 样例的 ZIP](https://github.com/shenjianb/figma-flow-prd/archive/refs/heads/main.zip)

**一键体验**　把「体验 https://github.com/shenjianb/figma-flow-prd 」发给 Agent。有已授权的演示文件时会新建独立页面，否则用随包快照生成离线样例。

**正式使用**

```text
使用 https://github.com/shenjianb/figma-flow-prd 的自动模式。
根据我提供的功能框架生成方案，返回 Figma 方案链接、原型演示入口和验证过的离线 HTML。
目标位置：[Figma 链接]　原型：[可省略]　语言：[中文或其他语言]
```

Agent 按 [SKILL.md](SKILL.md) 执行，需能读取仓库、编辑目标 Figma 文件、运行 Node 22.4+ 和本地 Chrome、Edge 或 Chromium。启动前自动检查环境，缺少导出字体时使用内置字体。首次连接可能需要授权。

### 01　一个模块

屏内数字对应右侧同号规则。无原型时按行业配色生成示意图，也可以指定纯文字。

<img src="docs/aim-zh.png" width="810" alt="路线详情模块，距离和收藏分别指向规则 1 和 2">

### 02　整份方案

左侧记录更新，中间按序排列业务规则与交互，右侧美术条目可跳回对应模块。

![Figma 完整分区，包含更新日志、功能框架、基础功能与美术需求](docs/document-zh.png)

### 03　收到 HTML 的人

用浏览器打开即可查目录、搜索、缩放和点击内部链接，无需 Figma 账号。外部引用仍遵循原文件权限。

![离线 HTML 阅读界面](docs/zh-screens.png)

[Agent 执行说明](docs/agent.md) · [无原型与多语言](docs/format.md) · [可选手动工具](docs/manual.zh.md) · [维护与更新](docs/maintenance.md)
