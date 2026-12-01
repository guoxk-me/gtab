import * as v from 'valibot';
import { schemas, type Slices } from './model';
import { isRecord, recoverPages } from './recovery';
import { issue, pageLinks } from './library';
const backupSchema = v.object({
  schemaVersion: v.literal(1),
  appVersion: v.string(),
  exportedAt: v.pipe(v.string(), v.isoTimestamp()),
  preferences: schemas.preferences,
  pages: schemas.pages,
  widgets: schemas.widgets,
});
export function backupContents(workspace: Slices, appVersion: string) {
  return {
    schemaVersion: 1 as const,
    appVersion,
    exportedAt: new Date().toISOString(),
    preferences: workspace.preferences,
    pages: workspace.pages,
    widgets: workspace.widgets,
  };
}
export function inspectBackup(contents: string) {
  let input: unknown;
  try {
    input = JSON.parse(contents);
  } catch {
    issue('badBackup');
  }
  if (isRecord(input) && typeof input.schemaVersion === 'number' && input.schemaVersion > 1)
    issue('futureBackup');
  const checked = v.safeParse(backupSchema, input);
  if (!checked.success)
    issue(
      checked.issues.some((error) => error.type === 'max_length') ? 'largeBackup' : 'badBackup',
    );
  const { preferences, widgets } = checked.output;
  const recovered = recoverPages(checked.output.pages);
  // AI modified: only navigation-safe links enter the restore preview; imported search history is never applied.
  const pages = recovered.slice;
  const summary = {
    pages: pages.pages.length,
    links: pages.pages.reduce((sum, page) => sum + pageLinks(page).length, 0),
    folders: pages.pages.reduce(
      (sum, page) => sum + page.items.filter((e) => e.kind === 'folder').length,
      0,
    ),
    widgets: widgets.widgets.length,
    skipped: recovered.skippedUnsafeLinks,
  };
  return { slices: { preferences, pages, widgets }, summary };
}
