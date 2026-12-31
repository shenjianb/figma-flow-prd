# Agent 自动模式 · Agent workflow

V2.0 · [按模块读取、更新、比较与交付 JSON · Read, patch and compare modules](v2.md)。每次修改默认先读模块索引，按稳定 ID 局部更新。Read the index before editing and patch only the affected IDs.

[中文首页](../README.md) · [English](../README.en.md) · [SKILL.md](../SKILL.md)

使用者只需将仓库链接交给已授权的 Agent 并提供需求。以下步骤由 Agent 执行。
The user supplies the repository URL and brief. The agent handles these steps.

### 1　体验与检测 · Try it and check the environment

只收到体验请求且没有授权的演示文件时，运行第一条命令。它用随包的真实 Figma 快照重新生成 HTML 和截图，不写入设计文件。可加 `--en` 或 `--text`。第二条命令单独诊断本地环境。运行这些命令前先按下节检出仓库，进入仓库根目录。

From the checkout root, use the first command to try the offline workflow without Figma access. It renders an HTML file and screenshot from a bundled snapshot. Add `--en` or `--text` as needed. The second command checks the local execution environment.

```sh
node scripts/flow.mjs demo
node scripts/flow.mjs doctor
```

本地预检会启动隔离的浏览器，检查 Node、发布器与字体资源。优先使用 BROWSER_PATH，再查常见安装位置、Chromium 缓存和 PATH。实际 Figma 权限只能通过授权连接验证。生成时核对文件类型、可用字体与目标页面，写入前在现有目标页创建并删除临时探测节点。无法启动浏览器时报告具体原因，体验任务可返回 examples 里的预生成文件，注明本机未复验。

Local preflight launches an isolated browser and checks Node, publisher resources and fonts. The live call checks Figma Design, fonts and access to the page. It tests writes with a transient frame on existing destination pages. Offline checks cannot certify Figma permissions. If no browser can run, an agent may share an existing example as a preview and disclose that it was not reverified.

### 2　准备 · Prepare

- 读取 [SKILL.md](../SKILL.md)、[数据格式](format.md) 和 [原型同步流程](prototype.md)。复用会话资料。缺少参考图时按行业配色生成前端示意。方案完成后生成可交互原型，修订时同步原有原型。勿向任意文件写演示数据。
- Follow the [prototype workflow](prototype.md) after writing the spec and before exporting. Generate missing UI from the brief, then create or update the native interactions on every revision.
- Read the skill and schema. Resolve the target file, page and optional prototype from context. Never write sample content into a user's project. One spec per requested language.
- 在临时工作目录检出仓库并审阅脚本。无需安装 Skill、开发插件、npm 依赖或个人访问令牌。需要能执行 Figma Plugin API 的已授权连接、Node 22.4+ 和本地 Chromium、Chrome 或 Edge。浏览器不在标准路径时由 Agent 设置 BROWSER_PATH。默认正文使用 Noto Sans SC Regular 和 Bold，发布器内置导出字体。
- Check out and review the scripts in a temporary workspace. Use an authenticated Figma connection with Plugin API execution, Node 22.4+ and a local Chromium, Chrome or Edge. Set BROWSER_PATH for nonstandard installations. No desktop plugins, npm install or personal access token required. Use the bundled Noto Sans SC export font for the automatic path.

```sh
git clone --depth 1 https://github.com/shenjianb/figma-flow-prd.git
```

### 3　通用命令行 · Portable agent CLI

支持能执行命令、读写文件和调用 Figma Plugin API 的 Agent。以下文件传递均由 Agent 完成。演示和正式任务选一条启动命令。只对已经授权的 Figma 文件使用实时演示，它创建独立页面与组件。

Agents with terminal, file and Figma Plugin API access can relay requests without writing a custom adapter. Use one start command. A live demo creates a new page in an explicitly authorized Design file.

```sh
node scripts/flow.mjs demo --live
node scripts/flow.mjs start request.json artifacts/run-1
```

新建任务的 request.json 形如 `{"pageId":"0:1","runId":"project-v1-zh","data":{...}}`。将 data 替换为完整 [方案对象](format.md)。只导出已有方案时使用 `{"sectionId":"123:456"}`。工作目录保持私有。

Use the target PAGE ID and a complete document object in data, or supply a sectionId alone for an existing document. Keep the job directory private.

1. 收到 `status=figma` 后读取返回的 request 路径，将完整 JS 交给当前宿主的 Figma 执行工具。始终使用同一目标文件和会话。For each Figma step, send the exact request.js contents to the host Figma executor in the authorized file and session.
2. 将完整 JSON 结果保存到 reply 路径，运行 `node scripts/flow.mjs next <directory>`。演示默认目录为 artifacts/live-demo。Save the raw JSON response or MCP content envelope to reply.json and run next with the reported directory. Preserve all payload bytes outside the model context.
3. 重复直到 `status=done`。交付 document.html 和 Figma 分区链接。若工具截断大段响应，需使用可回传原文的连接。Repeat until done. Return the file and Figma link. Do not restart creation on a failed export. Interrupted jobs retain local state for resumption. After success the CLI clears intermediate responses.

### 4　直接调用 · Direct integration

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

Codex 体验模式使用 `deliver(tools, {demo:true, fileKey, sessionId, name:'demo', runId:'demo-1'})`，不传 pageId 或 data。没有已授权文件时使用 `deliver(tools, {demo:true})`。Use a distinct runId for a new live demo. Without a file key the adapter runs the offline preview.

**其他 Agent · Other agents**　也可将宿主的 Figma 调用映射为 `useFigma(code, description)`，返回执行结果对象或原始 JSON 字符串。下例从仓库根目录运行。
Supply your host's authenticated Figma executor. Return its result object or raw JSON text, preserving large payloads outside model chat. Run from the checkout root.

```js
import flowPRD from './scripts/pipeline.js'
import { doctor, publish } from './scripts/export.mjs'
import { readFile } from 'node:fs/promises'
await doctor()
const result = await flowPRD({
  read: path => readFile(path, 'utf8'),
  useFigma, data, pageId, runId,
  onSection: ({sectionId}) => console.log(sectionId),
  publish: doc => publish(doc, 'spec.html')
})
```

### 5　核验与恢复 · Verify and recover

检查 `designFont` 和 `fontFallbacks`。设计端缺失字体时尝试其他可用 Regular/Bold 字体对。导出端缺失字体时以内置 Noto Sans SC 的子集替代，原设计不受影响。向用户说明替换，并检查字形和换行。

Report any design or export substitutions. The HTML exporter aliases missing families to an embedded Noto Sans SC subset. This preserves the original design but cannot guarantee identical glyph metrics or coverage of every script.

- 逐份检查 Figma 的顺序、指针、换行和链接。脚本调用 Section 发布器 0.16 的快照与组装代码，以隔离的无头浏览器禁用远程请求后检查 HTML 的目录、搜索、字体、图片数和内部链接。把实际文件及 Figma 链接交给用户，勿把项目数据推到公开仓库。
- Inspect Figma layout and marker alignment. The exporter runs the bundled 0.16 snapshot and assembly code, then checks navigation, search, fonts, image count and internal jumps with remote requests blocked. Deliver the actual HTML and Figma link. Never commit private work.
- 导出失败只重试导出。传入 `sectionId` 后跳过创建。在 Figma 修改完成后重新抓取。若已有完整快照，可执行 `node scripts/export.mjs snapshot.json spec.html`。交付后清理临时快照。
- Retry export with `sectionId` to skip creation. Re-capture after edits. For a complete local snapshot use the command above. Remove temporary snapshots after delivery.
- 缺少 Figma 写入连接、脚本环境或必要权限时说明具体限制，分别保留已完成的内容。链接本身不会授予权限。只读聊天环境无法完成自动写入。自定义正文需要匹配的授权字体，插件私有 HideTarget 跟随数据不能跨宿主读取，导出既有分区前核实定位。
- A URL cannot grant access. Explain missing capabilities and preserve completed work. Read-only chat cannot write a design. For custom fonts, confirm embedding rights and font availability. Verify existing HideTarget positions before exporting since private plugin bindings are host-specific.
