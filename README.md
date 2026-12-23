# figma-flow-prd

用功能框架和原型在 Figma 中生成或更新可编辑的中文产品策划文档。按 FlowLayout 组织后端规则、前端交互和美术需求，复用原型 Frame，以数字指针对应规则，并用节点链接串起相关内容。

## 通过链接使用

把下方提示词发给能读取 GitHub 的 Agent，填写功能框架、原型链接和 Figma 目标位置。单次使用时，Agent 可以直接读取 [SKILL.md](SKILL.md)。

直接写入 Figma 需要 Agent 具备 Figma Design 的读取及写入工具，并且连接的账号具备读取原型和编辑目标文件的权限。GitHub 仓库公开，Figma 文件仍按各自权限共享。

## 可直接复制给 Agent 的提示词

```text
请读取 https://github.com/shenjianb/figma-flow-prd/blob/main/SKILL.md，
按其中的规范直接在 Figma 生成或更新策划文档。

功能框架：填写文字或附图
原型链接：填写 Figma URL
目标位置：填写 Figma 文件、页面或分区 URL
规则参考链接（可选）：填写需要引用的规则 URL

按目标位置的组件和布局完成文档，检查编号、标注与跳转。
涉及删除功能或重大逻辑调整时，先在 Figma 备份原型和方案，再改原位置。
完成后提供 Figma 文档直达链接。
```

## 安装到 Codex

首次安装时，将仓库克隆到 Codex 的个人技能目录。以下命令适用于默认目录。若已存在同名 Skill，可以继续用链接调用，或先迁移已有目录再克隆。

**Windows PowerShell**

```powershell
git clone https://github.com/shenjianb/figma-flow-prd.git "$HOME/.codex/skills/figma-flow-prd"
```

**macOS / Linux**

```bash
git clone https://github.com/shenjianb/figma-flow-prd.git ~/.codex/skills/figma-flow-prd
```

安装后，在 Codex 中输入 `$figma-flow-prd` 并提供三项资料。如果当前会话尚未识别新 Skill，请重新打开 Codex 或开启新会话。

## 同步更新

在本地克隆的 Skill 目录运行以下命令。建议先提交或暂存自己的本地改动。

```bash
git pull --ff-only
```

维护者在仓库中提交并推送更新后，其他设备可用同一命令同步。通过链接使用时，`main` 上的 [SKILL.md](SKILL.md) 始终指向该分支的当前版本。
