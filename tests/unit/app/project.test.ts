import { describe, expect, it } from 'vitest';
import { projectSchema } from '../../../src/contracts/project.ts';
import { suggestSlug, toSlug } from '../../../src/app/lib/slug.ts';

const base = {
  plate_project: 1, slug: 'cms', question: 'Q?', decision_maker: 'Manager', domain: 'healthcare',
  created: '2026-12-30T00:00:00Z', updated: '2026-12-30T00:00:00Z', step: 'data', data: null, clean: null,
};

describe('project.json', () => {
  it('needs a question and a decision maker (US-1)', () => {
    expect(projectSchema.safeParse(base).success).toBe(true);
    expect(projectSchema.safeParse({ ...base, question: '  ' }).success).toBe(false);
    expect(projectSchema.safeParse({ ...base, decision_maker: '' }).success).toBe(false);
  });
  it('refuses paths where a file name belongs', () => {
    const clean = { rows: 1, columns: 1, score: 1 };
    for (const file of ['../x.csv', 'a/b.csv', '..', 'a\\b.csv'])
      expect(projectSchema.safeParse({ ...base, clean: { ...clean, file } }).success).toBe(false);
    expect(projectSchema.safeParse({ ...base, clean: { ...clean, file: 'x.csv' } }).success).toBe(true);
    expect(projectSchema.safeParse({ ...base, slug: '../x' }).success).toBe(false);
  });
});

describe('folder names', () => {
  it('turns a Vietnamese question into a short folder name', () => {
    expect(suggestSlug('Bệnh viện nên xem lại bệnh nào trước?')).toBe('benh-vien-nen-xem-lai-benh');
    expect(toSlug('Đà Nẵng: Q4 -- 2026')).toBe('da-nang-q4-2026');
    expect(toSlug('???')).toBe('');
  });
});
