<script setup lang="ts">
import X from '~icons/lucide/x';
import { Dialog, DialogContent, DialogTitle } from '@ui-sdk/vue/dialog';
import { onBeforeUnmount, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
defineProps<{ title: string; wide?: boolean }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
// AI modified: capture the launcher before the SDK moves focus into the modal.
const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
onBeforeUnmount(() => {
  void nextTick(() => {
    if (opener?.isConnected) opener.focus();
  });
});
</script>
<template>
  <Dialog :open="true" @open-change="(open) => !open && emit('close')">
    <DialogContent class="panel" :class="{ 'panel-lg': wide }">
      <header class="panel-header">
        <DialogTitle>{{ title }}</DialogTitle>
        <button class="icon-btn" type="button" :aria-label="t('ui.close')" @click="emit('close')">
          <X aria-hidden="true" />
        </button>
      </header>
      <slot />
    </DialogContent>
  </Dialog>
</template>
