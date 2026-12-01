<script setup lang="ts">
import { computed, defineAsyncComponent, ref, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@ui-sdk/vue/select';
import type { AutocompleteValueChangeDetails } from '@ui-sdk/core/autocomplete';
import {
  Autocomplete,
  AutocompleteInput,
  AutocompleteList,
  AutocompleteItem,
  AutocompleteContent,
  AutocompleteItemText,
} from '@ui-sdk/vue/autocomplete';
import Google from '~icons/logos/google-icon';
import Baidu from './icons/BaiduIcon.vue';
import ChevronDown from '~icons/lucide/chevron-down';
import Check from '~icons/lucide/check';
import History from '~icons/lucide/history';
import X from '~icons/lucide/x';
import Glass from '~icons/lucide/search';
import { engines, limits, type Engine } from '@/domain/model';
import { matchEnginePrefix, rememberSearch, searchAddress } from '@/domain/search';
import { useWorkspace } from '@/stores/workspace';
import { useFeedback } from '@/stores/feedback';
import { useCommand } from '@/composables/use-command';
const store = useWorkspace(),
  feedback = useFeedback(),
  run = useCommand(),
  { t } = useI18n();
// AI modified: fetch the larger offline logos only when their engine or the picker is visible.
const icons = {
  google: Google,
  baidu: Baidu,
  bing: defineAsyncComponent(() => import('~icons/logos/bing')),
  duckduckgo: defineAsyncComponent(() => import('~icons/logos/duckduckgo')),
};
const SearchDestinations = defineAsyncComponent(() => import('./SearchDestinations.vue'));
const query = ref(''),
  open = ref(false),
  container = ref<HTMLElement>(),
  engineOverride = ref<Engine>(),
  busy = ref(false);
const composing = ref(false);
const requestedHistory = ref(false);
const engine = computed(() => engineOverride.value ?? store.workspace.preferences.searchEngine);
const suggestions = computed(() =>
  store.workspace.history.items
    .filter((entry) => entry.query.toLowerCase().includes(query.value.trim().toLowerCase()))
    .slice(0, limits.suggestions),
);
function focus(selectAll = false) {
  const input = container.value?.querySelector<HTMLInputElement>('input[role="combobox"]');
  input?.focus();
  if (selectAll) input?.select();
}
defineExpose({ focus });
let engineRequest = 0;
async function switchEngine(choice: unknown) {
  if (!engines.includes(choice as Engine)) return;
  const selected = choice as Engine;
  const request = ++engineRequest;
  engineOverride.value = selected;
  void nextTick(() => focus());
  if (
    (await run(
      () =>
        store.edit('preferences', (prefs) => {
          prefs.searchEngine = selected;
        }),
      t('ui.engineChanged', { name: t('ui.' + selected) }),
      'engineTemporary',
    )) &&
    request === engineRequest
  )
    engineOverride.value = undefined;
}
function clearQuery() {
  query.value = '';
  focus();
}
function engineCommand(text: string, change: AutocompleteValueChangeDetails) {
  if (feedback.editing || composing.value || change.composing || change.reason !== 'input-change')
    return;
  const selected = matchEnginePrefix(text);
  if (!selected) return;
  change.cancel();
  clearQuery();
  void switchEngine(selected);
}
let lastWheelChange = -Infinity;
function cycleEngine(event: WheelEvent) {
  if (feedback.editing || event.ctrlKey || event.metaKey || !event.deltaY) return;
  event.preventDefault();
  if (event.timeStamp - lastWheelChange < 220) return;
  lastWheelChange = event.timeStamp;
  const index = engines.indexOf(engine.value);
  void switchEngine(engines[(index + Math.sign(event.deltaY) + engines.length) % engines.length]);
}
async function search(term: string, event?: Event) {
  if (composing.value || busy.value || feedback.editing) return;
  if (!term.trim()) {
    query.value = '';
    focus();
    return;
  }
  busy.value = true;
  let pendingTab: Window | null = null;
  try {
    const newTab =
      (event instanceof KeyboardEvent || event instanceof MouseEvent) &&
      (event.ctrlKey || event.metaKey);
    // AI modified: reserve the tab during the gesture if the saved engine is still loading.
    if (newTab) {
      if (store.ready)
        window.open(searchAddress(engine.value, term), '_blank', 'noopener,noreferrer');
      else {
        pendingTab = window.open('about:blank', '_blank');
        if (pendingTab) pendingTab.opener = null;
      }
    }
    if (!store.ready) await store.start();
    const target = searchAddress(engine.value, term);
    if (pendingTab && !pendingTab.closed) {
      const destination = pendingTab.document.createElement('a');
      destination.href = target;
      destination.rel = 'noreferrer';
      destination.click();
      pendingTab = null;
    }
    await run(() => store.edit('history', (history) => rememberSearch(history, term)));
    if (!newTab) window.location.assign(target);
  } catch {
    pendingTab?.close();
    feedback.notify(t('ui.searchFailed'), { error: true });
  } finally {
    busy.value = false;
  }
}
// AI modified: a selected suggestion updates Vue's model before the SDK's controlled value is reflected back.
function submit(details: { event?: Event }) {
  details.event?.preventDefault();
  void search(query.value, details.event);
}
function keydown(event: KeyboardEvent) {
  // AI modified: intercept the composition confirmation before the autocomplete can select or submit.
  if (event.key === 'Enter' && (composing.value || event.isComposing || event.keyCode === 229)) {
    event.stopPropagation();
    return;
  }
  if (event.key === 'Escape' && !open.value) {
    query.value = '';
  }
  // AI modified: Tab reaches native destinations while Down continues to select a history option.
  if (
    event.key === 'Tab' &&
    !event.shiftKey &&
    open.value &&
    event.target instanceof HTMLInputElement
  ) {
    const listId = event.target.getAttribute('aria-controls');
    const firstLink =
      listId &&
      document
        .getElementById(listId)
        ?.closest('.suggestions')
        ?.querySelector<HTMLAnchorElement>('.quick-jumps a');
    if (firstLink) {
      event.preventDefault();
      event.stopPropagation();
      firstLink.focus();
    }
  }
  if (event.key === 'Delete' && event.shiftKey && event.target instanceof HTMLInputElement) {
    const activeId = event.target.getAttribute('aria-activedescendant');
    const term = activeId && document.getElementById(activeId)?.textContent?.trim();
    if (term && suggestions.value.some((entry) => entry.query === term)) {
      event.preventDefault();
      remove(term);
    }
  }
}
function remove(term: string) {
  void run(
    () =>
      store.edit('history', (history) => {
        history.items = history.items.filter((entry) => entry.query !== term);
      }),
    t('ui.historyRemoved'),
  );
  focus();
}
</script>
<template>
  <section
    ref="container"
    class="search"
    :aria-label="t('search.action')"
    @keydown.capture="keydown"
    @compositionstart="composing = true"
    @compositionend="composing = false"
  >
    <Select :value="engine" :disabled="feedback.editing" @value-change="switchEngine">
      <SelectTrigger class="engine" :aria-label="t('ui.engine')" @wheel="cycleEngine">
        <span class="engine-logo" aria-hidden="true"><component :is="icons[engine]" /></span
        ><ChevronDown class="chevron" aria-hidden="true" />
      </SelectTrigger>
      <SelectContent class="popup">
        <SelectItem
          v-for="provider in engines"
          :key="provider"
          :value="provider"
          class="engine-choice"
        >
          <span class="engine-logo" aria-hidden="true"><component :is="icons[provider]" /></span>
          {{ t('ui.' + provider) }}
          <Check v-if="engine === provider" class="chosen" aria-hidden="true" />
        </SelectItem>
      </SelectContent>
    </Select>
    <Autocomplete
      v-model="query"
      v-model:open="open"
      :disabled="feedback.editing"
      submit-on-select
      @value-change="engineCommand"
      @submit="(_term, details) => submit(details)"
    >
      <AutocompleteInput
        :aria-label="t('search.action')"
        :placeholder="t(feedback.editing ? 'ui.searchDisabled' : 'search.placeholder')"
        @focus="open = true"
        @pointerdown="requestedHistory = true"
      />
      <AutocompleteContent
        v-if="requestedHistory || query || store.workspace.history.items.length"
        class="popup suggestions"
        :anchor="container"
        :side-offset="7"
      >
        <SearchDestinations
          :query="query"
          :has-suggestions="!!suggestions.length"
          @return-focus="focus()"
        />
        <div class="suggestion-grid">
          <AutocompleteList>
            <AutocompleteItem v-for="entry in suggestions" :key="entry.query" :value="entry.query">
              <History class="history-icon" aria-hidden="true" /><AutocompleteItemText>{{
                entry.query
              }}</AutocompleteItemText>
            </AutocompleteItem>
          </AutocompleteList>
          <!-- AI modified: deletion controls sit outside the listbox so its children are selectable options. -->
          <div class="remove-column">
            <button
              v-for="entry in suggestions"
              :key="entry.query"
              type="button"
              :aria-label="t('ui.remove') + ' ' + entry.query"
              @mousedown.prevent
              @click.stop="remove(entry.query)"
            >
              <X aria-hidden="true" />
            </button>
          </div>
        </div>
      </AutocompleteContent>
    </Autocomplete>
    <button
      v-if="query && !feedback.editing"
      type="button"
      class="icon-btn clear-btn"
      :aria-label="t('ui.clearInput')"
      @mousedown.prevent
      @click="clearQuery"
    >
      <X aria-hidden="true" />
    </button>
    <button
      class="icon-btn submit"
      :class="{ filled: query.trim() }"
      :aria-label="t('search.action')"
      :disabled="feedback.editing"
      @click="search(query, $event)"
    >
      <Glass />
    </button>
  </section>
</template>
<style scoped>
.search {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  width: min(100%, 38rem);
  min-height: 3.4rem;
  padding: 0.35rem 0.45rem 0.35rem 0.5rem;
  border-radius: 99px;
  background: var(--gtab-surface);
  border: 1px solid var(--gtab-border-strong);
  backdrop-filter: blur(20px) saturate(160%);
  box-shadow: var(--gtab-shadow-float);
  transition:
    border-color 0.24s var(--gtab-ease),
    box-shadow 0.24s var(--gtab-ease),
    background-color 0.24s var(--gtab-ease);
}
.search:focus-within {
  border-color: var(--gtab-accent);
  box-shadow:
    var(--gtab-shadow-float),
    0 0 0 3px var(--gtab-accent-soft);
}
.search input {
  border: 0;
  background: transparent;
  min-width: 0;
  flex: 1;
  width: 100%;
  font-size: 0.95rem;
  outline: 0;
}
.search input::placeholder {
  color: var(--gtab-text-muted);
}
.engine,
.engine-choice {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}
.engine {
  padding: 0.55rem 0.62rem;
  border-radius: 99px;
  background: var(--gtab-surface-muted);
}
.engine-logo {
  display: inline-grid;
  place-items: center;
  width: 1.13rem;
  height: 1.13rem;
}
.engine-logo svg {
  width: inherit;
  height: inherit;
}
.engine .chevron {
  width: 0.8rem;
  height: 0.8rem;
  color: var(--gtab-text-muted);
  transition: transform 0.2s var(--gtab-ease);
}
/* AI modified: mirror the select's expanded state for pointer and keyboard users. */
.engine:is([aria-expanded='true'], [data-state='open']) .chevron {
  transform: rotate(180deg);
}
.engine-choice {
  display: flex;
  min-width: 9rem;
  font-size: 0.87rem;
}
.engine-choice .engine-logo,
.engine-choice .chosen {
  width: 1rem;
  height: 1rem;
}
.engine-choice[aria-selected='true'] {
  color: var(--gtab-accent);
  background: var(--gtab-accent-soft);
}
.chosen {
  margin-left: auto;
}
.submit {
  width: 2.48rem;
  height: 2.48rem;
  background: var(--gtab-accent-soft);
  color: var(--gtab-accent);
  transition:
    background-color 0.22s var(--gtab-ease),
    color 0.22s var(--gtab-ease),
    transform 0.14s var(--gtab-ease);
}
.submit.filled {
  background: var(--gtab-accent-strong);
  color: white;
}
.submit svg {
  width: 1.13rem;
  height: 1.13rem;
}
.suggestions {
  width: min(var(--anchor-width, 38rem), calc(100vw - 2rem));
  font-size: 0.87rem;
}
.clear-btn {
  flex: none;
  animation: clear-in 0.14s var(--gtab-ease);
}
@keyframes clear-in {
  from {
    opacity: 0;
    scale: 0.85;
  }
}
.suggestion-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
}
.remove-column {
  display: grid;
}
.suggestion-grid [role='option'],
.remove-column button {
  display: flex;
  align-items: center;
  height: 2.45rem;
  gap: 0.55rem;
}
.history-icon,
.remove-column svg {
  width: 0.9rem;
  height: 0.9rem;
  color: var(--gtab-text-muted);
}
.remove-column button {
  padding: 0 0.65rem;
  border-radius: 9px;
  opacity: 0.42;
  transition:
    opacity 0.16s,
    background-color 0.16s;
}
.suggestion-grid:hover .remove-column button,
.remove-column button:focus-visible {
  opacity: 1;
}
.remove-column button:hover {
  background: var(--gtab-danger-soft);
}
.suggestion-grid [data-slot='autocomplete-item-text'] {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.suggestions :deep(mark) {
  background: var(--gtab-accent-soft);
  color: var(--gtab-accent);
  border-radius: 4px;
  padding: 0 2px;
}
</style>
