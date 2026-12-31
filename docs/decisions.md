# Decisions

Viktor's decisions. They override every other file. Add new rows; never rewrite an old one, mark it replaced.

| # | Date | Decision |
|---|---|---|
| D1 | 2026-12-30 | The name is **Plate**. |
| D2 | 2026-12-30 | The app is in Vietnamese and English. The public site is in English only. |
| D3 | 2026-12-30 | Viktor uses **Chrome on the MacBook**, so the app can save straight into a project folder. |
| D4 | 2026-12-30 | Two GitHub repos: `plate` (private: app, team, projects) and `portfolio` (public: finished projects, GitHub Pages). Create them only when Viktor says so. |
| D5 | 2026-12-30 | No Supabase, no accounts, no Netlify, no Claude API inside the app. |
| D6 | 2026-12-30 | Data is stored on the MacBook in project folders. Raw files never go to GitHub. |
| D7 | 2026-12-30 | The iPhone is for viewing published projects only. |
| D8 | 2026-12-30 | Four agents: `ba`, `analyst`, `dashboard`, `qa`. The main session leads and writes code. |
| D9 | 2026-12-30 | Analysis is **not limited to finance**. Industry knowledge lives in domain packs. |
| D10 | 2026-12-30 | The first test project is CMS hospital readmissions. The second is in finance. |
| D11 | 2026-12-30 | Reuse Mise's engine, chart picker, exporters and tests. Drop everything that needs a server. |
| D12 | 2026-12-30 | The published CMS dashboard is the reference for Tableau work (`knowledge/tableau.md`). |
| D13 | 2026-12-30 | Style: Minimalism with the Mocha palette. Rules are in `docs/ux/visual-system.md`. |
| D14 | 2026-12-30 | Logo A: "plate" drawn in one line weight with a filled dot in the p. Claude's pick after "okie hãy tiến hành"; Viktor can still change it. |
| D15 | 2026-12-30 | The app runs from the MacBook with `node start.mjs` (localhost only). Its security policy blocks requests to any other address. |
| D16 | 2026-12-30 | Viktor wants many file types. Plate reads CSV, TSV, TXT, XLSX, XLSM, JSON and JSON Lines. Excel uses Plate's own small reader (`src/engine/ingest/xlsx.ts`, values only) instead of SheetJS 0.18.5, which has known vulnerabilities and now only writes test workbooks. |
| D17 | 2026-12-30 | Viktor wants Plate on GitHub so he can use it on the MacBook and the iPhone. This replaces D7. GitHub Pages serves the app; projects are never uploaded and do not sync between devices. |
| D18 | 2026-12-30 | Analysis and Dashboard work like Mise, plus: a comparison that answers the project's question, the source of every number, and a dashboard Viktor can edit. Rates and ratios are averaged, never added up. |
| D19 | 2026-12-31 | The BA techniques from Viktor's courses become forms that the person fills in, built in four phases. Phase 1: goals, scope, stakeholder map, RACI, open questions, data dictionary, KPIs, and conditions that make a step done. Viktor tries each phase before the next one starts. |
