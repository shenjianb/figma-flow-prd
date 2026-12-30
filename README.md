# Flow PRD

**从功能框架到可编辑的 Figma 方案，再到一份离线 HTML。**

中文 · [English](README.en.md)　 /　[下载工具包](https://github.com/shenjianb/figma-flow-prd/archive/refs/heads/main.zip)　 /　[Agent 规范](SKILL.md)　 /　[样例](examples)

![山径示例，点击编号阅读对应规则](docs/zh-text.png)

### 先看成品

下载 ZIP 并解压，直接在浏览器打开 [中文图文版](examples/zh-screens.html)、[中文纯文字版](examples/zh-text.html)、[英文图文版](examples/en-screens.html) 或 [英文纯文字版](examples/en-text.html)。试着搜索「收藏」，再从「界面控件」点 👉 跳回「路线详情」。GitHub 源码页只展示文件内容。

### 一次安装

在 **Figma 桌面版 → Design 文件 → Plugins → Development → Import plugin from manifest** 依次导入下列目录中的 `manifest.json`。保留解压目录。插件本地运行，无需编译、API Key 或团队组件库。当前提供开发插件包，尚未上架 Community。

| 导入路径 | 作用 |
| --- | --- |
| [plugins/flow](plugins/flow) | Flow PRD · Layout + Aim，创建组件、示例或自己的 Section |
| [plugins/adaptive](plugins/adaptive) | Adaptive flow layout，调整间距、预览并排列砖块 |
| [plugins/aim](plugins/aim) | Annotate Aim，批量续号、瞄准与微调 |
| [plugins/publisher](plugins/publisher) | Section 发布器本地版 0.16，导出单文件 HTML |

Figma 需要能加载 **Noto Sans SC Regular 和 Bold**。发布器内置这款字体供导出使用。其他字体按面板提示导入有嵌入权限的 TTF / OTF。发布器面板及查看器工具栏为中文，文档内容可以使用其他语言。

### 1　建组件与写方案

在空白页运行 **Flow PRD → 组件模板**，每页创建一次。选择中文示例，点 **生成新分区**。同页默认字体的方案会复用刚建的砖块和标记组件。未创建模板时生成可编辑 Frame。需要自己的方案时，将下方提示词复制给 Agent，或直接粘贴 [JSON](examples/zh-screens.json) 到面板。每次生成都会新建分区。

<img src="docs/panel.png" width="235" alt="生成面板">　<img src="docs/kit.png" width="520" alt="原生砖块与标记主组件">

```text
请读取 https://github.com/shenjianb/figma-flow-prd/blob/main/SKILL.md 并执行。
功能框架：用户可收藏路线、查看收藏列表、移除收藏。仅本人可见，重复收藏只保留一份。
目标位置：[Figma 页面或分区链接]
语言：简体中文、英语，每种语言一个 Section
原型：暂无（有图时替换为 Frame 链接）
规则参考：无（可选）
先写业务闭环，再写前端规则与美术索引。核对序号、跳转和标注。
有 Figma 编辑权限时写入并返回链接，否则按 examples/zh-text.json 给我可直接导入的 JSON。
```

**没有原型也能开始。** 选择纯文字示例，或在相应模块省去 `screens`。保留文字规则和美术跳转，后续可逐模块补图。[字段与语言设置](docs/format.md)

![无原型时的规则排列](docs/text-zh.png)

### 2　瀑布排列

选中「瀑布容器(FlowLayout)」，运行 **Adaptive flow layout → Arrange**。推荐水平、垂直间距 60，四边 20，开启 Auto height。长规则优先将原型纵排，短规则用单层 Horizontal + Wrap。按标题「序号」从上到下、同排从左到右读。改稿后在 Flow PRD 里选中整个生成的 Section 再点 **Adaptive Flow Layout**，同步外框高度。

![图文混排与紧凑排列](docs/flow-zh.png)

### 3　数字标记

在「原型」Frame 内选中控件，运行 **Annotate Aim → Create + aim**。已有标记时同时选中标记和一个目标，点击 **Point to target**。拖动标记可以避开文案。箭头在原生 SlotRotate 内旋转，数字保持正向。每砖从 1 开始，调整后核对同号规则。

![标记 1 对应距离，标记 2 对应收藏](docs/aim-zh.png)

### 4　离线发布

选中一个 **Section**，运行 **Section 发布器（本地版）→ 导出 HTML**。检查预览、字体和警告。未自动下载时点保存图标。交付前断网打开，核对目录、搜索与内部跳转。跨文件链接仍需网络和原文件访问权限。

<img src="docs/publish-zh.png" width="210" alt="发布器选项与导出统计">　<img src="docs/zh-screens.png" width="580" alt="离线 HTML 实际显示">

### 安装 Skill 与更新

支持读取 GitHub 的 Agent 可直接使用上面的提示词。直接写入需要 Figma 连接及目标编辑权。Codex 用户可在 PowerShell 或 macOS / Linux 终端运行以下命令。目录已存在时先保留本地改动，只有 Git 克隆目录适用第二条命令。

```sh
git clone https://github.com/shenjianb/figma-flow-prd.git "$HOME/.codex/skills/figma-flow-prd"
git -C "$HOME/.codex/skills/figma-flow-prd" pull --ff-only
```

新会话中使用 `$figma-flow-prd`。若希望插件跟随更新，首次从克隆目录导入四个清单，更新后重新运行插件。ZIP 用户重新下载并从新目录导入。[开发与发布](docs/maintenance.md)
