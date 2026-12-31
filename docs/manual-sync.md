# 人工修改后同步 · Sync my latest edits

用户只说「同步一下最新方案」即可。沿用会话中的文件与正式 Section，找不到唯一目标才询问。以下字段由 Agent 传给 [Codex 适配器](../scripts/codex.js)，其他宿主使用 pipeline.js 时新建传 track=true。仅传 sectionId 仍然只导出。

1. 用原 fileKey、sectionId、输出名及 sync:true 只读扫描。取 token、changed、added、removed、moved、affected、broken、conflicts、canvasChanged。按节点 ID 识别，切勿按旧序号覆盖人工编辑。基准存在 Section 共享数据中，复制的 Section 或无基准的旧稿首次需核对全稿，优先用上次 HTML 配合 [版本比较](v2.md)，无历史则以当前内容为准，不虚构日志。
2. 用 modules.ids 读取变化和关联模块，按 [模块协议](v2.md) 检查依赖、图文编号、入口、返回及异常分支。纯重排保留画布顺序。仅画布变化也检查框架、图形和链接。指纹只覆盖常用字段，不能代替视觉与业务核对。规则、新增或删除影响行为时，按 SKILL.md 备份受影响内容后补齐上下游和依赖。broken 必须修复。conflicts 表示演示画面可能被单独改过，先把改动合并到原图或交互计划，不能直接刷新。人工删除的旧节点无法凭指纹还原。
3. 编辑后重扫。用最新 token 传 sync 对象，如下所示。notes 只记实际变更，id 指向现存砖块，日期按项目时区。无实质变化时省略 notes。非中英文传 suffix 和 viewLabel。自定义日志区、无日志区由 Agent 先沿用原生样式写日期和末尾跳转，核对去重后省略 notes。

```json
{"sectionId":"12:34","sync":{"apply":"<token>","date":"2026/12/31","notes":[{"id":"12:56","text":"离线时允许查看收藏路线"}]}}
```

4. 首次全稿核对后在 sync 内加 reviewedInitial:true。首次也检查独立演示与缺失的原型。只有合并完成才加 merged:true。旧映射仅有序号且发生重排、交互变化、删除或新增状态、演示由 ui 独立生成时，按 [交互协议](prototype.md) 传顶层完整 prototype，绑定当前 frameId。退役前备份再传顶层 allowPrune:true。普通同步沿用映射，只刷新变动原图所关联的演示状态。演示内容和控制点的改动均需核对。
5. 检查返回的起点、跳转、变更范围和导出。失败先重扫，保留已写入内容，避免重复日志。同步非事务，导出失败不会推进基准。仅在成功发布后交付新 HTML 和原型链接。无实时监听。

## Agent notes

Use the same file and Section. Scan with sync:true, inspect affected modules and dependencies, merge manual demo edits and rescan after any changes. Pass the latest token as sync.apply with dated, localized notes. Review legacy files before setting reviewedInitial. Supply an updated full prototype graph for routing changes. The verified export advances the baseline. A failed export leaves the previous baseline intact. Never infer deleted content from signatures.
