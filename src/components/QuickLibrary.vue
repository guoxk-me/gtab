<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useResizeObserver } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import Plus from '~icons/lucide/plus';
import ArrowLeft from '~icons/lucide/arrow-left';
import ArrowRight from '~icons/lucide/arrow-right';
import { useLibraryDrag } from '@/composables/use-library-drag';
const vLibraryDrag = useLibraryDrag();
import LinkTiles from './LinkTiles.vue';
const LibraryForm = defineAsyncComponent(() => import('./LibraryForm.vue'));
import type { LibraryDraft } from './LibraryForm.vue';
const TaskDialog = defineAsyncComponent(() => import('./TaskDialog.vue'));
import {
  pageById,
  pageLinks,
  findEntry,
  shiftPosition,
  deletePage,
  moveEntry,
  deleteEntry,
  dissolveFolder,
  type Destination,
} from '@/domain/library';
import { limits, type Entry, type QuickPage } from '@/domain/model';
import { useWorkspace } from '@/stores/workspace';
import { useFeedback } from '@/stores/feedback';
import { useCommand } from '@/composables/use-command';
const emit = defineEmits<{ import: [] }>();
const { t } = useI18n(),
  store = useWorkspace(),
  feedback = useFeedback(),
  run = useCommand();
const selectedId = ref('');
const pageTiles = ref<InstanceType<typeof LinkTiles>>();
const draft = ref<LibraryDraft>(),
  folderId = ref(''),
  moving = ref<Entry>(),
  tabs = ref<HTMLElement>();
const library = computed(() => store.workspace.pages),
  page = computed(() => pageById(library.value, library.value.activePageId));
const pageDirection = ref<'page-next' | 'page-prev'>('page-next');
const indicatorStyle = ref<{ transform: string; width: string; height: string }>();
function currentTab() {
  return tabs.value?.querySelector<HTMLButtonElement>('[aria-current="page"]');
}
// AI modified: content offsets keep the highlight aligned while the tab strip scrolls.
function measureIndicator() {
  const tab = currentTab();
  if (!tab) return;
  indicatorStyle.value = {
    transform: `translate3d(${tab.offsetLeft}px, ${tab.offsetTop}px, 0)`,
    width: `${tab.offsetWidth}px`,
    height: `${tab.offsetHeight}px`,
  };
}
watch([tabs, library], measureIndicator, { flush: 'post' });
useResizeObserver(tabs, measureIndicator);
function leavePage(panel: Element) {
  const hadFocus = panel.contains(document.activeElement);
  // AI modified: outgoing links must stop receiving keyboard input and drops immediately.
  panel.setAttribute('inert', '');
  if (hadFocus) void nextTick(() => currentTab()?.focus());
}
const folder = computed(() => {
  const entry = page.value.items.find((e) => e.id === folderId.value);
  return entry?.kind === 'folder' ? entry : undefined;
});
function newLink(targetFolderId?: string) {
  draft.value = { kind: 'link', pageId: page.value.id, folderId: targetFolderId };
}
function newPage() {
  draft.value = { kind: 'page', pageId: page.value.id };
}
function renamePage(target: QuickPage) {
  draft.value = { kind: 'page', pageId: target.id, id: target.id, name: target.name };
}
let pendingPage: { id: string } | undefined;
async function activate(id: string) {
  if (id === (pendingPage?.id ?? page.value.id)) return;
  // AI modified: successive gestures target the latest requested page while storage takes its lock.
  const requestedPage = { id };
  pendingPage = requestedPage;
  await run(() =>
    store.edit('pages', (lib) => {
      pageById(lib, id);
      lib.activePageId = id;
    }),
  );
  if (pendingPage === requestedPage) pendingPage = undefined;
}
function switchPage(offset: number) {
  const index = library.value.pages.findIndex((p) => p.id === (pendingPage?.id ?? page.value.id));
  switchPageByIndex(index + offset);
}
function switchPageByIndex(index: number) {
  const target = library.value.pages[index];
  if (target) activate(target.id);
}
function shiftPage(offset: number) {
  const id = page.value.id;
  void run(() =>
    store.edit('pages', (lib) =>
      shiftPosition(lib.pages, lib.pages.indexOf(pageById(lib, id)), offset),
    ),
  );
}
let startPoint: { x: number; y: number } | undefined;
function canScrollTabs(event: Event) {
  const strip = tabs.value;
  return (
    strip &&
    strip.scrollWidth > strip.clientWidth &&
    event.target instanceof Node &&
    strip.contains(event.target)
  );
}
function touchStart(event: TouchEvent) {
  const touch = event.touches[0];
  startPoint =
    event.touches.length === 1 && touch && !canScrollTabs(event)
      ? { x: touch.clientX, y: touch.clientY }
      : undefined;
}
function touchEnd(event: TouchEvent) {
  const touch = event.changedTouches[0];
  if (!startPoint || !touch || hasDialog.value) return;
  const dx = touch.clientX - startPoint.x,
    dy = touch.clientY - startPoint.y;
  startPoint = undefined;
  if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) switchPage(dx < 0 ? 1 : -1);
}
let lastSwipe = 0;
function swipe(event: WheelEvent) {
  // AI modified: horizontal gestures over overflowing tabs scroll the strip without switching pages.
  if ((event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) && canScrollTabs(event))
    return;
  // AI modified: long pages keep their native vertical scrolling over the shortcut grid.
  if (
    !event.shiftKey &&
    Math.abs(event.deltaY) >= Math.abs(event.deltaX) &&
    document.documentElement.scrollHeight > window.innerHeight + 4
  )
    return;
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (Math.abs(delta) < 8 || Date.now() - lastSwipe < 360 || hasDialog.value) return;
  lastSwipe = Date.now();
  switchPage(Math.sign(delta));
}
watch(library, async (current, previous) => {
  if (current.activePageId === previous.activePageId) return;
  const index = current.pages.indexOf(page.value);
  const oldIndex = previous.pages.findIndex((p) => p.id === previous.activePageId);
  pageDirection.value = index < oldIndex ? 'page-prev' : 'page-next';
  folderId.value = '';
  await nextTick();
  currentTab()?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});
watch([() => feedback.editing, () => page.value.id], () => {
  selectedId.value = '';
});
async function removePage() {
  const current = page.value;
  if (
    (await feedback.ask(
      t('ui.deletePage'),
      t('ui.deletePageQuestion', {
        links: pageLinks(current).length,
        folders: current.items.filter((e) => e.kind === 'folder').length,
      }),
      t('ui.deletePage'),
    )) === 0
  )
    await run(
      () => store.edit('pages', (lib) => deletePage(lib, current.id)),
      t('ui.deleted', { name: current.name }),
      'deleteFailed',
    );
}
async function move(id: string, dest: Destination, source = page.value.id) {
  let created: string | undefined;
  let message = '';
  const ok = await run(
    () =>
      store.edit('pages', (lib) => {
        const origin = pageById(lib, source);
        const original = findEntry(origin, id);
        const target = pageById(lib, dest.pageId);
        const destination = dest.kind === 'page' ? undefined : findEntry(target, dest.targetId);
        created = moveEntry(lib, source, id, dest, t('ui.folderName'));
        if (target.id !== source)
          message = t('ui.movedToPage', { link: original.entry.name, name: target.name });
        else if (dest.kind === 'inside' && destination?.entry.kind === 'folder')
          message = t('ui.movedInto', { name: destination.entry.name });
        else if (original.parent && original.parent !== destination?.parent)
          message = t('ui.movedOut', { name: original.parent.name });
        if (original.parent && !origin.items.some((entry) => entry.id === original.parent?.id)) {
          message = [message, t('ui.autoDissolved')].filter(Boolean).join(' · ');
        }
      }),
    undefined,
    dest.kind === 'after' || dest.kind === 'before' ? 'sortFailed' : 'moveFailed',
  );
  if (ok) {
    moving.value = undefined;
    if (created) {
      draft.value = { kind: 'folder', pageId: dest.pageId, id: created, name: t('ui.folderName') };
      feedback.notify(t('ui.groupDone'));
    } else if (message) feedback.notify(message);
  }
  return ok;
}
async function action(command: string, entry: Entry) {
  const pageId = page.value.id;
  if (command === 'open') {
    folderId.value = entry.id;
    return;
  }
  if (command === 'select') {
    selectedId.value = entry.id;
    return;
  }
  if (command === 'visit' && entry.kind === 'link') {
    window.location.assign(entry.url);
    return;
  }
  if (command === 'edit') {
    draft.value = {
      kind: entry.kind,
      pageId,
      id: entry.id,
      name: entry.name,
      url: entry.kind === 'link' ? entry.url : undefined,
    };
    return;
  }
  if (command === 'move') {
    moving.value = entry;
    return;
  }
  if (command === 'up' || command === 'down') {
    const focusedTile = document.activeElement;
    await run(
      () =>
        store.edit('pages', (lib) => {
          const current = pageById(lib, pageId);
          const loc = findEntry(current, entry.id);
          shiftPosition<Entry>(
            loc.parent?.links ?? current.items,
            loc.index,
            command === 'up' ? -1 : 1,
          );
        }),
      undefined,
      'sortFailed',
    );
    // AI modified: moving a keyed DOM node may blur the tile that invoked the keyboard command.
    await nextTick();
    if (
      focusedTile instanceof HTMLButtonElement &&
      focusedTile.matches('.tile') &&
      focusedTile.isConnected &&
      (document.activeElement === document.body ||
        document.activeElement === focusedTile.closest('dialog'))
    )
      focusedTile.focus();
    return;
  }
  if (entry.kind === 'folder') {
    const choice = await feedback.ask(
      t('ui.folderQuestion', { name: entry.name }),
      t('ui.countLinks', { count: entry.links.length }),
      t('ui.dissolve'),
      t('ui.deleteFolder'),
    );
    if (choice < 0) return;
    if (choice === 0) {
      await run(
        () => store.edit('pages', (lib) => dissolveFolder(pageById(lib, pageId), entry.id)),
        t('ui.saved'),
      );
      return;
    }
  }
  let undo: ((current: QuickPage) => void) | undefined;
  if (
    await run(
      () =>
        store.edit('pages', (lib) => {
          undo = deleteEntry(pageById(lib, pageId), entry.id);
        }),
      undefined,
      'deleteFailed',
    )
  )
    feedback.notify(t('ui.deleted', { name: entry.name }), {
      label: t('ui.undo'),
      undo: () =>
        void run(
          () => store.edit('pages', (lib) => undo?.(pageById(lib, pageId))),
          t('ui.restored', { name: entry.name }),
        ),
    });
}
const movePages = computed(() =>
  library.value.pages.filter((p) => p.id !== page.value.id || folder.value),
);
const moveEntries = computed(() =>
  moving.value?.kind === 'link'
    ? page.value.items.filter(
        (entry) => entry.id !== moving.value?.id && entry.id !== folder.value?.id,
      )
    : [],
);
const hasDialog = computed(() =>
  Boolean(draft.value || folder.value || moving.value || pageTiles.value?.hasMenu),
);
defineExpose({ newLink, newPage, switchPage, switchPageByIndex, hasDialog });
// AI modified: menu commands use the same item IDs as drag operations, including nested links.
</script>
<template>
  <section
    class="library"
    :aria-label="t('ui.links')"
    @wheel="swipe"
    @touchstart.passive="touchStart"
    @touchend.passive="touchEnd"
  >
    <div
      v-library-drag="{ pageId: page.id, drop: move }"
      :data-page-area="page.id"
      class="page-stage"
    >
      <Transition :name="pageDirection" mode="out-in" @before-leave="leavePage">
        <div :key="page.id" class="page-panel">
          <LinkTiles
            v-if="page.items.length || feedback.editing"
            ref="pageTiles"
            :page-id="page.id"
            :entries="page.items"
            :editing="feedback.editing"
            :selected-id="selectedId"
            :can-add="page.items.length < limits.entries"
            :container-name="page.name"
            @add="newLink()"
            @action="action"
            @move="move"
          />
          <div v-else class="empty glass">
            <h2>{{ t('ui.empty') }}</h2>
            <p>{{ t('ui.emptyHint') }}</p>
            <button class="btn btn-primary" @click="newLink()">{{ t('ui.addLink') }}</button>
            <button class="btn btn-secondary" @click="emit('import')">{{ t('ui.import') }}</button>
          </div>
        </div>
      </Transition>
    </div>
    <nav
      ref="tabs"
      class="page-tabs glass"
      :class="{ 'has-indicator': indicatorStyle }"
      :aria-label="t('ui.pages')"
    >
      <span
        v-if="indicatorStyle"
        class="page-indicator"
        :style="indicatorStyle"
        aria-hidden="true"
      />
      <button
        v-for="p in library.pages"
        :key="p.id"
        v-library-drag="{ pageId: p.id, drop: move }"
        :data-page-tab="p.id"
        :aria-current="p.id === page.id ? 'page' : undefined"
        @click="activate(p.id)"
        @dblclick="feedback.editing && renamePage(p)"
      >
        {{ p.name }}
      </button>
      <button class="icon-btn" :aria-label="t('ui.addPage')" @click="newPage">
        <Plus aria-hidden="true" />
      </button>
    </nav>
    <Transition
      name="manage-slide"
      @before-leave="(controls) => controls.setAttribute('inert', '')"
    >
      <div v-if="feedback.editing" class="actions manage">
        <button class="btn btn-secondary" @click="renamePage(page)">
          {{ t('ui.rename') }} · {{ page.name }}
        </button>
        <button
          class="icon-btn"
          :aria-label="t('ui.up') + ' · ' + page.name"
          :disabled="page.id === library.pages[0]?.id"
          @click="shiftPage(-1)"
        >
          <ArrowLeft aria-hidden="true" />
        </button>
        <button
          class="icon-btn"
          :aria-label="t('ui.down') + ' · ' + page.name"
          :disabled="page.id === library.pages.at(-1)?.id"
          @click="shiftPage(1)"
        >
          <ArrowRight aria-hidden="true" />
        </button>
        <button
          class="btn btn-danger-soft"
          :disabled="library.pages.length === 1"
          @click="removePage"
        >
          {{ t('ui.deletePage') }}
        </button>
      </div>
    </Transition>
    <TaskDialog v-if="folder && !draft && !moving" :title="folder.name" @close="folderId = ''">
      <p>{{ t('ui.countLinks', { count: folder.links.length }) }}</p>
      <LinkTiles
        :page-id="page.id"
        :folder-id="folder.id"
        :entries="folder.links"
        :editing="feedback.editing"
        :selected-id="selectedId"
        :can-add="folder.links.length < limits.folder"
        :container-name="folder.name"
        @add="newLink(folder.id)"
        @action="action"
        @move="move"
      />
      <div class="folder-drops">
        <span
          v-for="p in library.pages"
          :key="p.id"
          v-library-drag="{ pageId: p.id, drop: move }"
          >{{ t('ui.dropToPage', { name: p.name }) }}</span
        >
      </div>
      <p v-if="!folder.links.length">{{ t('ui.emptyFolder') }}</p>
      <div class="actions folder-actions">
        <button
          class="btn btn-primary"
          :disabled="folder.links.length >= limits.folder"
          @click="newLink(folder.id)"
        >
          <Plus aria-hidden="true" />{{ t('ui.addLink') }}
        </button>
        <button class="btn btn-secondary" @click="action('edit', folder)">
          {{ t('ui.rename') }}
        </button>
        <button
          v-if="!folder.links.length || feedback.editing"
          class="btn btn-secondary"
          @click="action('remove', folder)"
        >
          {{ t('ui.dissolve') }}
        </button>
      </div>
    </TaskDialog>
    <TaskDialog
      v-if="moving"
      :title="t('ui.move') + ' · ' + moving.name"
      @close="moving = undefined"
    >
      <div class="stack">
        <section v-if="movePages.length" class="stack" aria-labelledby="move-page-heading">
          <h3 id="move-page-heading">{{ t('ui.moveToPage') }}</h3>
          <button
            v-for="p in movePages"
            :key="p.id"
            class="btn btn-secondary"
            @click="move(moving.id, { kind: 'page', pageId: p.id })"
          >
            {{ p.name }}
          </button>
        </section>
        <section v-if="moveEntries.length" class="stack" aria-labelledby="move-folder-heading">
          <h3 id="move-folder-heading">{{ t('ui.moveToFolder') }}</h3>
          <button
            v-for="target in moveEntries"
            :key="target.id"
            class="btn btn-secondary"
            @click="move(moving.id, { kind: 'inside', pageId: page.id, targetId: target.id })"
          >
            {{ t(target.kind === 'link' ? 'ui.group' : 'ui.move') }} · {{ target.name }}
          </button>
        </section>
      </div>
    </TaskDialog>
    <LibraryForm v-if="draft" :draft="draft" @close="draft = undefined" />
  </section>
</template>
<style scoped>
.library {
  width: min(100%, 49rem);
  text-align: center;
}
.page-tabs {
  position: relative;
  isolation: isolate;
  display: flex;
  width: fit-content;
  max-width: 100%;
  overflow: auto;
  align-items: center;
  gap: 0.14rem;
  margin: 1.1rem auto 0;
  padding: 0.23rem;
  border-radius: 99px;
  scrollbar-width: thin;
}
.page-tabs button {
  flex: none;
  border-radius: 99px;
  min-height: 1.85rem;
  padding: 0.24rem 0.85rem;
  color: var(--gtab-text-muted);
  font-size: 0.78rem;
  font-weight: 550;
}
.page-tabs [aria-current='page'] {
  color: var(--gtab-accent);
}
.page-tabs:not(.has-indicator) [aria-current='page'],
.page-indicator {
  background: var(--gtab-accent-soft);
  box-shadow: inset 0 0 0 1px var(--gtab-border);
}
.page-indicator {
  position: absolute;
  inset: 0 auto auto 0;
  z-index: -1;
  border-radius: inherit;
  pointer-events: none;
  transition:
    transform 0.24s var(--gtab-ease),
    width 0.24s var(--gtab-ease);
}
.page-panel {
  --page-offset: 12px;
}
:root:not([data-reduced-motion='true'])
  .page-panel:is(
    .page-next-enter-active,
    .page-next-leave-active,
    .page-prev-enter-active,
    .page-prev-leave-active
  ) {
  transition:
    transform 0.145s var(--gtab-ease),
    opacity 0.145s var(--gtab-ease);
}
:root:not([data-reduced-motion='true'])
  .page-panel:is(
    .page-next-enter-from,
    .page-prev-leave-to,
    .page-prev-enter-from,
    .page-next-leave-to
  ) {
  opacity: 0;
  transform: translateX(var(--page-offset));
}
.page-panel:is(.page-prev-enter-from, .page-next-leave-to) {
  --page-offset: -12px;
}
.page-tabs .icon-btn {
  width: 1.9rem;
  height: 1.85rem;
  padding: 0;
  font-size: 1.05rem;
}
.manage {
  justify-content: center;
}
.empty {
  border-radius: 20px;
  padding: 1.2rem;
}
.empty h2 {
  font-size: 1.1rem;
}
.empty p {
  color: var(--gtab-text-muted);
  font-size: 0.85rem;
  margin: 0.3rem 0 0.75rem;
}
.empty button + button {
  margin-left: 0.4rem;
}
.folder-drops {
  display: none;
  gap: 0.5rem;
  flex-wrap: wrap;
  justify-content: center;
}
.folder-drops span {
  border: 1px dashed var(--gtab-accent);
  border-radius: 12px;
  padding: 0.6rem;
  background: var(--gtab-accent-soft);
}
:root[data-dragging] .folder-drops {
  display: flex;
}
:root[data-dragging] .page-tabs [data-page-tab] {
  outline: 1px dashed var(--gtab-border-strong);
  outline-offset: -2px;
}
:root[data-dragging] .page-tabs [data-drop-intent='page'],
.folder-drops [data-drop-intent='page'] {
  outline: 2px solid var(--gtab-accent);
  outline-offset: -2px;
  background: var(--gtab-accent-soft);
}
:root:not([data-reduced-motion='true']) .library [data-drop-intent='page'] {
  scale: 1.05;
}
</style>
