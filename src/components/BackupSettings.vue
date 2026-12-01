<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useWorkspace } from '@/stores/workspace';
import { useFeedback } from '@/stores/feedback';
import { useCommand } from '@/composables/use-command';
import { usePlatform } from '@/platform';
import { backupContents, inspectBackup } from '@/domain/backup';
import { initialWorkspace, type Slices, type SliceKey } from '@/domain/model';
import { issue } from '@/domain/library';
import { loadWorkspace, storageLock } from '@/services/persistence';
import { replaceSlices } from '@/services/restore';
const emit = defineEmits<{ reset: [] }>();
const store = useWorkspace(),
  feedback = useFeedback(),
  platform = usePlatform(),
  { t } = useI18n(),
  run = useCommand();
const includeHistory = ref(false),
  busy = ref(false);
async function exportBackup() {
  if (busy.value) return;
  busy.value = true;
  await run(async () => {
    const snapshot = store.temporary
      ? { workspace: store.workspace, disabled: false }
      : await platform.locks.withLock(storageLock, () => loadWorkspace(platform));
    if (snapshot.disabled) issue('saveFailed');
    const backup = backupContents(snapshot.workspace, platform.runtime.version);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gtab-backup-' + backup.exportedAt.slice(0, 10) + '.json';
    try {
      a.click();
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }, t('ui.exported'));
  busy.value = false;
}
async function restore(slices: Partial<Slices>) {
  await replaceSlices(platform, slices);
  for (const key of Object.keys(slices) as SliceKey[]) {
    const slice = slices[key];
    if (slice) store.apply(key, slice);
  }
}
async function readFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file || busy.value) return;
  input.value = '';
  busy.value = true;
  await run(
    async () => {
      const backup = inspectBackup(await file.text());
      if (
        (await feedback.ask(t('ui.recover'), t('ui.summary', backup.summary), t('ui.overwrite'))) <
        0
      )
        return;
      await restore(backup.slices);
      feedback.notify(t('ui.recovered'));
    },
    undefined,
    'restoreFailed',
  );
  busy.value = false;
}
async function reset() {
  if (busy.value) return;
  const answer = await feedback.ask(
    t('ui.reset'),
    t('ui.resetQuestion'),
    t('ui.export'),
    t('ui.reset'),
  );
  if (answer === 0) {
    await exportBackup();
    return;
  }
  if (answer !== 1) return;
  busy.value = true;
  const { preferences, pages, widgets, history } = initialWorkspace();
  if (
    await run(
      () => restore({ preferences, pages, widgets, ...(includeHistory.value ? { history } : {}) }),
      t('ui.resetDone'),
    )
  )
    emit('reset');
  busy.value = false;
}
// AI modified: preview and confirmation happen before changing the active workspace.
</script>
<template>
  <section class="section-card">
    <h3>{{ t('ui.backupTitle') }}</h3>
    <small>{{ t('ui.backupPrivacy') }}</small>
    <div class="actions">
      <button class="btn btn-secondary" :disabled="busy" @click="exportBackup">
        {{ t('ui.export') }}
      </button>
      <label class="btn btn-secondary upload"
        >{{ t('ui.recover')
        }}<input
          class="sr-only"
          type="file"
          accept="application/json,.json"
          :disabled="busy"
          @change="readFile"
      /></label>
    </div>
  </section>
  <section class="section-card danger-zone">
    <h3>{{ t('ui.reset') }}</h3>
    <p>{{ t('ui.resetQuestion') }}</p>
    <label><input v-model="includeHistory" type="checkbox" /> {{ t('ui.includeHistory') }}</label
    ><button class="btn btn-danger-soft" :disabled="busy" @click="reset">
      {{ t('ui.reset') }}
    </button>
  </section>
</template>
<style scoped>
.danger-zone {
  border-color: color-mix(in srgb, var(--gtab-danger) 30%, transparent);
}
.danger-zone label {
  font-size: 0.84rem;
}
.danger-zone input {
  accent-color: var(--gtab-accent);
}
.upload {
  cursor: pointer;
}
.upload:focus-within {
  outline: 2px solid var(--gtab-focus-ring);
}
</style>
