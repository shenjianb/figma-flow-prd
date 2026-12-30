# Flow PRD

Turn a feature outline into an editable Figma spec and a single offline HTML file. **No manual Skill or Figma plugin installation.**

[中文](README.md) · English　｜　[Download ZIP with HTML examples](https://github.com/shenjianb/figma-flow-prd/archive/refs/heads/main.zip)

Send this to your agent. If the brief and destination are already in the conversation, just share the repository URL and ask for automatic mode.

```text
Use automatic mode from https://github.com/shenjianb/figma-flow-prd.
Turn my feature outline into a Figma spec. Return the Figma link and a verified offline HTML file.
Destination: [Figma URL]   Prototype: [optional]   Language: [English or another language]
```

The agent follows [SKILL.md](SKILL.md) and needs repository access, Figma edit access, Node 22.4+ and a local Chrome, Edge or Chromium browser. First use may require authorization. Each language gets its own section and HTML file.

### 01　One module

Each marker points to the rule with the same number. Without a screen, only the rules appear.

<img src="docs/aim-en.png" width="720" alt="Route details with numbered Distance and Save rules">

### 02　The full spec

Changes on the left, ordered rules and interactions in the center, linked art requirements on the right.

![Full Figma section with all three columns](docs/document-en.png)

### 03　The reader’s view

Open the HTML file in a browser to browse, search, zoom and follow internal links without a Figma account. External references retain their original permissions.

![Offline HTML viewer](docs/en-screens.png)

[Agent workflow](docs/agent.md) · [Text-only and multilingual specs](docs/format.md) · [Optional desktop tools](docs/manual.en.md) · [Maintenance](docs/maintenance.md)
