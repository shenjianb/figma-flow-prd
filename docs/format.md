# 数据格式 · Document format

[中文](../README.md) · [English](../README.en.md) · [JSON](../examples/en-screens.json)

自动模式由 Agent 按语种生成数据，每种语言一个对象。
Use one object per language. Supply translations yourself or ask the agent to translate.

| Field | 中文 | English |
| --- | --- | --- |
| rules[].dependsOn | Agent 填写直接依赖的规则砖块初始序号数组，从 1 开始，生成时转换为永久节点 ID | One-based direct prerequisites. Converted to stable Figma block IDs at creation |
| name | 分区名 | Section title |
| lang | zh、en、ja、ko 提供分区名预设 | Presets for section headings only |
| labels | 自定义四个分区标题，可覆盖预设 | Override headings in log, outline, rules, art order |
| font | 可选字体族，需 Regular 和 Bold | Optional family with Regular and Bold. Custom fonts use editable frames. |
| changes | 如 [{"date":"2026/12/31","text":"支持离线查看","target":11}]。target 为规则序号，自动加「查看」链接。 | Dated entries, newest first. Each target is a rule number linked by View. Override with viewLabel for other languages. |
| log | 兼容旧记录 | Legacy note |
| path | 用 → 分隔业务短语 | Separate steps with → |
| pathTargets | 对应各短语的规则砖块编号，从 1 开始 | Optional one-based target per step |
| rules | 按顺序填写 title 与 items，条目为 [功能点, 描述] | Ordered modules with title and items, each [heading, description] |
| screens | 模块内可选，同文件 Frame 副本 | Optional per module, copies frames from this file |
| kind / ui | 前端模块用 frontend，填写界面示意内容 | Use frontend for a UI module. Supply ui for a tailored illustration. |
| industry / palette | 行业或自定义主色、背景色、文字色 | Industry key or [accent, background, text] as six-digit RGB hex without # |
| textOnly | 纯文字稿设为 true 并省略 screens | Set true and omit screens for text only |
| prototype | 交互方案由 Agent 按最终规则编排，见[状态与连线](prototype.md) | Agent prepares the [states and controls](prototype.md) for interactive screens |
| art | 可选，条目为 [需求名, 规则砖块编号] | Optional modules with title and items, each [asset, rule module number] |

### 局部多态与整页状态 · Local variants and whole screens

以下是同一规则砖块的两种标注。第 1 条旁边展示局部标签，第 2 条说明整个页面。示例使用随包画面，正式项目用同文件 Frame 的 id 或 ui 替换 demo 和 view。

The first rule gets a small state comparison. The second describes a whole screen. For real work replace demo and view with an existing frame id or a ui object.

```json
{
  "title": "路线库",
  "items": [["连接状态", "区分在线和离线。"], ["已收藏", "沿用路线卡片细则。"]],
  "details": [{"rule": 1, "variants": [["在线", "24543c"], ["离线", "66512f"]]}],
  "screens": [{"demo": true, "view": "library", "wholeRule": 2}]
}
```

- `details` 也接受 `{"rule":1,"id":"123:456","width":182,"dy":0}`。复制已有 Frame，按宽度等比缩放，dy 相对本条标题顶部。绝对定位在文字列右侧留白。只在实际有空间时放置，冲突时换位置或单独展示。局部小样不占主屏序号。
- For cards or icons, supply a same-file frame id and optional width and dy instead of variants. The offset starts at the rule heading. Small previews ignore auto layout and stay outside the main screen sequence. If space is insufficient, move or separate the preview.
- `wholeRule` 和普通 marks 不混用。内嵌 ui 的标注序号设为 0。整页编号锁定为 72 × 72，隐藏箭头，距单屏右、下边界各 38 px。约束设为 Right 与 Bottom，旧的 inset 设置不再生效。为标记留出空间，检查缩放画框后标记与按钮互不遮挡。
- Use wholeRule for an entire screen. Omit marks and use 0 for ui field markers. The locked, arrowless 72 × 72 instance uses Right and Bottom constraints and stays 38 px from both edges. Legacy inset overrides are ignored. Reserve space and check the offsets when resizing the frame.

### 无原型时 · Illustrations without source screens

有品牌规范时沿用品牌色。否则 Agent 根据功能框架判断行业，可显式设置 industry。未指定时生成器根据方案名、业务路径和规则标题推断。只有关键数据和主操作使用主色。无明确行业时回到中性色。已有 screens 保持原有样式。

Reuse brand colors when available. Otherwise the agent selects an industry from the brief. Without an explicit key the generator inspects the project name, path and rule headings. Existing screens retain their colors.

|行业 / Industry|主色 / Accent|行业 / Industry|主色 / Accent|
|---|---|---|---|
|户外 outdoor|松柏绿 24543C|运动 sport|砖橙 BD3C10|
|医疗 health|深青 08665F|金融 finance|藏蓝 183D67|
|餐饮 food|陶土红 A43C21|零售 retail|绛红 A32232|
|教育 education|墨蓝 285788|旅行 travel|海蓝 175775|
|办公 work|灰蓝 334961|通用 neutral|深灰绿 36413C|

在无原型的前端砖块填写 ui。summary 和 rows 的条目为 [规则序号, 字段, 值]，primary 为 [规则序号, 按钮文字]，序号 0 表示不标注。界面需清楚标为示意，不将示例数值写入正式业务规则。示例见 [跑步训练](../examples/industry/sports.json) 和 [诊所预约](../examples/industry/health.json)。

For a module without screens, supply a ui object. Summary and row tuples contain a rule number, label and value. The primary action takes a number and label. Zero suppresses a marker. Each generated screen carries a concept label. See [running](../examples/industry/sports.json) and [appointments](../examples/industry/health.json).

![运动示意 / Running](industry-sports.png)
![诊所示意 / Appointments](industry-health.png)

### 真实原型 · Real screen

在对应规则模块里用以下字段替换示例 screens。将链接中 node-id=123-456 改为 123:456。marks 各项为规则条目序号与指针尖端在屏内的 x、y。可选第四项为角度，默认向上，90 度向左，数字始终正向。
Replace the demo screens in a module with the following field. Convert node-id=123-456 to 123:456. Each mark contains a rule item number and the local tip coordinates. The optional fourth value is an angle in degrees. Zero points up, 90 points left. The number stays upright.

```json
{"screens":[{"id":"123:456","marks":[[1,96,180],[2,180,620]]}]}
```

跨文件由 Agent 先将原型复制到目标文件，选用新 Frame ID。保留单屏图层名「原型」。标记放在屏内，箭头由 SlotRotate (SLOT) → Rotate (FRAME) → Arrow 控制。复制整屏可带走标记。
For cross-file work, copy the screen first and use its new frame ID. Keep the name 原型. Markers belong to that frame. Copy the screen to include its markers.

### 自定义语言 · Custom language

```json
{
  "name": "Sentiers",
  "lang": "fr",
  "labels": ["Historique","Parcours","Règles","Graphisme"],
  "path": "Explorer → Enregistrer",
  "pathTargets": [1,1],
  "rules": [{"title":"Favoris","items":[["Visibilité","Seul le propriétaire voit ses favoris."]]}]
}
```

不同语种请检查字体覆盖、换行、读写方向及导出字形。固定图层名保留中文，编号使用 1、2、3。
Verify font coverage, wrapping, reading direction and exported glyphs per locale. Keep protocol layer names in Chinese and use ASCII numbers. This workflow does not automatically mirror RTL layouts.
