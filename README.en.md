# Flow PRD

Turn a feature outline into an editable Figma spec, a clickable prototype and a single offline HTML file. **No manual Skill or Figma plugin installation.**

The first draft includes a [playable Figma flow](docs/prototype.md). When the agent revises the spec, it updates the flow and keeps the existing entry link. Manual canvas edits sync on the next Skill run.

[中文](README.md) · English　｜　[Download illustrated HTML](https://github.com/shenjianb/figma-flow-prd/raw/refs/heads/main/examples/en-screens.html) · [Text-only HTML](https://github.com/shenjianb/figma-flow-prd/raw/refs/heads/main/examples/en-text.html) · [Full ZIP](https://github.com/shenjianb/figma-flow-prd/archive/refs/heads/main.zip)

### How to read the spec

Each block covers one module. Read the business rule first, then see how the screen responds. Text and illustrated blocks alternate in numbered order. As the spec grows, the columns keep their width and extend downward. Each design request links directly to the relevant interaction.

**Best for** product and engineering reviews of features with multiple states, such as saving and removing a route, rescheduling an appointment or retrying an upload. Keep detailed API contracts, database schemas and algorithms in a companion technical document.

**Self-assessment · 8.5 / 10**　The author rated this sample across four equally weighted dimensions.

| Dimension | Score | Rationale |
| --- | ---: | --- |
| Readability | 9 | Numbered markers connect controls to rules. The outline offers shortcuts. |
| Brevity | 9 | Shared rules appear once. The design index links back to them. |
| Technical clarity | 8 | Write outcomes and UI feedback are separate. API contracts need more detail. |
| Maintenance | 8 | Modules can change independently. Cross-screen branches still need review. |

### Requirements

| Task | What you need |
| --- | --- |
| Read a downloaded file | A browser. No Figma account required. |
| Create a spec and prototype | An agent with repository access and authorized Figma MCP access that can run the Figma Plugin API. You need edit access to the target design file and read access to any reference designs. |
| Export and verify HTML | An agent that can run local commands with Node.js 22.4+ and Chrome, Edge or Chromium. |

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

The Trail sample alternates **9 text blocks and 9 annotated screens**. Follow blocks 13–16 to see what removal affects, the confirmation dialog, the undo rule and the final receipt. The change log sits on the left and three groups of design requests sit on the right.

![Full Trail spec with 18 staggered modules flowing down the page](docs/document-en.png)

### 03　The reader’s view

Open the downloaded file in a browser. Search for “Undo” or follow the design index to “Removal receipt”. Use the outline, zoom controls and Back to explore. External references retain their original permissions.

![Offline HTML viewer](docs/en-screens.png)

[Agent workflow](docs/agent.md) · [Text-only and multilingual specs](docs/format.md) · [Optional desktop tools](docs/manual.en.md) · [Maintenance](docs/maintenance.md)
