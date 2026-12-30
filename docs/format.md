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
| art | 可选，条目为 [需求名, 规则砖块编号] | Optional modules with title and items, each [asset, rule module number] |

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
