---
name: project-folder
description: "The layout of one Plate portfolio project: which file holds what, who writes it, and what may be public. Use before reading or writing anything in projects/."
---

# Project folder

```text
projects/<slug>/
  project.json          written by the app: question, decision maker, domain, current step, file facts, chosen comparison
  ba.json               written by the app: goals, scope, assumptions, risks, stakeholders, RACI, open questions, data dictionary, KPI definitions, approvals
  brief.md              question, decision maker, stakeholders, scope, limits, user stories
  kpis.json             KPI definitions and values
  recipe.json           cleaning steps and the dashboard layout, written by the app
  data/raw/             original files: never edited, never on GitHub
  data/clean/           cleaned files: on GitHub only if the source data is public
  analysis/             scripts that run again from data/raw/
  insights.md           3-5 insights
  dashboard/            clean CSV, calculated_fields.md, build-guide.md, expected-values.md, workbook
  qa-report.md          last QA result
  case-study.md         full story in English
  updates/YYYY-MM-DD.md one-page project update in English
```

The app creates `brief.md` with the question and decision maker, then never touches it again; `ba` completes it.
If the question in `project.json` changed since, `project.json` is right. When `ba.json` has goals, scope or stakeholders,
they are Viktor's own and win over `brief.md`. Agents never edit `project.json`, `ba.json` or `recipe.json`.

`<slug>` is lowercase words with hyphens, for example `cms-readmissions`.

## kpis.json

```json
{
  "data_is_public": true,
  "source": { "name": "", "url": "", "period_start": "", "period_end": "" },
  "kpis": [
    {
      "id": "share_above_expected",
      "label": "Hospitals above expected",
      "meaning": "Share of scored hospitals with a ratio above 1.0",
      "formula": "count(ratio > 1.0) / count(ratio is not null)",
      "unit": "percent",
      "grain": "hospital and condition",
      "good_direction": "down",
      "value": null,
      "script": "analysis/kpis.py"
    }
  ]
}
```

Entries with `"script": "plate-app"` come from the KPI screen: the app replaces them, so never edit them. All other entries
are yours and the app leaves them alone. A share there is a number from 0 to 1.

`ba` fills everything except `value` and `script`. `analyst` fills those two. `null` means not calculated yet.

## insights.md, one block per insight

```markdown
### <finding in one sentence, with its number>
- So what: <why it matters to the decision maker>
- Now what: <recommended action>
- Label: Fact | Assumption | Needs validation
- KPI: <id from kpis.json>
- Caveat: <what could change this>
```

## updates/YYYY-MM-DD.md

One page: what changed, main result, limits, next step, and one CV line. The CV line says what Viktor did and names
the tools. It uses only results that passed QA.

## Finished means

`qa-report.md` says `READY`, and no number changed after it.
