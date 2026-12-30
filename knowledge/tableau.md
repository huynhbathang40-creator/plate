# Tableau patterns that worked

Taken on 2026-12-30 from Viktor's published dashboard
[Hospital Readmissions](https://public.tableau.com/app/profile/hu.nh.b.th.ng/viz/hospital_readmissions_17986429108630/HospitalReadmissions).
Field rules marked (Help) come from Tableau Help through the notes in Mise.

## Layout that works
Fixed size 1200 x 980. From top to bottom:

| Band | Height | Content |
|---|---|---|
| Header | 9% | The question as title, one line of context, two parameter menus on the right |
| KPIs | 10% | Four text sheets: selected group, benchmark, count, impact |
| Main row | 39% | Left: comparison by category. Right: Top 12 list that drives the detail |
| Detail row | 36% | Left: selected item against its group. Right: ranking with the selection highlighted |
| Footer | 7% | Source, formula, limits |

Two colours carry meaning: blue `#1f5f8b` is the selection, orange `#e07b39` is the benchmark. Everything else is grey or
dark text `#22303c`.

Known weak point: a fixed 1200 px layout is hard to read on a phone. Add a phone layout in Tableau, or link to a screenshot
and summary on the public site.

## Reusable calculated fields
Replace the field names. Create the parameters `Select Group`, `Select Category` and `Selected Item` first.

```text
// Flag that keeps missing values missing (not 0)
IF [ratio] > 1 THEN 1
ELSEIF NOT ISNULL([ratio]) THEN 0
END

// Share for the selected group: divides by published scores only
SUM(IF [group] = [Select Group] THEN [Flag] END)
/ COUNT(IF [group] = [Select Group] THEN [ratio] END)

// Benchmark share for everyone
SUM([Flag]) / COUNT([ratio])

// Distinct items that have a score in the selected group
COUNTD(IF [group] = [Select Group] AND NOT ISNULL([ratio]) THEN [item_id] END)

// Measure that follows both menus
IF [group] = [Select Group]
AND ([Select Category] = "All" OR [category] = [Select Category])
THEN [impact] END

// Label that says when data is missing
IFNULL(STR(ROUND(AVG([ratio]), 2)), "Not reported")

// Group average that ignores the item filter
{ FIXED [group], [category] : AVG([ratio]) }

// Unique, readable name when names repeat
[item_name] + " (" + [item_id] + ")"
```

Why these work:
- The share divides two aggregates. Averaging row percentages would give a wrong answer.
- `FIXED` ignores ordinary view filters, but not context, data source or extract filters (Help).
- A name plus its ID stops Tableau from merging two items that share a name.

## Interactions
- Two list parameters, for group and category, shown as compact menus.
- One parameter action on the Top 12 sheet: selecting a row sets `Selected Item`; clearing it keeps the last choice.

## Comparison chart: bar and dot
Put the selected share and the benchmark side by side on Columns, make it a dual axis, synchronize the axes, and hide the
second header. Bar for the selection, circle for the benchmark. Sort by the selected share, descending.

## Making a .twb with code
A `.twb` is an XML text file, so code can write it. `templates/tableau/reference.twb` is a cleaned copy of the published
workbook. Its order is: `preferences`, `style`, `datasources`, `actions`, `worksheets`, `dashboards`, `windows`.

- Fields have short internal names such as `[c_st]` and a readable `caption`.
- Each field on a shelf needs a `column-instance`, such as `[none:condition:nk]` or `[usr:c_st:qk]`.
- Each worksheet repeats the definition of every field it uses in `datasource-dependencies`.
- Dashboard zones use a grid of 100,000 by 100,000, whatever the pixel size.
- Every worksheet needs a matching `window`.
- The published copy uses a `.hyper` extract; its original source was a CSV.

**Status: the published workbook works. Generating a new one from this template is not tested.** Test it in Tableau
Desktop Public Edition before promising it. If it fails, deliver the CSV, the fields above and a build guide.

## Before Viktor publishes
1. Compare every number with `expected-values.md`, for the default menus and one other choice.
2. Pick an item with missing data. It must say "Not reported".
3. Check spelling, period, source, and the description on Tableau Public.
4. Decide whether visitors may download the workbook. If they may, they also get the data inside it.
