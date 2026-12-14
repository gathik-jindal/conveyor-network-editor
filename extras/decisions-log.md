# Decisions Log: design-history export

> **Read this first.** The project's own Decisions Log file was **not** in the project knowledge base when this export was made (15 Dec 2026). Entries marked **Reconstructed** are inferred from the code and the hardware purchase record. Please confirm them and copy them into the real Decisions Log so all project chats stay in sync.

## Decisions

| # | Decision | Source | Status |
|---|---|---|---|
| D1 | Nodes = stations, each with a recipe: item(s) in → item(s) out | Project instructions | Locked |
| D2 | Edges = belts between stations, each with an editable speed | Project instructions | Locked |
| D3 | Stack: plain HTML/CSS/JS + D3 v7 (CDN); no framework, no build step, no backend | Code | Reconstructed |
| D4 | Multiple inputs and outputs per station | Code | Reconstructed |
| D5 | Quantities per recipe row (stored/displayed; not yet used in calculations) | Code | Reconstructed |
| D6 | No animated flow | Code | Reconstructed |
| D7 | Persistence: localStorage autosave + named configurations + JSON export/import | Code | Reconstructed |
| D8 | Belts are directed; optional carried item chosen from the source station's outputs | Code | Reconstructed |
| D9 | Belt speed unit = units per minute | Code | Reconstructed |
| D10 | Hardware twin parts: ESP32, RC522 + NTAG213, IR ×2, LM393 slot sensor, 12 V geared motor + L298, belt/pulleys | Purchase record (04 Dec 2026) | Reconstructed |
| D11 | Repo layout: /src (app), /docs, /extras; root index.html redirects to src/ for GitHub Pages | Deliverables session | New |
| D12 | Status wording everywhere: "A hardware twin of this system is currently under development and in progress." | Deliverables brief | New |

## Open questions (still to decide)
- Project title: "Conveyor Belt IoT-ML Dashboard" vs. app/repo name "Conveyor Network Editor".
- License.
- Role of each twin component, wiring, firmware, and the twin → dashboard protocol.
- Conversion between dashboard speed (units/min) and twin rotation (RPM/pulses).
- Worker data model (Worker, TaskType, SkillScore, Event) needed before any ML work.
- Whether to bundle D3 locally for offline use.

## Contradictions found
1. The project instructions say the Decisions Log is in the knowledge base; it is not.
2. The instructions list stack, multi-I/O, quantities, animation and persistence as open, but the code has already settled them (D3–D7).
3. All ML features in the ideas PDF are worker-centric; the data model has no workers.
4. The ideas PDF relies on cameras, wearables and barcode scanners; none are in the twin's parts list.
