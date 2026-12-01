<script setup lang="ts">
import { Menu, MenuTrigger, MenuContent, MenuItem } from '@ui-sdk/vue/menu';
import { useI18n } from 'vue-i18n';
import More from '~icons/lucide/ellipsis';
import type { Entry } from '@/domain/model';
defineProps<{ entry: Entry; index: number; count: number; open: boolean }>();
const emit = defineEmits<{ action: [command: string, entry: Entry]; toggle: [open: boolean] }>();
const { t } = useI18n();
// AI modified: load keyboard menu behavior only when editing or opening an item's context menu.
</script>
<template>
  <Menu :open="open" @open-change="(opened) => emit('toggle', opened)">
    <MenuTrigger class="tile-menu icon-btn" :aria-label="t('ui.more') + ' · ' + entry.name">
      <More />
    </MenuTrigger>
    <MenuContent class="popup menu">
      <MenuItem @select="emit('action', 'edit', entry)">{{
        t(entry.kind === 'link' ? 'ui.editLink' : 'ui.rename')
      }}</MenuItem>
      <MenuItem v-if="entry.kind === 'link'" @select="emit('action', 'visit', entry)">{{
        t('ui.open')
      }}</MenuItem>
      <MenuItem :disabled="index === 0" @select="emit('action', 'up', entry)">{{
        t('ui.up')
      }}</MenuItem>
      <MenuItem :disabled="index === count - 1" @select="emit('action', 'down', entry)">{{
        t('ui.down')
      }}</MenuItem>
      <MenuItem @select="emit('action', 'move', entry)">{{ t('ui.move') }}</MenuItem>
      <MenuItem class="destructive" @select="emit('action', 'remove', entry)">{{
        t('ui.remove')
      }}</MenuItem>
    </MenuContent>
  </Menu>
</template>
<style scoped>
.tile-menu {
  position: absolute;
  right: 0;
  top: -3px;
  width: 26px;
  height: 26px;
  background: var(--gtab-surface-elevated);
  border: 1px solid var(--gtab-border);
  box-shadow: var(--gtab-shadow-soft);
}
.tile-menu svg {
  width: 0.95rem;
}
.menu {
  display: grid;
  max-height: 60vh;
  overflow: auto;
  min-width: 9rem;
  font-size: 0.84rem;
}
.menu .destructive {
  color: var(--gtab-danger);
}
</style>
