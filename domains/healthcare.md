# Healthcare: US hospital quality
Last checked: 2026-12-30. First used in: `cms-readmissions`.

## Decisions people make
Roles are assumptions until someone in the industry confirms them.
- A hospital quality director chooses which condition to review first.
- A finance lead estimates exposure to Medicare payment reductions.
- A state or regional group looks for where the problem is concentrated.

## Common KPIs
| KPI | Formula | Good direction | Source |
|---|---|---|---|
| Excess readmission ratio (ERR) | predicted readmission rate / expected readmission rate | Down; 1.0 means as expected | [CMS program page](https://www.cms.gov/medicare/quality/value-based-programs/hospital-readmissions) |
| Share above expected | scores with ERR > 1.0 / scores published | Down | Project KPI, not a CMS measure |
| Estimated excess readmissions | discharges x (predicted rate - expected rate) / 100, only where ERR > 1.0 | Down | Project estimate, not a CMS figure |
| Payment adjustment factor | 1 - payment reduction; from 0.97 to 1.0 | Up | [CMS program page](https://www.cms.gov/medicare/quality/value-based-programs/hospital-readmissions) |

The program has six measures: heart attack, heart failure, pneumonia, COPD, coronary bypass surgery, and elective hip or
knee replacement.

## Public data
| Dataset | Owner | What one row is | Link |
|---|---|---|---|
| Hospital Readmissions Reduction Program | CMS | One hospital and one measure | [data.cms.gov](https://data.cms.gov/provider-data/dataset/9n3s-kdb3) |

## Traps
1. **A ratio above 1.0 is not a penalty.** A measure counts only if the hospital has at least 25 eligible discharges and
   its ERR is above the median of its peer group. There are five peer groups, based on the share of dually eligible
   patients. The total reduction is capped at 3%. ([CMS FY 2027 infographic](https://www.cms.gov/files/document/fy-2027-hrrp-infographic-pdf.pdf))
2. **FY 2026 and FY 2027 are not directly comparable.** From FY 2027 CMS uses Medicare Advantage as well as
   fee-for-service data ([infographic](https://www.cms.gov/files/document/fy-2027-hrrp-infographic-pdf.pdf)), and the period
   changes from three years to two ([42 CFR 412.152](https://www.ecfr.gov/current/title-42/chapter-IV/subchapter-B/part-412/subpart-I)).
   Do not draw a trend line across them without saying so.
3. **Missing is not zero.** In the FY 2026 file, 6,610 of 18,330 rows have no ratio. Show "Not reported" and leave them out
   of averages.
4. **Some ratios have no discharge count.** They are missing from the excess estimate, so the estimate is too low.
5. **Program year is not data year.** The FY 2026 file covers July 2021 to June 2024. Show the data period on every page.
6. **Count hospitals by facility ID, not name.** Names repeat and contain typing errors.
7. **The file shows where, not why.** It has no causes and no confidence intervals.

## Example questions
- Which condition should a state's hospitals review first?
- How concentrated are estimated excess readmissions?
- How does one hospital compare with its state, condition by condition?

## Check values for `cms-readmissions` (FY 2026 file)
Recalculated on 2026-12-30 from the data inside the published Tableau workbook.

| Check | Value |
|---|---|
| Rows / hospitals / rows with a ratio | 18,330 / 3,055 / 11,720 |
| Florida: scores, share above 1.0, hospitals scored | 771 / 57.5% / 164 |
| US: share above 1.0 | 48.1% |
| Heart failure: Florida / US | 67.1% / 48.9% |
| Florida estimated excess readmissions | 1,422 |

## Not sure
- How large an ERR difference matters in practice. The file does not say.
