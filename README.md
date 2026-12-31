# Plate

Turns a data file into a finished portfolio project. This version has five steps: question, data, cleaning, analysis and dashboard.

## Run it on the MacBook

Needs Node 20 or newer (`node --version`) and Google Chrome.

```bash
cd path/to/plate
node start.mjs
```

Chrome opens http://localhost:4300. Keep the Terminal window open; press Control+C to stop. On the first visit choose this
`plate` folder. Projects are saved in `plate/projects/`.

## Work on the code

```bash
npm install
npm run dev
npm run check
```

`npx playwright install chromium` is needed once before the browser tests.

## Use it from GitHub Pages

Every push to `main` publishes the app. MacBook: open the site in Chrome and choose the `plate` folder. iPhone (iOS 26 or
later): open it in Safari, then Share > Add to Home Screen. On the iPhone, projects are kept inside that app only, and limits
are lower. Nothing is uploaded, so projects do not sync between devices.

## Business analysis forms

Each step says what makes it done. The Question step has goals, scope, a stakeholder map, RACI and open questions; Data has
a data dictionary; Analysis has KPI definitions. All forms are saved in the project's `ba.json`. Plate checks that they are
complete and agree with each other. It cannot tell whether what you wrote is true.

## Limits

- CSV, TSV and TXT up to 500 MB. XLSX, XLSM, JSON and JSON Lines up to 50 MB. On a phone: 50 MB and 10 MB.
- Old .xls files and workbooks with a password must be saved as .xlsx first.
- A KPI is a count, total, average or share of one table. A ratio of two totals is not supported yet.
- One sheet per project. Formulas are read as their last saved values.
- Only Chrome on a computer can save to a folder. Other browsers keep projects in their own storage.
