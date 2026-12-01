import { defineStore } from 'pinia';
import { shallowRef, onScopeDispose, ref } from 'vue';
import { usePlatform } from '@/platform';
import { initialWorkspace, type SliceKey, type Slices } from '@/domain/model';
import {
  changeSlice,
  loadWorkspace,
  sliceKeys,
  readSlice,
  storageLock,
  storageProblem,
} from '@/services/persistence';
import { WorkspaceIssue } from '@/domain/library';
export { WorkspaceIssue };
export const useWorkspace = defineStore('workspace', () => {
  const platform = usePlatform();
  const workspace = shallowRef(initialWorkspace());
  const ready = ref(false);
  const warning = ref('');
  const subscriptions: (() => void)[] = [];
  const editCount = ref(0);
  const temporary = ref(false);
  let starting: Promise<void> | undefined;
  function apply<K extends SliceKey>(key: K, slice: Slices[K]) {
    workspace.value = { ...workspace.value, [key]: slice };
  }
  function start() {
    return (starting ??= platform.locks.withLock(storageLock, async () => {
      const loaded = await loadWorkspace(platform);
      workspace.value = loaded.workspace;
      temporary.value = loaded.disabled;
      warning.value = loaded.disabled ? 'disabled' : loaded.corrupted ? 'corrupted' : '';
      for (const key of sliceKeys) {
        subscriptions.push(
          platform.storage.watch(key, () => {
            void refresh(key);
          }),
        );
      }
      ready.value = true;
    }));
  }
  async function refresh(key: SliceKey) {
    try {
      await platform.locks.withLock(storageLock, async () => {
        if (temporary.value) return;
        const recovered = await readSlice(platform, key);
        apply(key, recovered.slice);
        if (recovered.corrupted) warning.value = 'corrupted';
      });
    } catch {
      warning.value = 'disabled';
    }
  }
  async function edit<K extends SliceKey>(key: K, mutation: (slice: Slices[K]) => void) {
    try {
      if (temporary.value) {
        const current = structuredClone(workspace.value[key]);
        mutation(current);
        apply(key, current);
      } else {
        apply(key, await changeSlice(platform, key, mutation));
        if (warning.value === 'quota') warning.value = '';
      }
      if (key === 'pages' || key === 'widgets') editCount.value++;
    } catch (error) {
      if (error instanceof WorkspaceIssue) throw error;
      const reason = storageProblem(error);
      if (reason === 'disabled') temporary.value = true;
      if (reason === 'disabled' || reason === 'quota') warning.value = reason;
      throw new WorkspaceIssue(reason);
    }
  }
  // AI modified: re-read under the write lock for events arriving out of order from other tabs.
  onScopeDispose(() => subscriptions.forEach((stop) => stop()));
  return { workspace, ready, warning, temporary, editCount, start, edit, apply };
});
