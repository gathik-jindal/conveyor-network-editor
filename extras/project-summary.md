# Conveyor Belt IoT-ML Dashboard: one-page summary

**Team:** Pratham Shetty, Gathik Jindal · IIIT-Bangalore · December 2026
**Repository:** https://github.com/gathik-jindal/conveyor-network-editor · **License:** [not yet chosen]

**Status:** A hardware twin of this system is currently under development and in progress.

## Problem
Conveyor lines are tuned for a "median worker". The project ideas document describes the results: ergonomic injuries (one line may serve 20–40 different workers), cognitive overload on high-mix lines, late-shift fatigue and errors, and certification checks that fail on paper. It proposes IoT sensing and ML to adapt lines to people, in line with Industry 5.0's human-centric aims.

## What we built
A browser-based **Conveyor Network Editor** (HTML/CSS/JS + D3 v7, no backend):
- Stations with multi-item recipes (inputs → outputs, with quantities)
- Directed belts with editable speed (units/min) and a carried item
- Drag, zoom, pan, auto-arrange; autosave to the browser
- Named configurations with JSON export/import; a 17-station example network

## What is in progress
- **Hardware twin:** ESP32, RC522 RFID + NTAG213 tags, IR and slot sensors, and an L298-driven DC motor belt. Components are procured; wiring, firmware and the data link are not decided.

## What is planned (not built)
1. Live sensor events into the dashboard
2. Worker data model + skill-based routing (e.g. Hungarian assignment)
3. Competency, fatigue and compliance-anomaly models

## Key limitations
Single-browser storage, no flow calculation, no undo, light validation, no worker entity, no live data.

## Deliverables
Slide deck, user manual, report (IEEE references), source code, diagrams, screenshots, sample network JSON, design history.
