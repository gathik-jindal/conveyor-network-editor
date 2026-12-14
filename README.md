# Conveyor Belt IoT-ML Dashboard

A browser-based editor for modelling a conveyor network: stations with recipes (items in → items out) connected by belts with editable speeds. It is the groundwork for the machine-learning features described in the project's ideas document ("Deep Dive: IoT-ML Conveyor Belt Project Ideas"). Those ML features are **planned, not built**.

> **Status:** A hardware twin of this system is currently under development and in progress.

**Authors:** Pratham Shetty, Gathik Jindal · IIIT-Bangalore · 2026

## Features (built)

- **Stations:** add, rename, drag to move, delete (connected belts are removed too, after a confirm).
- **Recipes:** any number of input and output rows per station, each with an item name and a quantity.
- **Belts:** connect two stations (directed), set speed in units/min, set the carried item (picked from the source station's outputs), delete.
- **Canvas:** zoom and pan, one-click force-directed auto-arrange.
- **Persistence:** the canvas autosaves to browser `localStorage`.
- **Configurations library:** save, open, update, duplicate, rename, delete, and export/import named networks as JSON.
- **Examples:** a 3-station "Starter chain" and a 17-station, 21-belt "Automated manufacturing complex".

**Planned / future work (not built):** live sensor integration, flow and throughput calculation, a worker data model, and the ML features (skill-based routing, fatigue detection, competency and compliance models).

## Setup and run

No build step and no dependencies to install. D3 v7 and the fonts load from CDNs, so the first load needs internet.

```bash
git clone https://github.com/gathik-jindal/conveyor-network-editor.git
cd conveyor-network-editor

# Option A: open src/index.html directly in a browser
# Option B: serve it locally
python3 -m http.server 8000 --directory src
# then open http://localhost:8000
```

**GitHub Pages:** Settings → Pages → Deploy from a branch → `main` / `(root)`. The root `index.html` redirects to `src/index.html`. Live URL: `[GITHUB PAGES URL — add once enabled]`

## Folder map

```
/README.md                     this file
/index.html                    redirect to src/ (for GitHub Pages)
/src/                          the dashboard
    index.html                 markup
    styles.css                 styling (design tokens in :root)
    app.js                     all logic: data model, persistence, D3 rendering, inspector
/docs/presentation/            project slide deck (.pptx)
/docs/user-manual/             user manual (.docx + .pdf)
/docs/report/                  project report with IEEE references (.docx + .pdf)
/extras/
    diagrams/                  architecture/data-flow and data-model diagrams (.png + .svg)
    screenshots/               app screenshots used in the docs
    sample-network.json        example network in the export/import format
    sensor-summary.md          procured hardware-twin components and their candidate roles
    project-summary.md         one-page summary
    decisions-log.md           design history (reconstructed from code; see note inside)
```

## Data model

```
Node  { id, name, x, y, inputs: [RecipeRow], outputs: [RecipeRow] }
RecipeRow { id, item, qty }
Belt  { id, sourceId, targetId, speed /* units per min */, item /* string or null */ }
```

See `extras/sample-network.json` for a complete example.

## Status

| Part | Status |
|---|---|
| Network editor dashboard | Built (prototype) |
| Hardware twin | In progress: components procured; wiring, firmware and data link not yet decided |
| Live sensor integration | Planned |
| ML features | Planned |

A hardware twin of this system is currently under development and in progress.

## License

`[LICENSE — not yet chosen]`
