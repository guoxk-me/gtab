<script setup lang="ts">
import { computed, ref, watchEffect, onMounted, defineAsyncComponent, nextTick } from 'vue';
import { useEventListener, useTimeout } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import Edit from '~icons/lucide/pencil';
import Settings from '~icons/lucide/settings';
import Sun from '~icons/lucide/sun';
import Moon from '~icons/lucide/moon';
import Monitor from '~icons/lucide/monitor';
import AddLink from '~icons/lucide/link-2';
import AddPage from '~icons/lucide/file-plus-2';
import AddWidget from '~icons/lucide/layout-grid';
import Check from '~icons/lucide/check';
import SearchBar from './SearchBar.vue';
import QuickLibrary from './QuickLibrary.vue';
import WidgetStack from './WidgetStack.vue';
const FeedbackHost = defineAsyncComponent(() => import('./FeedbackHost.vue'));
import WelcomeCard from './WelcomeCard.vue';
import DynamicBackground from './DynamicBackground.vue';
import { usePlatform } from '@/platform';
import { useWorkspace } from '@/stores/workspace';
import { useFeedback } from '@/stores/feedback';
import { useAppearance } from '@/composables/use-appearance';
import { useCommand } from '@/composables/use-command';
import { nextThemePreference } from '@/domain/theme';
const SettingsDialog = defineAsyncComponent(() => import('./SettingsDialog.vue'));
const { t } = useI18n(),
  store = useWorkspace(),
  feedback = useFeedback(),
  platform = usePlatform(),
  run = useCommand();
const isSystemDark = useAppearance();
const themeMode = computed(() => store.workspace.preferences.theme);
const themeGlyphs = { light: Sun, dark: Moon, system: Monitor };
const { isPending: isThemeHintVisible, start: showThemeHint } = useTimeout(1100, {
  controls: true,
  immediate: false,
});
const settings = ref(''),
  library = ref<InstanceType<typeof QuickLibrary>>(),
  widgets = ref<InstanceType<typeof WidgetStack>>(),
  settingsButton = ref<HTMLButtonElement>();
const searchBar = ref<InstanceType<typeof SearchBar>>();
const dismissed = ref(false);
const welcome = computed(() => store.ready && !store.workspace.meta.welcomed && !dismissed.value);
const editing = computed(() => feedback.editing);
// AI modified: expose edit mode to the decorative backdrop without coupling it to the toolbar.
watchEffect((cleanup) => {
  const root = document.documentElement;
  root.dataset.editing = String(editing.value);
  cleanup(() => {
    delete root.dataset.editing;
  });
});
onMounted(async () => {
  await store.start();
  await nextTick();
  if (!welcome.value && document.activeElement === document.body) searchBar.value?.focus();
});
async function choose(action: 'import' | 'link' | 'skip') {
  dismissed.value = true;
  void run(() =>
    store.edit('meta', (meta) => {
      meta.welcomed = true;
    }),
  );
  if (action === 'skip') void nextTick(() => searchBar.value?.focus());
  if (action === 'link') {
    feedback.editing = true;
    library.value?.newLink();
  }
  if (action === 'import') openSettings('data');
}
let editsAtStart = 0;
function finishEdit() {
  if (feedback.editing && store.editCount !== editsAtStart && !store.temporary)
    feedback.notify(t('ui.saved'));
  feedback.editing = false;
}
function openSettings(tab = 'search') {
  finishEdit();
  settings.value = tab;
}
async function closeSettings() {
  settings.value = '';
  await nextTick();
  settingsButton.value?.focus();
}
function toggleEdit() {
  if (feedback.editing) {
    finishEdit();
    return;
  }
  editsAtStart = store.editCount;
  feedback.editing = true;
  if (feedback.editing && !store.workspace.meta.editTipSeen) {
    feedback.notify(t('ui.editHint'));
    void run(() =>
      store.edit('meta', (meta) => {
        meta.editTipSeen = true;
      }),
    );
  }
}
function cycleTheme() {
  const isDarkAtClick = isSystemDark.value;
  void run(async () => {
    // AI modified: cycle the preference under the write lock so fast clicks each count once.
    await store.edit('preferences', (preferences) => {
      preferences.theme = nextThemePreference(preferences.theme, isDarkAtClick);
    });
    if (settingsButton.value) showThemeHint();
  });
}
function retireControls(element: Element) {
  // AI modified: fading controls must leave the tab order as soon as their action completes.
  element.setAttribute('inert', '');
}
function dismissWelcome(card: Element) {
  retireControls(card);
  // AI modified: fade at the card's former position so a new drag keeps the same target.
  if (card instanceof HTMLElement) card.style.top = card.offsetTop + 'px';
}
useEventListener('keydown', (event: KeyboardEvent) => {
  // AI modified: dialogs, active menus and composition own the keyboard before homepage shortcuts.
  if (
    !store.ready ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.defaultPrevented ||
    event.altKey ||
    event.shiftKey ||
    settings.value ||
    library.value?.hasDialog ||
    widgets.value?.dialog ||
    feedback.question ||
    document.querySelector('.engine[aria-expanded="true"]')
  )
    return;
  const key = event.key.toLowerCase();
  const hasModifier = event.ctrlKey || event.metaKey;
  if (hasModifier && key === 'k' && !editing.value) {
    event.preventDefault();
    searchBar.value?.focus(true);
    return;
  }
  if (
    (hasModifier && key !== ',') ||
    (event.target instanceof HTMLElement &&
      (event.target.isContentEditable ||
        event.target.closest('input,textarea,select,[role=menu],[role=listbox],[role=dialog]')))
  )
    return;
  switch (key) {
    case '/':
      if (editing.value) return;
      searchBar.value?.focus(true);
      break;
    case 'n':
      library.value?.newLink();
      break;
    case 't':
      if (!event.repeat) cycleTheme();
      break;
    case 'e':
      toggleEdit();
      break;
    case ',':
      openSettings();
      break;
    case 'pageup':
    case '[':
      library.value?.switchPage(-1);
      break;
    case 'pagedown':
    case ']':
      library.value?.switchPage(1);
      break;
    case 'escape':
      finishEdit();
      break;
    default:
      if (!/^[1-9]$/.test(key)) return;
      library.value?.switchPageByIndex(Number(key) - 1);
  }
  event.preventDefault();
});
</script>
<template>
  <main class="home">
    <DynamicBackground />
    <header class="mast">
      <h1>gtab</h1>
      <Transition name="edit-bar" @before-leave="retireControls">
        <nav v-if="editing" class="edit-bar glass" :aria-label="t('ui.edit')">
          <button class="btn btn-ghost" @click="library?.newLink()">
            <AddLink aria-hidden="true" />{{ t('ui.addLink') }}
          </button>
          <button class="btn btn-ghost" @click="library?.newPage()">
            <AddPage aria-hidden="true" />{{ t('ui.addPage') }}
          </button>
          <button class="btn btn-ghost" @click="widgets?.add()">
            <AddWidget aria-hidden="true" />{{ t('ui.addWidget') }}
          </button>
          <button class="btn btn-primary" @click="toggleEdit">
            <Check aria-hidden="true" />{{ t('ui.done') }}
          </button>
        </nav>
      </Transition>
    </header>
    <div v-if="store.warning" role="alert" class="warning">{{ t('ui.' + store.warning) }}</div>
    <div class="workspace">
      <WidgetStack v-if="store.ready" ref="widgets" />
      <!-- AI modified: users can start typing while the local workspace is loading. -->
      <SearchBar ref="searchBar" />
      <QuickLibrary v-if="store.ready" ref="library" @import="openSettings('data')" />
      <Transition name="welcome-fade" @before-leave="dismissWelcome">
        <WelcomeCard v-if="welcome && !editing && !settings" @choose="choose" />
      </Transition>
    </div>
    <footer>
      <span>{{ t('privacy.localOnly') }}</span>
      <span>v{{ platform.runtime.version }}</span>
    </footer>
    <nav v-if="store.ready" class="quick-actions glass" :aria-label="t('ui.more')">
      <button
        class="icon-btn"
        :aria-label="t('ui.theme')"
        :title="t('ui.theme') + ' · ' + t('ui.' + themeMode)"
        :data-theme-mode="themeMode"
        @click="cycleTheme"
      >
        <span class="dock-glyph theme-glyph" aria-hidden="true">
          <component
            :is="glyph"
            v-for="(glyph, mode) in themeGlyphs"
            :key="mode"
            :class="mode"
            :data-active="mode === themeMode"
          />
        </span>
        <span class="theme-hint" aria-hidden="true" :data-visible="isThemeHintVisible">
          {{ t('ui.' + themeMode) }}
        </span>
      </button>
      <button
        class="icon-btn"
        :aria-label="t('ui.edit')"
        :title="t(editing ? 'ui.done' : 'ui.edit')"
        :aria-pressed="editing"
        @click="toggleEdit"
      >
        <span class="dock-glyph" aria-hidden="true">
          <Edit :data-active="!editing" />
          <Check :data-active="editing" />
        </span>
      </button>
      <button
        ref="settingsButton"
        class="icon-btn settings-btn"
        :aria-label="t('ui.settings')"
        :title="t('ui.settings')"
        @click="openSettings()"
      >
        <Settings aria-hidden="true" />
      </button>
    </nav>
    <SettingsDialog v-if="settings" :initial-tab="settings" @close="closeSettings" />
    <FeedbackHost v-if="feedback.notice || feedback.question" />
  </main>
</template>
<style scoped>
.home {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  isolation: isolate;
  padding: clamp(1rem, 2.8vw, 2.7rem);
}
.mast {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 2.6rem;
  position: relative;
  gap: 0.8rem;
}
.mast h1 {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 1.12rem;
  letter-spacing: -0.065em;
  line-height: 1;
  margin: 0;
  font-weight: 650;
}
.mast h1::before {
  content: '';
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--gtab-accent);
  box-shadow:
    0 0 0 4px var(--gtab-accent-soft),
    0 0 17px var(--gtab-accent-soft);
}
.edit-bar,
.quick-actions {
  display: flex;
  align-items: center;
  padding: 0.28rem;
  border-radius: 99px;
  gap: 0.16rem;
}
.edit-bar {
  position: absolute;
  left: 50%;
  --bar-center: -50%;
  transform: translateX(var(--bar-center));
  max-width: 100%;
  white-space: nowrap;
}
.edit-bar .btn {
  border-radius: 99px;
}
.edit-bar-enter-active,
.edit-bar-leave-active,
.welcome-fade-enter-active,
.welcome-fade-leave-active {
  transition:
    opacity 0.2s var(--gtab-ease),
    transform 0.22s var(--gtab-ease);
}
:root:not([data-reduced-motion='true']) :is(.edit-bar-enter-from, .edit-bar-leave-to) {
  opacity: 0;
  transform: translate(var(--bar-center), -10px) scale(0.96);
}
:root:not([data-reduced-motion='true']) :is(.welcome-fade-enter-from, .welcome-fade-leave-to) {
  opacity: 0;
  transform: translateY(6px) scale(0.98);
}
.workspace {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(1.2rem, 3.1vh, 2.35rem);
  padding: clamp(1.25rem, 4vh, 3.5rem) 0;
}
.workspace .welcome-fade-leave-active {
  position: absolute;
}
.quick-actions {
  position: fixed;
  bottom: 1.3rem;
  right: clamp(1rem, 2.8vw, 2.7rem);
  z-index: 2;
}
.quick-actions button {
  position: relative;
}
.quick-actions button + button::before {
  content: '';
  width: 1px;
  height: 11px;
  position: absolute;
  left: -2px;
  background: var(--gtab-border-strong);
}
.dock-glyph {
  display: grid;
  place-items: center;
}
.dock-glyph svg {
  grid-area: 1 / 1;
  opacity: 0;
  transform: rotate(-45deg) scale(0.55);
  transition:
    opacity 0.24s var(--gtab-ease),
    transform 0.28s var(--gtab-ease);
}
.dock-glyph .dark {
  transform: rotate(40deg) scale(0.55);
}
.dock-glyph .system {
  transform: translateY(2px) scale(0.62);
}
.dock-glyph [data-active='true'] {
  transform: none;
  opacity: 1;
}
.theme-hint {
  position: absolute;
  bottom: calc(100% + 0.55rem);
  right: 0;
  pointer-events: none;
  white-space: nowrap;
  border-radius: 99px;
  padding: 0.25rem 0.6rem;
  font-size: 0.72rem;
  color: var(--gtab-text);
  background: var(--gtab-surface-elevated);
  border: 1px solid var(--gtab-border);
  box-shadow: var(--gtab-shadow-soft);
  opacity: 0;
  transition: opacity 0.18s var(--gtab-ease);
}
.theme-hint[data-visible='true'] {
  opacity: 1;
}
.quick-actions [aria-pressed='true'] {
  color: var(--gtab-accent);
  background: var(--gtab-accent-soft);
}
.settings-btn svg {
  transition: transform 0.3s var(--gtab-ease);
}
@media (hover: hover) {
  :root:not([data-reduced-motion='true']) .settings-btn:hover svg {
    transform: rotate(32deg);
  }
}
footer {
  display: flex;
  gap: 0.55rem;
  align-items: center;
  color: var(--gtab-text-muted);
  font-size: 0.72rem;
  padding-right: 8.5rem;
  min-height: 2.4rem;
}
footer span + span {
  border-left: 1px solid var(--gtab-border-strong);
  padding-left: 0.55rem;
}
.warning {
  align-self: center;
  margin-top: 0.6rem;
  color: var(--gtab-danger);
  background: var(--gtab-surface-elevated);
  border: 1px solid var(--gtab-danger);
  border-radius: 16px;
  padding: 0.55rem 1rem;
}
@media (max-width: 640px) {
  .mast {
    flex-wrap: wrap;
  }
  .edit-bar {
    position: static;
    --bar-center: 0%;
    flex-wrap: wrap;
    border-radius: 16px;
    margin: auto;
  }
  .edit-bar .btn {
    font-size: 0.75rem;
    padding: 0.45rem;
  }
  .workspace {
    padding-bottom: 2rem;
  }
  .quick-actions {
    bottom: 0.8rem;
  }
  footer {
    font-size: 0.66rem;
  }
}
</style>
