import type { PlatformAdapter } from '@/platform';
import type { SliceKey, Slices } from '@/domain/model';
import { storageLock } from '@/platform/locks';
const journalKey = 'pending-restore';
type PreviousSlice = { key: SliceKey; previous: unknown };
export async function finishInterruptedRestore(platform: PlatformAdapter) {
  const journal = await platform.storage.get<PreviousSlice[]>(journalKey);
  if (!journal) return;
  for (const { key, previous } of journal) {
    if (previous === null) await platform.storage.remove(key);
    else await platform.storage.set(key, previous);
  }
  await platform.storage.remove(journalKey);
}
// AI modified: a rollback journal survives tab closure between independent platform writes.
export function replaceSlices(platform: PlatformAdapter, slices: Partial<Slices>) {
  return platform.locks.withLock(storageLock, async () => {
    await finishInterruptedRestore(platform);
    const keys = Object.keys(slices) as SliceKey[];
    const previous = await Promise.all(
      keys.map(async (key) => ({ key, previous: await platform.storage.get(key) })),
    );
    await platform.storage.set(journalKey, previous);
    try {
      for (const key of keys) await platform.storage.set(key, slices[key]);
      await platform.storage.remove(journalKey);
    } catch (error) {
      await finishInterruptedRestore(platform);
      throw error;
    }
  });
}
