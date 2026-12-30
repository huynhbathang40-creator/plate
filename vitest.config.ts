import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['tests/unit/**/*.test.ts', 'tests/golden/**/*.test.ts'], testTimeout: 60_000,
    // One Excel test writes its own workbook with SheetJS, which stores dates in local time. The reader does not use it.
    env: { TZ: 'UTC' } },
});
