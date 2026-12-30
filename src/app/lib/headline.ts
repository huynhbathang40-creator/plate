// The one thing to know about a file: its costliest quality issue, in the order the Health Score ranks them.
import type { IssueId } from '../../contracts/health-config.ts';
import type { Profile } from '../../contracts/profile.ts';

export interface Problem {
  id: IssueId;
  affected: number;
  columns: string[];
}

export function problems(profile: Profile): Problem[] {
  return profile.health.issues
    .filter((h) => h.affected > 0)
    .sort((a, b) => b.penalty - a.penalty)
    .map((h) => ({
      id: h.id,
      affected: h.affected,
      columns: [
        ...new Set(
          profile.issues.flatMap((i) => (i.id === h.id && i.affected_count > 0 && i.column !== null ? [i.column] : [])),
        ),
      ],
    }));
}

/** Empty cells per column, most first. */
export const gapsByColumn = (profile: Profile): { column: string; n: number }[] =>
  profile.columns
    .filter((c) => c.missing > 0)
    .sort((a, b) => b.missing - a.missing)
    .map((c) => ({ column: c.name, n: c.missing }));

export type Headline =
  | { kind: 'missing_values'; column: string; n: number; rows: number }
  | { kind: 'duplicate_rows'; n: number }
  | { kind: 'wrong_or_mixed_types' | 'outliers' | 'inconsistent_categories'; column: string; n: number }
  | { kind: 'structure' }
  | { kind: 'none' };

export function headline(profile: Profile): Headline {
  const top = problems(profile)[0];
  if (!top) return { kind: 'none' };
  if (top.id === 'missing_values') {
    // A gap in a number changes results, so numeric columns come before notes and other text.
    const gaps = profile.columns.filter((c) => c.missing > 0).sort((a, b) => b.missing - a.missing);
    const c = gaps.find((x) => x.dominant_type === 'number') ?? gaps[0];
    return c ? { kind: 'missing_values', column: c.name, n: c.missing, rows: profile.rows } : { kind: 'none' };
  }
  if (top.id === 'duplicate_rows') return { kind: 'duplicate_rows', n: top.affected };
  if (top.id === 'structure') return { kind: 'structure' };
  const worst = profile.issues
    .filter((i) => i.id === top.id && i.column !== null)
    .sort((a, b) => b.affected_count - a.affected_count)[0];
  return worst?.column ? { kind: top.id, column: worst.column, n: worst.affected_count } : { kind: 'structure' };
}
