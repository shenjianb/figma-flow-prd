# 可交互原型 · Clickable prototypes

[中文](../README.md) · [English](../README.en.md) · [执行说明 · Agent workflow](agent.md)

首版方案完成后，Agent 在同页空白处创建可直接播放的 Figma Frame。以后每次通过 Skill 修改方案，Agent 同步界面和交互。只需告诉 Agent 业务改动，无需自己填写以下字段。离线 HTML 用于阅读方案。断开 Figma 连接后不会在后台持续监听。

Once the first spec is ready, the agent builds playable frames beside it. Each Skill revision updates those frames and their controls. The user only describes the change. HTML remains an offline reader. Sync runs during an agent task, with an authorized Figma connection.

## 首版与修订 · Create and revise

1. 从最终前端规则逐条整理角色、入口、控件、结果、返回和异常分支。将点击绑定到可见控件。保留置灰、提示、取消、重试及状态回写的差异。没有业务依据时不凭砖块顺序连线，不把失败做成用户要点的按钮。用户只要纯文字、静态资料或纯后端时跳过。
2. 在 Figma 宿主加载原生交互能力。修订前读取当前 Section 的共享数据 flow.prd / prototype 和同页 owner 为该 Section ID 的 Frame，检查实际交互、手动增补及被引用的画面。没有共享数据时先查找已有业务原型。已存在手工原型时用宿主交互工具直接原位更新，保留其布局、组件、变量及无关连线。未提供原型不等于可以覆盖参考稿。
3. 先按 [备份规则](../SKILL.md) 只复制关联砖块和受影响的交互状态，跳过未改动部分。将备份放在独立备份页，核查备份内部跳转，避免复制的管理标记与正式版冲突。确认原件后更新方案及文档内画面，再同步原型，最后导出。
4. 自动生成的演示 Frame 及点击控件按稳定 key 匹配。内部画面从方案重新复制，手动定制应落实到方案原图或独立图层。发现仅在演示画面内的手动修改时，先核对并合并再刷新。纯文案更新保留入口、位置和交互 ID。增删改版需要重读所有受影响的屏幕与进出路径。
5. 用宿主提供的交互详情回读改动项。逐条核对实际控件范围、遮挡、触发器、目标、返回、重试及跨模块结果。复杂条件、变量、滚动、弹层或组件切换使用宿主原生能力补齐并复核。脚本只自动处理点击跳转与定时切屏。无法表达的行为须说明，禁止把导出成功当成交互验证。
6. 返回方案链接、原型起点与 HTML。附加入口只用于明确的角色或独立情景，如失败后重试。将入口 ID 用于 Figma 的 Present 链接。离线样例、缺少编辑权限或宿主无交互 API 时，交付能完成的部分并说明缺口。

Build the graph from the final UI rules, including disabled controls, cancellation, retries, back paths and state changes. Inspect existing interactions before mutation. Before removals or major changes, back up only affected blocks and their related prototype states. Leave unrelated blocks and screens in place. For a legacy hand-built prototype, edit the original in place with the host tools. Keep source designs untouched. Check for manual edits in generated visuals before refreshing them from the PRD. Keep custom layers separate.

The adapter supports native click navigation and timed transitions. Use the host's native tools for overlays, variables, scrolling, component states and other complex logic. Inspect actual trigger and action data after edits. Verify each entry, its hit areas, success and recovery paths. Report unsupported behavior separately from the HTML result. Deliver the spec, prototype entry links and offline HTML. A local demo without Figma can only provide the reader.

## Agent 数据 · Agent input

完整样例 · Full examples　[路线收藏](../examples/zh-screens.json) · [Trail library](../examples/en-screens.json) · [跑步训练](../examples/industry/sports.json) · [Clinic](../examples/industry/health.json)

```json
{
  "start": "list",
  "states": [
    {
      "key": "list", "name": "路线列表", "rule": 2, "screen": 1,
      "links": [{"key": "open", "layer": "路线卡片", "to": "detail"}]
    },
    {
      "key": "detail", "name": "路线详情", "rule": 3, "screen": 1,
      "links": [{"key": "back", "layer": "返回", "to": "list"}]
    }
  ]
}
```

| 字段 | 约定 | Contract |
|---|---|---|
| start / additionalStarts | 主入口及独立场景入口 | Main key and optional scenario keys |
| states[].key / links[].key | 页面与操作的稳定标识，不用可变标题和序号 | Stable IDs independent of labels or module order |
| rule + screen | 规则区砖块序号与其中第几屏，均从 1 起。重排后更新映射 | One-based PRD module and screen indices. Remap after reordering |
| frameId / ui | 也可指定方案内 Frame ID，或为补充状态提供 [ui](format.md) | Alternative sources for custom layouts or supplemental UI |
| text | 同一界面的不同状态优先复制原屏，用 layer 或 from 定位唯一文本，value 替换内容。自由布局按钮可用 center 保持居中 | Derive states from the same screen. Match a unique layer or exact source string with from. Set value and optionally center for free-positioned labels |
| links[].to | 目标页面 key。确实结束才标 end=true | Destination key. Use end=true only for genuine terminal states |
| layer / row / rect / after | 四选一。唯一可见层名、示意字段行号、屏内 [x,y,w,h]、自动等待秒数 | Pick a unique visible layer, one-based UI row, local bounds, or delay in seconds |
| allowPrune | 仅在满足备份规则后按需开启，移除废弃操作，退出的页面归档 | Request-level flag for retiring controls and archiving obsolete frames after backup checks |

首版将完整对象写在 data.prototype。修订时先由 Agent 原位修改方案，再将原 sectionId 和更新后的完整 prototype 作为请求的顶层字段。传入新图时优先使用正式方案中的画面。只换原图或文案且映射没变可传 `{"sectionId":"123:456","prototype":true}` 读取已保存的映射。仅传 sectionId 会跳过交互同步，适合单独重试导出。静态方案可显式传 prototype=false。

For creation put the graph in data.prototype. On revision, edit the source PRD first and pass its existing sectionId and the full updated prototype at request level. Use prototype=true to reuse saved routing when only screen content changed. A sectionId alone is export-only. Use prototype=false for a static reference. The result includes interactive.startId, entries, screens and the number of verified connections. Reuse the same section after an interrupted export.
