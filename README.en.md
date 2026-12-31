[中文](README.md) · **English**　｜　[Download sample outputs (.zip)](https://github.com/shenjianb/figma-flow-prd/raw/refs/heads/main/examples/flow-prd-output.zip)

![Flow PRD](docs/flow-prd.svg)

**Flow PRD** turns a feature brief into an editable Figma spec, a [clickable prototype](docs/prototype.md) and an offline HTML file.

**Key features**　Each block covers one module. Numbered markers link screens to rules. The same HTML offers a visual view for people and [JSON](docs/v2.md) for AI.

**Best for**　Product, design and engineering teams reviewing flows with multiple states, such as retrying a failed upload or undoing a save.

<details>
<summary>Self-assessment · 8.5 / 10</summary>

　The author rated this sample across four equally weighted dimensions.

| Dimension | Score | Rationale |
| --- | ---: | --- |
| Readability | 9 | Numbered markers connect controls to rules. The outline offers shortcuts. |
| Brevity | 9 | Shared rules appear once. The design index links back to them. |
| Technical clarity | 8 | Write outcomes and UI feedback are separate. API contracts need more detail. |
| Maintenance | 8 | Modules can change independently. Cross-screen branches still need review. |

</details>

### Requirements

| Task | What you need |
| --- | --- |
| Read a downloaded file | A browser. No Figma account required. |
| Generate or sync with an agent | Commercial use requires [Professional or higher with a Full seat](https://help.figma.com/hc/en-us/articles/360039960434-Compare-and-manage-seats-in-Figma). Education is also supported. You need file edit access and an agent with repository access and [remote Figma MCP](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/). |
| Export and verify HTML | An agent that can run local commands with Node.js 22.4+ and Chrome, Edge or Chromium. |

**Do it yourself**　Edit copy, reorder blocks, add markers or export HTML again with the plugin.

**Ask your agent**　After changing rules, screens or interactions, say “Sync my latest edits.” The agent checks related modules, updates the prototype and change log, and exports fresh HTML. Existing downloads stay unchanged.

**Try it** · Tell your agent “Try https://github.com/shenjianb/figma-flow-prd”. With an authorized demo file it creates a new Figma page. Otherwise it renders a local sample from a saved snapshot.

**Your own project**

```text
Use automatic mode from https://github.com/shenjianb/figma-flow-prd.
Turn my feature outline into a Figma spec. Return the spec link, the prototype entry link and a verified offline HTML file.
Destination: [Figma URL]   Prototype: [optional]   Language: [English or another language]
```

The agent follows [SKILL.md](SKILL.md) and checks the environment before starting. Authorize Figma when prompted on first use.

### 01　One module

Each marker points to the rule with the same number. Without source screens, the agent can illustrate the UI in industry colors or keep it text only.

<img src="docs/aim-en.png" width="810" alt="Route details with numbered Distance and Save rules">

### 02　The full spec

The 12 modules follow a saved route from the first tap through retry, removal and undo. Click the overview to zoom in.

<p align="center"><a href="docs/document-en.png"><img src="docs/document-en.png" width="540" alt="Trail · Full spec, 12 modules"></a></p>

### 03　The reader’s view

AI view exposes structured rules, source IDs, dependencies and reverse references. Review the scope before copying. Nothing is uploaded automatically. Re-export pre-v2 files once to enable the switch.

Open the downloaded file in a browser. Search for “Undo” or follow the design index to “Removal receipt”. Use the outline, zoom controls and Back to explore. External references retain their original permissions.

![Offline HTML viewer](docs/en-screens.png)

### 04　Manual adjustments after generation

Reorder blocks, add markers and publish a fresh HTML file directly in Figma desktop. These local actions require no agent calls and use no model tokens.

![Illustrated steps for arranging blocks, marking Save and exporting HTML](docs/manual-en.svg)

**[Download all three plugins in one ZIP](https://github.com/shenjianb/figma-flow-prd/archive/refs/heads/main.zip)**. Extract the archive and keep the folder in place. Open an editable Figma Design file and choose **Plugins → Development → Import plugin from manifest**. Select `manifest.json` in each folder you need. Import once, then run the tools from **Plugins → Development**.

| Task | Plugin and folder | Steps |
| --- | --- | --- |
| Reorder | [Adaptive Flow Layout](plugins/adaptive) · `plugins/adaptive` | Edit the values in 序号, keeping consecutive numbers from 1. Keep layer names intact. Select 瀑布容器(FlowLayout), enable **Auto height** and click **Arrange**. |
| Annotate | [Annotate Aim](plugins/aim) · `plugins/aim` | Select a control inside 原型 and click **Create + aim**. To retarget, select the marker and control together and click **Point to target**. Match the number to the rule. |
| Publish | [Section Publisher 0.16](plugins/publisher) · `plugins/publisher` | Select the entire **Section** and click **导出 HTML**. Use the save icon if the download does not start. Open the new file in a browser and check navigation and links. |

If the content extends beyond the Section, expand it before exporting. Earlier HTML files stay unchanged. [Illustrated instructions](docs/manual.en.md)

[Agent workflow](docs/agent.md) · [Text-only and multilingual specs](docs/format.md) · [Optional desktop tools](docs/manual.en.md) · [Maintenance](docs/maintenance.md)
