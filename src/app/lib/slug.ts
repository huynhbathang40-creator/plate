export const toSlug = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');

/** A short folder name from the question: its first six words. */
export const suggestSlug = (question: string): string => toSlug(question.trim().split(/\s+/).slice(0, 6).join(' '));
