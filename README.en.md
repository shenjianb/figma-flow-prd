# Flow PRD

**Turn a feature outline into an editable Figma spec and a single offline HTML file.**

[中文](README.md) · English　 /　[Download ZIP](https://github.com/shenjianb/figma-flow-prd/archive/refs/heads/main.zip)　 /　[Agent instructions](SKILL.md)　 /　[Examples](examples)

![Read the spec by module](docs/en-text.png)

### Explore the result

Unzip the download and open [English with screens](examples/en-screens.html), [English text only](examples/en-text.html), [Chinese with screens](examples/zh-screens.html) or [Chinese text only](examples/zh-text.html) in a browser. Search for “Save”, then open Controls and click 👉 to return to Route details. GitHub’s code view shows the source.

### Install once

In a Figma Design file on **desktop**, choose **Plugins → Development → Import plugin from manifest**. Import the four files named `manifest.json` below. Keep the folders in place. These are local development builds. No build step, API key or team library is required. The plugins have not been submitted to Community.

| Directory | Tool |
| --- | --- |
| [plugins/flow](plugins/flow) | Flow PRD · Layout + Aim creates components and sections from examples or JSON. |
| [plugins/adaptive](plugins/adaptive) | Adaptive flow layout previews and packs variable-size modules. |
| [plugins/aim](plugins/aim) | Annotate Aim creates numbered markers and adjusts their direction. |
| [plugins/publisher](plugins/publisher) | Section 发布器（本地版）0.16 exports one offline HTML file. |

Make **Noto Sans SC Regular and Bold** available in Figma. The exporter includes Noto Sans SC for embedding. For other fonts, supply an embeddable TTF or OTF when prompted. Document content is multilingual. The publisher panel and viewer controls are in Chinese.

### 1　Create the kit and the spec

Run **Flow PRD → Create component kit** once on a blank page. Choose **English · demo screens → Create Section**. The default font preset uses the local kit on that page. Without the kit you get editable frames. To create your own document paste [JSON](examples/en-screens.json) into the panel or give an agent this prompt. Each run creates a new section.

<img src="docs/panel.png" width="235" alt="Flow PRD panel">　<img src="docs/kit.png" width="520" alt="Native components">

```text
Read and follow https://github.com/shenjianb/figma-flow-prd/blob/main/SKILL.md.
Outline: Save a route, browse saved routes and remove a bookmark. Only the owner can see saved routes. Ignore duplicates.
Destination: [Figma page or section URL]
Languages: English and Simplified Chinese, one section per language.
Prototype: none (or insert a Figma frame link)
Optional rule reference: none
Describe business rules first, then UI behavior and linked art requirements.
Verify numbering, links and markers. Write to Figma and return links if you have edit access.
Otherwise return importable JSON following examples/en-text.json for each language.
```

**Starting without a prototype?** Choose text only or omit `screens` on any module. Keep the rules and links. Add screens later. [Fields and languages](docs/format.md)

![Text-only modules](docs/text-en.png)

### 2　Arrange modules

Select the frame named **瀑布容器(FlowLayout)** and run **Adaptive flow layout → Arrange**. Start with 60 px gaps, 20 px padding and automatic height. Read by numeric heading, top to bottom and left to right within a row. Screens stack beside long rules or wrap beside short ones. After edits, select the generated section and click **Adaptive Flow Layout** in Flow PRD to refresh its height.

![Packed modules](docs/flow-en.png)

### 3　Aim a marker

Select controls inside a frame named **原型** and run **Annotate Aim → Create + aim**. For existing markers, select them and one target, then choose **Point to target**. Adjust the position to avoid covering text. The arrow rotates inside a native slot. Numbers stay upright and start at 1 per module. Match each to the corresponding rule.

![Distance and Save controls with matching rules](docs/aim-en.png)

### 4　Publish offline

Select one **Section** and run **Section 发布器（本地版）**. Choose compression and image scale, then click **导出 HTML** (Export HTML). Review warnings, use the eye icon to preview and the download icon to save. Open offline to verify navigation, search and internal links. External references still require connectivity and access.

<img src="docs/publish-en.png" width="210" alt="Publisher options and output">　<img src="docs/en-screens.png" width="580" alt="Offline viewer">

### Install and sync the Skill

Agents with GitHub access can use the prompt above. Writing directly requires a Figma integration and edit permission. For Codex, run the first command once in PowerShell or a Unix shell. Use the second for later updates in an existing clone. Preserve local edits first.

```sh
git clone https://github.com/shenjianb/figma-flow-prd.git "$HOME/.codex/skills/figma-flow-prd"
git -C "$HOME/.codex/skills/figma-flow-prd" pull --ff-only
```

Start a new session and invoke `$figma-flow-prd`. Import manifests from the clone to share its updates, then relaunch the plugins. ZIP users should download again and import from the new folder. [Development and publishing](docs/maintenance.md)
