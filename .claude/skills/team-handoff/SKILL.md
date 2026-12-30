---
name: team-handoff
description: "How Plate agents report back to the main session. Use at the end of every task or when blocked."
user-invocable: false
---

# Team handoff

Agents do not call each other. End your final message with this block:

```markdown
## Handoff
- Status: done | blocked | needs Viktor
- Summary: <1-3 lines>
- Files changed: <paths, or "none">
- Decisions made: <what others must respect, or "none">
- Next: <agent> -> <one-line task>
- Questions for Viktor: <only what docs/decisions.md does not answer>
- Checked: <what you ran and the result; "not run" and why>
```

Rules:
1. The next agent starts cold. Name files and KPIs exactly.
2. Report a failed check as failed and a skipped step as skipped.
3. If a decision blocks you, say so. Do not work around it.
4. Stay in your role; suggest work for others under "Next".
