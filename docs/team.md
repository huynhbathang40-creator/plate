# Team

Who owns what, so Viktor knows whom to ask.

| Agent | Owns in `projects/<slug>/` | Never does |
|---|---|---|
| `ba` (An) | `brief.md`, `kpis.json` definitions | Analyse data, invent interviews |
| `analyst` (Linh) | `analysis/`, `insights.md`, `kpis.json` values | Change raw files, design dashboards |
| `dashboard` (Minh) | `dashboard/` | Change a KPI definition or value |
| `qa` (Tess) | Nothing: it reports, the lead saves `qa-report.md` | Fix what it finds |
| Main session | `case-study.md`, `updates/`, `qa-report.md`, app code | Publish or push without Viktor's yes |

## Knowledge

| File | Read by |
|---|---|
| `domains/healthcare.md`, `domains/finance.md` | `ba`, `analyst`; `qa` for check values |
| `knowledge/tableau.md`, `templates/tableau/reference.twb` | `dashboard` |

## Models

| Agent | Model | Why |
|---|---|---|
| `ba` | sonnet | Structured writing with a clear method |
| `analyst` | opus | A plausible but wrong method is costly and hard to notice |
| `dashboard` | sonnet | Follows defined KPIs and chart rules; QA checks the numbers |
| `qa` | sonnet | Evidence-based checks; the recalculation carries the weight |

To save tokens, change `analyst` to `sonnet` in `.claude/agents/analyst.md` for simple projects.

## Example requests

- "@agent-ba write the brief for a retail churn project"
- "@agent-analyst find what drives the difference between regions"
- "@agent-dashboard plan the Tableau sheets for the approved insights"
- "@agent-qa check this project before I publish"
