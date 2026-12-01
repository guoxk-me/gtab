<script setup lang="ts">
import Check from '~icons/lucide/circle-check';
import Alert from '~icons/lucide/circle-alert';
import X from '~icons/lucide/x';
import {
  createToaster,
  Toast,
  ToastRegion,
  ToastAction,
  ToastTitle,
  ToastClose,
} from '@ui-sdk/vue/toast';
import { watch, defineAsyncComponent } from 'vue';
const ConfirmAction = defineAsyncComponent(() => import('./ConfirmAction.vue'));
import { useFeedback } from '@/stores/feedback';
import { useI18n } from 'vue-i18n';
const feedback = useFeedback();
const { t } = useI18n();
// AI modified: load the toast controller with its surface, replaying the triggering notice after the chunk arrives.
const toaster = createToaster();
watch(
  () => feedback.notice,
  (notice) => {
    if (!notice) return;
    toaster.dismiss();
    toaster(notice.message, {
      duration: notice.error || notice.undo ? 5000 : 2000,
      action: notice.undo
        ? { label: notice.label ?? t('ui.undo'), onAction: notice.undo }
        : undefined,
    });
  },
  { immediate: true },
);
</script>
<template>
  <ConfirmAction v-if="feedback.question" />
  <ToastRegion :toaster="toaster" class="notices">
    <Toast class="notice">
      <component
        :is="feedback.notice?.error ? Alert : Check"
        aria-hidden="true"
        class="status-icon"
      /><ToastTitle />
      <ToastAction class="btn btn-ghost" />
      <ToastClose class="icon-btn" :aria-label="t('ui.close')"><X aria-hidden="true" /></ToastClose>
    </Toast>
  </ToastRegion>
</template>
<style scoped>
.notices {
  position: fixed;
  bottom: 5rem;
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 2rem);
  z-index: 20;
  pointer-events: none;
}
.notice {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.3rem 0.4rem 0.3rem 0.8rem;
  border-radius: 99px;
  box-shadow: var(--gtab-shadow-float);
  font-size: 0.82rem;
  width: max-content;
  max-width: 100%;
  /* AI modified: animate each notice while leaving its live region and actions in place. */
  animation: toast-in 0.2s var(--gtab-ease);
}
@keyframes toast-in {
  from {
    opacity: 0;
    translate: 0 8px;
    scale: 0.96;
  }
}
.status-icon {
  width: 1rem;
  height: 1rem;
  color: var(--gtab-accent);
}
.notice .btn {
  color: var(--gtab-accent);
}
</style>
