# Agent 自动模式 · Agent workflow

[中文首页](../README.md) · [English](../README.en.md) · [SKILL.md](../SKILL.md)

使用者只需将仓库链接交给已授权的 Agent 并提供需求。以下步骤由 Agent 执行。
The user supplies the repository URL and brief. The agent handles these steps.

### 1　准备 · Prepare

- 读取 [SKILL.md](../SKILL.md) 和 [数据格式](format.md)，按目标确认文件、页面、原型和范围。复用会话中已有的资料。只缺原型时继续写文字方案。没有业务需求时先确认目标，勿向任意文件写演示数据。
- Read the skill and schema. Resolve the target file, page and optional prototype from context. Never write sample content into a user's project. One spec per requested language.
- 在临时工作目录检出仓库并审阅脚本。无需安装 Skill、开发插件、npm 依赖或个人访问令牌。需要能执行 Figma Plugin API 的已授权连接、Node 22.4+ 和本地 Chromium、Chrome 或 Edge。浏览器不在标准路径时由 Agent 设置 BROWSER_PATH。默认正文使用 Noto Sans SC Regular 和 Bold，发布器内置导出字体。
- Check out and review the scripts in a temporary workspace. Use an authenticated Figma connection with Plugin API execution, Node 22.4+ and a local Chromium, Chrome or Edge. Set BROWSER_PATH for nonstandard installations. No desktop plugins, npm install or personal access token required. Use the bundled Noto Sans SC export font for the automatic path.

```sh
git clone --depth 1 https://github.com/shenjianb/figma-flow-prd.git
```

### 2　执行 · Run

**Codex**　加载当前宿主的 figma-use 和 figma-generate-design 指引。通过 create_session 获取当前文件的 sessionId，读取目标并按 [JSON 结构](format.md) 编写 data。以下适用于提供 tools.exec_command、tools.apply_patch 和 tools.mcp__codex_apps__figma_use_figma 的 JavaScript 工具环境，在仓库上一层运行。
Load the host's Figma guidance, create a file session, inspect the target and prepare data. Run in the JavaScript tool host from the parent of the checkout. The adapter expects the three tool methods listed above.

```js
const source = await tools.exec_command({
  cmd: 'node -e "process.stdout.write(require(\'fs\').readFileSync(\'figma-flow-prd/scripts/codex.js\'))"'
})
const deliver = eval(source.output) // reviewed adapter code only
const result = await deliver(tools, {
  fileKey, sessionId, pageId, data,
  runId: 'routes-v1-en', name: 'routes-en',
  onSection: receipt => text(receipt.sectionId)
})
text(result)
```

- `pageId` 为 PAGE 节点。生成器仅在该页空白处新建 Section。指定模板、已有目标、跨文件原型或需要自定义流程图时先按 Skill 用 Figma API 完成复制、定位与编辑，然后用 `sectionId` 直接导出。已有文档更新前遵守备份规范。
- `pageId` identifies a PAGE. Automatic creation uses free space on the right. For updates, specific positions or cross-file screens, use the Figma API to prepare the destination and any copies first, then pass the final `sectionId` for export. Preserve existing designs and follow the backup rules.
- `name` 使用字母、数字、连字符或下划线。每个版本与语言使用独立 `runId`。重试沿用相同值，避免重复生成。内容变更必须换新值或原位编辑。输出位于 `artifacts/`。需要阅读界面截图时设置 `savePreview: true`。图像默认 1 倍，可设 `scale: 2`。
- Choose a separate filename stem and run ID per version and language. Reuse that ID only for retries. The result includes an absolute HTML path and Figma URL. Set `savePreview: true` for a PNG or `scale: 2` for higher-resolution screens.

**其他 Agent · Other agents**　将宿主的 Figma 调用映射为 `useFigma(code, description)`，返回执行结果对象或原始 JSON 字符串。下例从仓库根目录运行。
Supply your host's authenticated Figma executor. Return its result object or raw JSON text, preserving large payloads outside model chat. Run from the checkout root.

```js
import flowPRD from './scripts/pipeline.js'
import { publish } from './scripts/export.mjs'
import { readFile } from 'node:fs/promises'
const result = await flowPRD({
  read: path => readFile(path, 'utf8'),
  useFigma, data, pageId, runId,
  onSection: ({sectionId}) => console.log(sectionId),
  publish: doc => publish(doc, 'spec.html')
})
```

### 3　核验与恢复 · Verify and recover

- 逐份检查 Figma 的顺序、指针、换行和链接。脚本调用 Section 发布器 0.16 的快照与组装代码，以隔离的无头浏览器禁用远程请求后检查 HTML 的目录、搜索、字体、图片数和内部链接。把实际文件及 Figma 链接交给用户，勿把项目数据推到公开仓库。
- Inspect Figma layout and marker alignment. The exporter runs the bundled 0.16 snapshot and assembly code, then checks navigation, search, fonts, image count and internal jumps with remote requests blocked. Deliver the actual HTML and Figma link. Never commit private work.
- 导出失败只重试导出。传入 `sectionId` 后跳过创建。在 Figma 修改完成后重新抓取。若已有完整快照，可执行 `node scripts/export.mjs snapshot.json spec.html`。交付后清理临时快照。
- Retry export with `sectionId` to skip creation. Re-capture after edits. For a complete local snapshot use the command above. Remove temporary snapshots after delivery.
- 缺少 Figma 写入连接、脚本环境或必要权限时说明具体限制，分别保留已完成的内容。链接本身不会授予权限。只读聊天环境无法完成自动写入。自定义正文需要匹配的授权字体，插件私有 HideTarget 跟随数据不能跨宿主读取，导出既有分区前核实定位。
- A URL cannot grant access. Explain missing capabilities and preserve completed work. Read-only chat cannot write a design. For custom fonts, confirm embedding rights and font availability. Verify existing HideTarget positions before exporting since private plugin bindings are host-specific.
