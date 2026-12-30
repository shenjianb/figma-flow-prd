# Flow PRD

Turn a feature outline into an editable Figma spec, a clickable prototype and a single offline HTML file. **No manual Skill or Figma plugin installation.**

The first draft includes a [playable Figma flow](docs/prototype.md). When the agent revises the spec, it updates the flow and keeps the existing entry link. Manual canvas edits sync on the next Skill run.

[中文](README.md) · English　｜　[Download ZIP with HTML examples](https://github.com/shenjianb/figma-flow-prd/archive/refs/heads/main.zip)

**Try it** · Tell your agent “Try https://github.com/shenjianb/figma-flow-prd”. With an authorized demo file it creates a new Figma page. Otherwise it renders a local sample from a saved snapshot.

**Your own project**

```text
Use automatic mode from https://github.com/shenjianb/figma-flow-prd.
Turn my feature outline into a Figma spec. Return the spec link, the prototype entry link and a verified offline HTML file.
Destination: [Figma URL]   Prototype: [optional]   Language: [English or another language]
```

The agent follows [SKILL.md](SKILL.md) and needs repository access, Figma edit access, Node 22.4+ and a local Chrome, Edge or Chromium browser. Automatic checks and font fallback are built in. First use may require authorization.

### 01　One module

Each marker points to the rule with the same number. Without source screens, the agent can illustrate the UI in industry colors or keep it text only.

<img src="docs/aim-en.png" width="810" alt="Route details with numbered Distance and Save rules">

### 02　The full spec

Changes on the left, ordered rules and interactions in the center, linked art requirements on the right.

![Full Figma section with all three columns](docs/document-en.png)

### 03　The reader’s view

Open the HTML file in a browser to browse, search, zoom and follow internal links without a Figma account. External references retain their original permissions.

![Offline HTML viewer](docs/en-screens.png)

[Agent workflow](docs/agent.md) · [Text-only and multilingual specs](docs/format.md) · [Optional desktop tools](docs/manual.en.md) · [Maintenance](docs/maintenance.md)
