<script setup lang="ts">
import { useI18n } from 'vue-i18n';
const { t } = useI18n();
import { computed, ref, defineAsyncComponent, onBeforeUpdate, onUpdated } from 'vue';
const TileMenu = defineAsyncComponent(() => import('./TileMenu.vue'));
const grid = ref<HTMLElement>();
const positions = new Map<string, DOMRect>();
// AI modified: load layout animation only when mounted tiles actually change position.
onBeforeUpdate(() => {
  positions.clear();
  if (
    document.documentElement.dataset.reducedMotion === 'true' ||
    document.documentElement.dataset.dragging
  )
    return;
  for (const tile of grid.value?.querySelectorAll<HTMLElement>('[data-entry]') ?? [])
    positions.set(tile.dataset.entry!, tile.getBoundingClientRect());
});
onUpdated(() => {
  for (const tile of grid.value?.querySelectorAll<HTMLElement>('[data-entry]') ?? []) {
    const before = positions.get(tile.dataset.entry!);
    if (!before) continue;
    const after = tile.getBoundingClientRect(),
      x = before.left - after.left,
      y = before.top - after.top;
    if (!x && !y) continue;
    void import('motion-v').then(({ animate }) => {
      if (tile.isConnected && document.documentElement.dataset.reducedMotion !== 'true')
        animate(
          tile,
          { transform: ['translate(' + x + 'px,' + y + 'px)', 'translate(0px,0px)'] },
          { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
        );
    });
  }
});
import { useLibraryDrag } from '@/composables/use-library-drag';
import type { Destination } from '@/domain/library';
const vLibraryDrag = useLibraryDrag();
import FolderIcon from '~icons/lucide/folder';
import Plus from '~icons/lucide/plus';
import WebsiteIcon from './WebsiteIcon.vue';
import type { Entry } from '@/domain/model';
const props = defineProps<{
  selectedId: string;
  entries: Entry[];
  editing: boolean;
  pageId: string;
  folderId?: string;
  canAdd?: boolean;
  containerName: string;
}>();
const emit = defineEmits<{
  action: [command: string, entry: Entry];
  add: [];
  move: [id: string, destination: Destination, source: string];
}>();
const menuId = ref('');
const hasMenu = computed(() => props.entries.some((entry) => entry.id === menuId.value));
defineExpose({ hasMenu });
// AI modified: let the focused tile handle organization keys while its menu keeps native navigation.
function tileKeydown(event: KeyboardEvent, entry: Entry) {
  if (
    !props.editing ||
    hasMenu.value ||
    event.isComposing ||
    event.defaultPrevented ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;
  let command: string;
  switch (event.key) {
    case 'ArrowLeft':
      command = 'up';
      break;
    case 'ArrowRight':
      command = 'down';
      break;
    case 'Backspace':
    case 'Delete':
      command = 'remove';
      break;
    case 'Enter':
      if (entry.kind !== 'link' || props.selectedId !== entry.id) return;
      command = 'edit';
      break;
    default:
      return;
  }
  event.preventDefault();
  if (!event.repeat || command === 'up' || command === 'down') emit('action', command, entry);
}

// AI modified: native anchors preserve middle-click and modifier-key navigation in reading mode.
</script>
<template>
  <ul ref="grid" class="tiles" :class="{ organizing: editing }">
    <li
      v-for="(entry, index) in entries"
      :key="entry.id"
      v-library-drag="{
        pageId,
        entryId: entry.id,
        kind: entry.kind,
        nested: !!folderId,
        drop: (id, dest, source) => emit('move', id, dest, source),
      }"
      :data-selected="(editing && selectedId === entry.id) || undefined"
      :data-entry="entry.id"
      :data-group-hint="t(entry.kind === 'link' ? 'ui.groupHint' : 'ui.move')"
      :data-page="pageId"
      :data-container="folderId"
      @contextmenu.prevent="menuId = entry.id"
      @keydown.shift.f10.prevent="menuId = entry.id"
    >
      <a
        v-if="entry.kind === 'link' && !editing"
        draggable="false"
        :href="entry.url"
        :title="entry.name"
        class="tile"
      >
        <WebsiteIcon :link="entry" />
        <span>{{ entry.name }}</span>
      </a>
      <button
        v-else
        class="tile"
        :title="entry.name"
        :aria-pressed="editing && entry.kind === 'link' ? selectedId === entry.id : undefined"
        @dblclick="editing && entry.kind === 'link' && emit('action', 'edit', entry)"
        @keydown="tileKeydown($event, entry)"
        @click="emit('action', entry.kind === 'folder' ? 'open' : 'select', entry)"
      >
        <WebsiteIcon v-if="entry.kind === 'link'" :link="entry" />
        <span v-else class="folder-icon">
          <template v-if="entry.links.length"
            ><WebsiteIcon
              v-for="link in entry.links.slice(0, 4)"
              :key="link.id"
              :link="link"
              size="sm" /></template
          ><FolderIcon v-else class="empty-folder" />
          <small>{{ entry.links.length }}</small>
        </span>
        <span>{{ entry.name }}</span>
      </button>
      <TileMenu
        v-if="editing || menuId === entry.id"
        :entry="entry"
        :index="index"
        :count="entries.length"
        :open="menuId === entry.id"
        @toggle="(opened) => (menuId = opened ? entry.id : '')"
        @action="(action, target) => emit('action', action, target)"
      />
    </li>
    <li v-if="editing && canAdd">
      <button
        class="tile add-tile"
        type="button"
        :aria-label="t('ui.addLink') + ' · ' + containerName"
        @click="emit('add')"
      >
        <span><Plus aria-hidden="true" /></span><span>{{ t('ui.addLink') }}</span>
      </button>
    </li>
  </ul>
</template>
<style scoped>
.tiles {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(4.5rem, 5.7rem));
  justify-content: center;
  gap: 0.5rem 0.65rem;
}
.tiles li {
  position: relative;
  min-width: 0;
  border-radius: 16px;
}
.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.52rem;
  padding: 0.65rem 0.25rem;
  width: 100%;
  border: 1px solid transparent;
  border-radius: 16px;
  text-decoration: none;
  color: var(--gtab-text);
  font-size: 0.81rem;
  font-weight: 500;
}
.tile > span:first-child {
  transition:
    transform 0.22s var(--gtab-ease),
    box-shadow 0.22s var(--gtab-ease),
    border-color 0.22s var(--gtab-ease);
}
.tile:hover > span:first-child {
  box-shadow: var(--gtab-shadow-float);
}
:root:not([data-reduced-motion='true']) .tile:hover > span:first-child {
  transform: translateY(-3px) scale(1.03);
}
:root:not([data-reduced-motion='true']) .tile:active > span:first-child {
  transform: translateY(-1px) scale(0.94);
  transition-duration: 0.1s;
}
.tile > span:last-child {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.organizing .tile {
  border: 1px dashed var(--gtab-border-strong);
}
.add-tile {
  background: var(--gtab-surface);
  color: var(--gtab-accent);
}
.add-tile > span:first-child {
  height: 52px;
  display: grid;
  place-items: center;
}
.folder-icon {
  position: relative;
  width: 52px;
  height: 52px;
  border-radius: 15px;
  display: grid;
  place-content: center;
  grid-template: repeat(2, 18px) / repeat(2, 18px);
  gap: 3px;
  background: var(--gtab-surface);
  border: 1px solid var(--gtab-border);
  box-shadow: var(--gtab-shadow-soft);
}
/* AI modified: thumbnails spread within their four fixed grid cells without moving the hit target. */
.folder-icon > .site-icon {
  --preview-x: -0.8px;
  --preview-y: -0.8px;
  transition: transform 0.24s var(--gtab-ease);
}
.folder-icon > .site-icon:nth-child(even) {
  --preview-x: 0.8px;
}
.folder-icon > .site-icon:nth-child(n + 3) {
  --preview-y: 0.8px;
}
:root:not([data-reduced-motion='true']) .tile:hover .folder-icon > .site-icon {
  transform: translate(var(--preview-x), var(--preview-y)) scale(1.04);
}
.folder-icon small {
  position: absolute;
  top: -5px;
  right: -5px;
  padding: 0 4px;
  border-radius: 99px;
  background: #6635a9;
  color: white;
  font-size: 0.6rem;
}
.empty-folder {
  grid-area: 1/1/3/3;
  align-self: center;
  justify-self: center;
}
</style>
