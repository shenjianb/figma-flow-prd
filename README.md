# Flow PRD

把需求写成可编辑的 Figma 方案，交付一份能离线阅读的 HTML。**无需手动安装 Skill 或 Figma 插件。**

中文 · [English](README.en.md)　｜　[下载含 HTML 样例的 ZIP](https://github.com/shenjianb/figma-flow-prd/archive/refs/heads/main.zip)

把下面这段发给 Agent。已有需求和目标位置时，只发仓库地址并说明使用自动模式即可。

```text
使用 https://github.com/shenjianb/figma-flow-prd 的自动模式。
根据我提供的功能框架生成方案，返回 Figma 链接和验证过的离线 HTML。
目标位置：[Figma 链接]　原型：[可省略]　语言：[中文或其他语言]
```

Agent 按 [SKILL.md](SKILL.md) 执行，需能读取仓库、编辑目标 Figma 文件、运行 Node 22.4+ 和本地 Chrome、Edge 或 Chromium。首次连接可能需要授权。支持纯文字方案，多语言按语言分别交付。

### 01　一个模块

屏内数字对应右侧同号规则。没有原型时只排文字。

<img src="docs/aim-zh.png" width="720" alt="路线详情模块，距离和收藏分别指向规则 1 和 2">

### 02　整份方案

左侧记录更新，中间按序排列业务规则与交互，右侧美术条目可跳回对应模块。

![Figma 完整分区，包含更新日志、功能框架、基础功能与美术需求](docs/document-zh.png)

### 03　收到 HTML 的人

用浏览器打开即可查目录、搜索、缩放和点击内部链接，无需 Figma 账号。外部引用仍遵循原文件权限。

![离线 HTML 阅读界面](docs/zh-screens.png)

[Agent 执行说明](docs/agent.md) · [无原型与多语言](docs/format.md) · [可选手动工具](docs/manual.zh.md) · [维护与更新](docs/maintenance.md)
