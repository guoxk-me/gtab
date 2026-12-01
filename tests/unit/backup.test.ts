import { expect, it, vi } from 'vitest';
import { initialWorkspace } from '@/domain/model';
import { backupContents, inspectBackup } from '@/domain/backup';
import { replaceSlices } from '@/services/restore';
import { createWebPlatform } from '@/platform/web';
it('round trips only allowed slices and reports unsafe URLs', () => {
  const snapshot = initialWorkspace();
  snapshot.history.items.push({ query: 'private search', at: 1 });
  const backup = backupContents(snapshot, '1');
  expect(JSON.stringify(backup)).not.toContain('private search');
  backup.pages.pages[0]!.items.push({ id: 'bad', name: 'no', kind: 'link', url: 'file:///secret' });
  expect(inspectBackup(JSON.stringify(backup)).summary).toMatchObject({ links: 3, skipped: 1 });
  expect(() => inspectBackup('{"schemaVersion":2}')).toThrow('futureBackup');
});
it('rolls back a partially written restore', async () => {
  localStorage.clear();
  const p = createWebPlatform();
  const slices = initialWorkspace();
  await p.storage.set('preferences', slices.preferences);
  const set = p.storage.set.bind(p.storage);
  let failed = false;
  vi.spyOn(p.storage, 'set').mockImplementation(async (key, slice) => {
    if (key === 'widgets' && !failed) {
      failed = true;
      throw Error('quota');
    }
    await set(key, slice);
  });
  await expect(
    replaceSlices(p, {
      preferences: { ...slices.preferences, theme: 'dark' },
      widgets: slices.widgets,
    }),
  ).rejects.toThrow();
  expect(await p.storage.get('preferences')).toEqual(slices.preferences);
  expect(await p.storage.get('pending-restore')).toBeNull();
});
