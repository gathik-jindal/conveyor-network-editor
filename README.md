# Conveyor Network Editor

Same app as the published artifact, just split into three files for easier editing:

- `index.html` — page structure and markup only
- `styles.css` — all styling (design tokens live at the top as CSS variables in `:root`)
- `app.js` — all logic: state/persistence, D3 rendering, drag/connect interactions, the inspector panel

## Running it locally
Open `index.html` directly in a browser (double-click it, or `open index.html` / drag into a browser tab).
Keep all three files in the same folder — `index.html` loads the other two via relative paths
(`<link href="styles.css">` and `<script src="app.js">`).

It still loads D3 and the two Google Fonts from a CDN, so an internet connection is needed the first
time (or whenever the browser cache is cleared).

## Where things live in app.js
- `defaultState()` / `loadState()` / `saveState()` — the data model and localStorage persistence for the single canvas you're currently editing
- `complexExampleState()` — a larger example network (raw mining → smelting/refining → components → robot assembly → packaging), used to seed one of the example configurations
- `buildNodeContent()` / `positionBelt()` — how a station and a belt are drawn in SVG
- `render()` — the D3 data-join that keeps the canvas in sync with `state`
- `renderInspector()` and the `build*Inspector()` functions — the right-hand edit panel
- `boot()` — wires up all the toolbar buttons, drag behavior, zoom/pan, and keyboard shortcuts

## Configurations library
The "Configurations" button opens a shelf of named, full network snapshots, separate from
the single canvas that autosaves as you work:

- **Save as new** — snapshots whatever is currently on the canvas as a new named configuration.
- **Open** — loads a configuration's stations and belts onto the canvas, replacing what's there
  (after a confirm).
- **Update with current canvas** — overwrites the currently-open configuration with whatever
  you've since changed on the canvas.
- **Duplicate / Rename / Delete** — manage the list.
- **Export** — downloads a configuration as a standalone `.json` file (`{ name, nodes, belts }`).
- **Import from file…** — reads a `.json` file (one exported from here) and adds it as a new
  configuration.

Two configurations are seeded on first load: a small "Starter chain" (the original three-station
example) and a larger "Automated manufacturing complex" — a 17-station, 21-belt example chain
from raw ore/oil/sand through smelting, components, robot assembly, and packaging — so there's a
realistic, non-trivial network to look at right away.

Everything here (the autosaved canvas, the configuration list, and which configuration is
currently open) lives in `localStorage`, all under keys prefixed `conveyor-`.

No other functional changes were made beyond this — the rest is a straight file split of the
working version.
"# conveyor-network-editor" 
