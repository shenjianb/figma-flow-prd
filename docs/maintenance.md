# 维护与发布 · Maintenance & publishing

[中文](../README.md) · [English](../README.en.md)

### 来源 · Provenance

- Adaptive flow layout · Figma Agent revision `0e1aee6`. 本地版以原生 HTML 表单替代宿主控件，按 PRD 标题序号排列。Local build uses native form controls and preserves numeric PRD order.
- Annotate Aim · Figma Agent revision `899e28e`. 使用文件内组件和原生 SlotRotate，按砖块续号。Local component lookup, native slots and per-module numbering. Keep the hierarchy `AnnotateAim → SlotRotate (SLOT) → Rotate (FRAME) → Arrow`. The number is a sibling of the slot.
- Section 发布器 0.16 · Local build. 保留导出、预览、压缩、字体裁剪、位图规则、引用与 HideTarget 功能。仅内嵌 Noto Sans SC。Original controller and UI with one bundled font. Licenses for [Noto](../plugins/publisher/NOTO-OFL.txt), [HarfBuzzJS](../plugins/publisher/HARFBUZZJS-LICENSE.txt), [jSquash](../plugins/publisher/JSQUASH-LICENSE.txt) and [codecs](../plugins/publisher/IMAGE-CODECS-LICENSE.txt) accompany the files.
- Flow PRD · 生成可编辑组件及分区。The kit creates local components without external keys. The portable demo uses a compact rule column. Existing project templates take priority when generating through an agent.

### 开发 · Development

使用仓库根目录。普通用户无需构建。Only rebuild after editing TypeScript.

```sh
npx --yes esbuild@0.25.12 plugins/adaptive/code.ts plugins/aim/code.ts --outbase=plugins --outdir=plugins --target=es2017 --charset=utf8
node tests/fixture.cjs
node tests/preview.cjs
```

第一个测试使用最小 Figma 替身验证编号、标记和无图模式。第二个测试需要 Playwright 与 Chromium，可通过 PLAYWRIGHT_PATH 和 BROWSER_PATH 指定安装位置。它使用随包 Figma 快照，在浏览器中运行本地发布器，更新示例 HTML 与截图。
The first test runs a small Figma test double. The second requires Playwright and Chromium, optionally via PLAYWRIGHT_PATH and BROWSER_PATH. It runs the publisher against captured Figma fixtures, exercises search and links, and regenerates the examples. The screenshots show the sample after aiming marker 1. Refresh the four fixtures if the demo design changes. Never commit real customer data.

### Community 发布前 · Before Community submission

仓库提供本地清单。发布时请在发布者账号下为每个插件准备独立的 Figma 注册 ID，使用发布副本替换本地 id，保留网络白名单 none。在桌面端导入并逐一验证后按 [Figma 发布指南](https://developers.figma.com/docs/plugins/publishing/) 提交。审核上线后再将社区链接写入两份 README。
Use a separate, registered plugin ID in each release copy of the manifest. Keep network access disabled. Import and test the release copies in Figma desktop, then follow the [publishing guide](https://developers.figma.com/docs/plugins/publishing/). Add live Community links to both guides only after approval.

| Listing | 简介 · Short description | Preview |
| --- | --- | --- |
| Flow PRD | 用可选原型生成多语言方案 · Build editable specs with or without screens | [Kit](kit.png) |
| Adaptive flow layout | 按标题序号紧凑排列 · Pack variable-size modules in reading order | [Layout](flow-en.png) |
| Annotate Aim | 保持数字正向并瞄准控件 · Aim arrows while keeping numbers upright | [Markers](aim-en.png) |
| Section Publisher Local | 本地导出可搜索的 HTML · Export a searchable, self-contained HTML document | [Viewer](en-screens.png) |
