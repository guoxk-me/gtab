<script setup lang="ts">
import ChoiceSegments from './ChoiceSegments.vue';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useWorkspace } from '@/stores/workspace';
import { usePlatform } from '@/platform';
import { useFeedback } from '@/stores/feedback';
import { importBookmarks } from '@/domain/bookmarks';
import { useCommand } from '@/composables/use-command';
const platform = usePlatform(),
  store = useWorkspace(),
  feedback = useFeedback(),
  { t } = useI18n(),
  run = useCommand();
const replace = ref(false),
  busy = ref(false),
  message = ref('');
async function start() {
  if (busy.value) return;
  const id = store.workspace.pages.activePageId;
  const replacing = replace.value;
  busy.value = true;
  message.value = '';
  try {
    // AI modified: Firefox permission requests require the original button click's synchronous stack.
    const permitted = await platform.bookmarks.requestPermission();
    if (!permitted) {
      message.value = t('ui.permission');
      return;
    }
    if (
      replacing &&
      (await feedback.ask(t('ui.replace'), t('ui.replaceQuestion'), t('ui.replace'))) < 0
    )
      return;
    const nodes = await platform.bookmarks.getTree();
    let summary = { count: 0, skipped: 0 };
    if (
      await run(() =>
        store.edit('pages', (lib) => {
          summary = importBookmarks(lib, id, nodes, replacing, t('ui.importPage'));
        }),
      )
    )
      message.value = summary.count
        ? t(summary.skipped ? 'ui.imported' : 'ui.allImported', summary)
        : t(summary.skipped ? 'ui.noNewBookmarks' : 'ui.emptyBookmarks');
  } catch {
    message.value = t('ui.bookmarksFailed');
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <section class="section-card">
    <h3>{{ t('ui.import') }}</h3>
    <template v-if="platform.bookmarks.isSupported()">
      <ChoiceSegments
        :options="['merge', 'replace']"
        :value="replace ? 'replace' : 'merge'"
        :label="t('ui.import')"
        :disabled="busy"
        @change="replace = $event === 'replace'"
      />
      <button class="btn btn-primary" :disabled="busy" @click="start">
        {{ t(busy ? 'ui.loading' : 'ui.import') }}
      </button>
    </template>
    <p v-else>{{ t('ui.unsupported') }}</p>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>
