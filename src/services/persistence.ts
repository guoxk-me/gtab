import { finishInterruptedRestore } from './restore';
import type { PlatformAdapter } from '@/platform';
import { initialWorkspace, type SliceKey, type Slices } from '@/domain/model';
import { recoverSlice } from '@/domain/recovery';
export { storageLock } from '@/platform/locks';
import { storageLock } from '@/platform/locks';
export const sliceKeys = Object.keys(initialWorkspace()) as SliceKey[];
export function storageProblem(error: unknown) {
  const description = error instanceof Error ? error.name + ' ' + error.message : String(error);
  return /quota/i.test(description)
    ? 'quota'
    : /security|denied|disabled/i.test(description)
      ? 'disabled'
      : 'saveFailed';
}
export async function readSlice<K extends SliceKey>(platform: PlatformAdapter, key: K) {
  try {
    return recoverSlice(key, await platform.storage.get<unknown>(key));
  } catch (error) {
    if (error instanceof SyntaxError) return { slice: initialWorkspace()[key], corrupted: true };
    throw error;
  }
}
export async function loadWorkspace(platform: PlatformAdapter) {
  const workspace = initialWorkspace();
  try {
    await finishInterruptedRestore(platform);
  } catch {
    return { workspace, corrupted: false, disabled: true };
  }
  let corrupted = false,
    disabled = false;
  async function load<K extends SliceKey>(key: K) {
    try {
      const recovered = await readSlice(platform, key);
      workspace[key] = recovered.slice;
      corrupted ||= recovered.corrupted;
    } catch {
      disabled = true;
    }
  }
  await Promise.all(sliceKeys.map(load));
  return { workspace, corrupted, disabled };
}
// AI modified: all writes share a lock so a restore cannot interleave with edits in another tab.
export function changeSlice<K extends SliceKey>(
  platform: PlatformAdapter,
  key: K,
  edit: (current: Slices[K]) => void,
) {
  return platform.locks.withLock(storageLock, async () => {
    await finishInterruptedRestore(platform);
    const { slice } = await readSlice(platform, key);
    edit(slice);
    await platform.storage.set(key, slice);
    return slice;
  });
}
