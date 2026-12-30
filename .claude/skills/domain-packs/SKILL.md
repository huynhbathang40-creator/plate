---
name: domain-packs
description: "Industry knowledge for Plate projects. Use when a project starts in an industry, when a KPI needs an industry definition, or to add a new industry."
---

# Domain packs

Plate works in any industry. The method stays the same; the pack adds what is special about the industry.
Each pack is one file: `domains/<industry>.md`. Adding an industry means adding a file, never changing code.

Read only the pack for the current project. No pack yet? `ba` drafts one, Viktor approves the KPI definitions, then
analysis starts.

## Template

```markdown
# <Industry>
Last checked: YYYY-MM-DD

## Decisions people make
<who decides what>

## Common KPIs
| KPI | Formula | Good direction | Source |

## Public data
| Dataset | Owner | What one row is | Link |

## Traps
<how people misread numbers in this industry>

## Example questions
<three to five questions that data can answer>

## Not sure
<claims without a good source>
```

## Rules
1. Keep a pack under about 150 lines.
2. Every KPI definition and every trap has a source link, or goes under "Not sure".
3. A pack does not replace an expert. Say so when a decision has real consequences.
4. When a project teaches something new, add it to the pack with its source.
