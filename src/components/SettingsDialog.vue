<script setup lang="ts">
import ChoiceSegments from './ChoiceSegments.vue';
import Search from '~icons/lucide/search';
import Palette from '~icons/lucide/palette';
import Database from '~icons/lucide/database';
import Info from '~icons/lucide/info';
import { Tabs, TabsList, TabsTab, TabsPanel } from '@ui-sdk/vue/tabs';
import { useI18n } from 'vue-i18n';
import { useWorkspace } from '@/stores/workspace';
import { useFeedback } from '@/stores/feedback';
import { useCommand } from '@/composables/use-command';
import BackupSettings from './BackupSettings.vue';
import AboutSettings from './AboutSettings.vue';
import TaskDialog from './TaskDialog.vue';
import BookmarkImport from './BookmarkImport.vue';
import { engines, type Slices } from '@/domain/model';
defineProps<{ initialTab: string }>();
const emit = defineEmits<{ close: [] }>();
const store = useWorkspace(),
  feedback = useFeedback(),
  { t } = useI18n(),
  run = useCommand();
const appearance = {
  theme: ['system', 'light', 'dark'],
  locale: ['system', 'zh-CN', 'en'],
  reducedMotion: ['system', 'on', 'off'],
} as const;
const tabIcons = { search: Search, appearance: Palette, data: Database, about: Info };
const labels = { theme: 'theme', locale: 'language', reducedMotion: 'motion' };
function update<K extends keyof typeof appearance | 'searchEngine'>(key: K, choice: string) {
  const options: readonly string[] =
    key === 'searchEngine' ? engines : appearance[key as keyof typeof appearance];
  if (!options.includes(choice)) return;
  void run(
    () =>
      store.edit('preferences', (prefs) => {
        prefs[key] = choice as Slices['preferences'][K];
      }),
    t(store.temporary ? 'ui.saveTemporary' : 'ui.localUpdated'),
  );
}
async function clear() {
  if ((await feedback.ask(t('ui.clearQuestion'), t('ui.history'), t('ui.clearHistory'))) === 0)
    await run(
      () =>
        store.edit('history', (h) => {
          h.items = [];
        }),
      t('ui.historyCleared'),
    );
}
// AI modified: standard controls commit one preference at a time, including changes from other tabs.
</script>
<template>
  <TaskDialog wide :title="t('ui.settings')" @close="emit('close')">
    <Tabs :default-value="initialTab" class="settings-tabs"
      ><TabsList class="categories" :aria-label="t('ui.settings')">
        <TabsTab v-for="(icon, key) in tabIcons" :key="key" :value="key"
          ><component :is="icon" aria-hidden="true" />{{
            t(key === 'search' ? 'search.action' : 'ui.' + key)
          }}</TabsTab
        ></TabsList
      >
      <TabsPanel value="search" class="stack"
        ><section class="section-card">
          <h3>{{ t('ui.engine') }}</h3>
          <ChoiceSegments
            :options="engines"
            :label="t('ui.engine')"
            :value="store.workspace.preferences.searchEngine"
            @change="update('searchEngine', $event)"
          />
        </section>
        <section class="section-card">
          <h3>
            {{ t('ui.history') }}
            <small class="badge">{{ store.workspace.history.items.length }}</small>
          </h3>
          <button
            class="btn btn-danger-soft"
            :disabled="!store.workspace.history.items.length"
            @click="clear"
          >
            {{ t('ui.clearHistory') }}
          </button>
        </section></TabsPanel
      >
      <TabsPanel value="appearance" class="stack"
        ><section v-for="(choices, key) in appearance" :key="key" class="section-card">
          <h3>{{ t('ui.' + labels[key]) }}</h3>
          <p>{{ t('ui.' + key + 'Hint') }}</p>
          <ChoiceSegments
            :label="t('ui.' + labels[key])"
            :options="choices"
            :value="store.workspace.preferences[key]"
            :theme-icons="key === 'theme'"
            @change="update(key, $event)"
          /></section
      ></TabsPanel>
      <TabsPanel value="data" class="stack"
        ><BookmarkImport /><BackupSettings @reset="emit('close')"
      /></TabsPanel>
      <TabsPanel value="about" class="stack"><AboutSettings /></TabsPanel></Tabs
  ></TaskDialog>
</template>
<style scoped>
.settings-tabs {
  display: grid;
  grid-template-columns: minmax(8rem, 10.5rem) minmax(0, 1fr);
  gap: 1rem;
  align-items: start;
}
.categories {
  display: grid;
  gap: 0.28rem;
}
.categories button {
  border-radius: 11px;
  padding: 0.65rem 0.7rem;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  text-align: left;
  font-size: 0.84rem;
  font-weight: 550;
  color: var(--gtab-text-muted);
  transition:
    background-color 0.18s,
    color 0.18s,
    box-shadow 0.18s;
}
.categories button svg {
  width: 1rem;
  height: 1rem;
}
.categories [aria-selected='true'] {
  background: var(--gtab-accent-soft);
  color: var(--gtab-accent);
  box-shadow: inset 2px 0 var(--gtab-accent);
}
.badge {
  padding: 0.15rem 0.43rem;
  border-radius: 99px;
  background: var(--gtab-surface-muted);
}
.settings-tabs [hidden] {
  display: none;
}
/* AI modified: highlight the newly selected category without moving the dialog. */
.settings-tabs [role='tabpanel']:not([hidden]) {
  animation: tab-in 0.16s var(--gtab-ease);
}
@keyframes tab-in {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
}
@media (max-width: 640px) {
  .settings-tabs {
    grid-template-columns: 1fr;
  }
  .categories {
    display: flex;
    max-width: 100%;
    overflow: auto;
  }
  .categories button {
    flex: none;
    font-size: 0.75rem;
    padding: 0.5rem;
  }
  .categories button svg {
    display: none;
  }
  .categories [aria-selected='true'] {
    box-shadow: inset 0 -2px var(--gtab-accent);
  }
}
</style>
