// Undo one cleaning step: the recipe without it. The raw file never changes, so the rest simply runs again.
import type { Recipe } from '../../contracts/recipe.ts';

export function withoutStep(recipe: Recipe, id: string): Recipe {
  const gone = recipe.steps.find((s) => s.id === id);
  if (!gone) return recipe;
  const steps = recipe.steps.filter((s) => s.id !== id);
  if (gone.op !== 'parse_date' && gone.op !== 'cast') return { ...recipe, steps };
  // The column goes back to text on purpose, so a replay does not ask about its date order again.
  const expected_columns = recipe.source.expected_columns.map((c) =>
    c.name === gone.column ? { name: c.name, type: 'text' as const, keep_as_text: true as const } : c,
  );
  return { ...recipe, steps, source: { ...recipe.source, expected_columns } };
}
