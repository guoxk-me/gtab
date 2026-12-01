import { expect, it } from 'vitest';
import en from '@/i18n/locales/en.json';
import zh from '@/i18n/locales/zh-CN.json';
it('provides matching English and Chinese interface messages', () => {
  expect(Object.keys(en.ui).sort()).toEqual(Object.keys(zh.ui).sort());
});
