# Plate

Turns a data file into a finished portfolio project. This version has three steps: question, data and cleaning.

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
later): open it in Safari, then Share > Add to Home Screen. On the iPhone, projects are kept inside that app only, and files
may be up to 50 MB. Nothing is uploaded, so projects do not sync between devices.

## Limits

- CSV files up to 500 MB. Excel files must be saved as CSV first.
- Only Chrome on a computer can save to a folder. Other browsers keep projects in their own storage.
