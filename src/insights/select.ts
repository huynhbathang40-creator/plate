// Which facts the Insights list shows (docs/05 step 2: keep the top 5 to 8). Facts arrive ranked from the engine.
// A fact about a group of fewer than MIN_GROUP_ROWS rows is not shown at all: it says little and could point at one person.
import { MAX_FACTS, MIN_GROUP_ROWS } from '../contracts/insight.ts';
import type { InsightFact } from '../contracts/insight.ts';

export function selectFacts(facts: readonly InsightFact[]): InsightFact[] {
  // When the largest three groups hold about what any three would, the data is evenly spread and shares say nothing.
  const even = new Set(
    facts.flatMap((f) => {
      const v = (k: string) => (f.values[k]?.t === 'number' ? f.values[k].value : NaN);
      return f.kind === 'concentration_top3' && v('share') < (1.15 * v('top_n')) / v('n_groups') ? [f.columns[0]] : [];
    }),
  );
  return facts
    // A leader with a few percent leads nothing.
    .filter((f) => !(['concentration_top3', 'top_category_share'].includes(f.kind) && f.values.share?.t === 'number' && f.values.share.value < 0.1))
    .filter((f) => !['concentration_top3', 'top_category_share'].includes(f.kind) || !even.has(f.columns[0]))
    .filter((f) =>
      Object.values(f.values).every((v) => v.t !== 'label' || v.rows >= MIN_GROUP_ROWS),
    )
    .slice(0, MAX_FACTS);
}
