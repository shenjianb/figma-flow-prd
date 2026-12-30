# 数据格式 · Document format

[中文](../README.md) · [English](../README.en.md) · [JSON](../examples/en-screens.json)

自动模式由 Agent 按语种生成数据，每种语言一个对象。
Use one object per language. Supply translations yourself or ask the agent to translate.

| Field | 中文 | English |
| --- | --- | --- |
| name | 分区名 | Section title |
| lang | zh、en、ja、ko 提供分区名预设 | Presets for section headings only |
| labels | 自定义四个分区标题，可覆盖预设 | Override headings in log, outline, rules, art order |
| font | 可选字体族，需 Regular 和 Bold | Optional family with Regular and Bold. Custom fonts use editable frames. |
| log | 可选更新记录 | Optional change note |
| path | 用 → 分隔业务短语 | Separate steps with → |
| pathTargets | 对应各短语的规则砖块编号，从 1 开始 | Optional one-based target per step |
| rules | 按顺序填写 title 与 items，条目为 [功能点, 描述] | Ordered modules with title and items, each [heading, description] |
| screens | 模块内可选，同文件 Frame 副本 | Optional per module, copies frames from this file |
| kind / ui | 前端模块用 frontend，填写界面示意内容 | Use frontend for a UI module. Supply ui for a tailored illustration. |
| industry / palette | 行业或自定义主色、背景色、文字色 | Industry key or [accent, background, text] as six-digit RGB hex without # |
| textOnly | 纯文字稿设为 true 并省略 screens | Set true and omit screens for text only |
| prototype | 交互方案由 Agent 按最终规则编排，见[状态与连线](prototype.md) | Agent prepares the [states and controls](prototype.md) for interactive screens |
| art | 可选，条目为 [需求名, 规则砖块编号] | Optional modules with title and items, each [asset, rule module number] |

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
