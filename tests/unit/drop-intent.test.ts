import { dropIntent } from '@/domain/drop-intent';
import { expect, it } from 'vitest';
it('separates insertion, deliberate grouping and folder-internal sorting', () => {
  expect(dropIntent(0.25, 1000, true, false)).toBe('before');
  expect(dropIntent(0.75, 1000, true, false)).toBe('after');
  expect(dropIntent(0.5, 119, true, false)).toBeNull();
  expect(dropIntent(0.5, 120, true, false)).toBe('inside');
  expect(dropIntent(0.4, 999, false, false)).toBe('before');
});
