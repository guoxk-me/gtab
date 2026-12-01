import * as v from 'valibot';
import { resolveLocale } from '@/i18n';

export const limits = {
  pages: 12,
  entries: 48,
  folder: 24,
  history: 50,
  suggestions: 8,
  title: 30,
  folderTitle: 20,
  pageTitle: 12,
} as const;
export const engines = ['google', 'bing', 'baidu', 'duckduckgo'] as const;
const id = v.pipe(v.string(), v.nonEmpty());
const version = v.literal(1);
const title = (max: number) => v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(max));
export const linkSchema = v.object({
  kind: v.literal('link'),
  id,
  name: title(limits.title),
  url: v.string(),
});
const folderSchema = v.object({
  kind: v.literal('folder'),
  id,
  name: title(limits.folderTitle),
  links: v.pipe(v.array(linkSchema), v.maxLength(limits.folder)),
});
export const entrySchema = v.variant('kind', [linkSchema, folderSchema]);
export const pageSchema = v.object({
  id,
  name: title(limits.pageTitle),
  items: v.pipe(v.array(entrySchema), v.maxLength(limits.entries)),
});
export const clockSchema = v.object({ kind: v.literal('clock'), showSeconds: v.boolean() });
const time = v.pipe(v.string(), v.regex(/^([01]\d|2[0-3]):[0-5]\d$/));
export const workSchema = v.pipe(
  v.object({
    kind: v.literal('work'),
    start: time,
    end: time,
    days: v.pipe(
      v.array(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(6))),
      v.nonEmpty(),
    ),
  }),
  v.check((schedule) => schedule.end > schedule.start),
);
export const preferencesSchema = v.object({
  schemaVersion: version,
  searchEngine: v.picklist(engines),
  theme: v.picklist(['system', 'light', 'dark']),
  locale: v.picklist(['system', 'zh-CN', 'en']),
  reducedMotion: v.picklist(['system', 'on', 'off']),
});
export const schemas = {
  preferences: preferencesSchema,
  pages: v.object({
    schemaVersion: version,
    activePageId: id,
    pages: v.pipe(v.array(pageSchema), v.minLength(1), v.maxLength(limits.pages)),
  }),
  widgets: v.object({
    schemaVersion: version,
    widgets: v.pipe(
      v.array(v.union([clockSchema, workSchema])),
      v.maxLength(2),
      v.check((widgets) => new Set(widgets.map((widget) => widget.kind)).size === widgets.length),
    ),
  }),
  history: v.object({
    schemaVersion: version,
    items: v.pipe(
      v.array(v.object({ query: v.pipe(v.string(), v.nonEmpty()), at: v.number() })),
      v.maxLength(limits.history),
    ),
  }),
  meta: v.object({ schemaVersion: version, welcomed: v.boolean(), editTipSeen: v.boolean() }),
};
export type Slices = { [K in keyof typeof schemas]: v.InferOutput<(typeof schemas)[K]> };
export type SliceKey = keyof Slices;
export type QuickPage = v.InferOutput<typeof pageSchema>;
export type Entry = v.InferOutput<typeof entrySchema>;
export type Link = v.InferOutput<typeof linkSchema>;
export type Widget = Slices['widgets']['widgets'][number];
export type Engine = Slices['preferences']['searchEngine'];
// AI modified: stable starter IDs allow two fresh tabs to edit the same default page.
export function initialWorkspace(): Slices {
  return {
    preferences: {
      schemaVersion: 1,
      theme: 'system',
      locale: 'system',
      reducedMotion: 'system',
      searchEngine: 'google',
    },
    pages: {
      schemaVersion: 1,
      activePageId: 'home',
      pages: [
        {
          id: 'home',
          name: resolveLocale() === 'zh-CN' ? '常用' : 'Home',
          items: ['GitHub', 'Google', 'Notion'].map((name, i) => ({
            kind: 'link',
            name,
            id: 'starter-' + i,
            url: ['https://github.com/', 'https://www.google.com/', 'https://www.notion.so/'][i]!,
          })),
        },
      ],
    },
    widgets: { schemaVersion: 1, widgets: [{ kind: 'clock', showSeconds: true }] },
    history: { schemaVersion: 1, items: [] },
    meta: { schemaVersion: 1, welcomed: false, editTipSeen: false },
  };
}
