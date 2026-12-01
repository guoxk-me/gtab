<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue';
import { useDocumentVisibility } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import ArrowUp from '~icons/lucide/arrow-up';
import ArrowDown from '~icons/lucide/arrow-down';

import type { Widget } from '@/domain/model';
import { issue, shiftPosition } from '@/domain/library';
import { useWorkspace } from '@/stores/workspace';
import { useFeedback } from '@/stores/feedback';
import { useCommand } from '@/composables/use-command';
import { defineAsyncComponent } from 'vue';
const WidgetDialog = defineAsyncComponent(() => import('./WidgetDialog.vue'));
import WidgetDisplay from './WidgetDisplay.vue';
const store = useWorkspace(),
  feedback = useFeedback(),
  run = useCommand(),
  { t } = useI18n();
const widgets = computed(() => store.workspace.widgets.widgets);
const now = ref(new Date()),
  visibility = useDocumentVisibility();
const adding = ref(false),
  draft = ref<Widget>();
const dragged = ref<Widget['kind']>();

const dialog = computed(() => adding.value || !!draft.value);
function add() {
  adding.value = true;
}
defineExpose({ add, dialog });
// AI modified: align ticks with wall-clock boundaries and stop all timers in a hidden tab.
watchEffect((cleanup) => {
  const step = widgets.value.some((w) => w.kind === 'work' || w.showSeconds) ? 1000 : 60000;
  if (visibility.value === 'hidden' || !widgets.value.length) return;
  let timer: ReturnType<typeof setTimeout>;
  function tick() {
    now.value = new Date();
    timer = setTimeout(tick, step - (Date.now() % step));
  }
  tick();
  cleanup(() => clearTimeout(timer));
});
function configure(widget: Widget) {
  draft.value = structuredClone(widget);
}
function reorder(kind: Widget['kind'], offset: number) {
  return run(() =>
    store.edit('widgets', (slice) =>
      shiftPosition(
        slice.widgets,
        slice.widgets.findIndex((w) => w.kind === kind),
        offset,
      ),
    ),
  );
}
async function remove(kind: Widget['kind']) {
  let removed: Widget | undefined;
  let index = 0;
  if (
    await run(() =>
      store.edit('widgets', (slice) => {
        index = slice.widgets.findIndex((w) => w.kind === kind);
        if (index < 0) issue('missing');
        [removed] = slice.widgets.splice(index, 1);
      }),
    )
  )
    feedback.notify(t('ui.deleted', { name: t('ui.' + kind) }), {
      label: t('ui.undo'),
      undo: () =>
        void run(
          () =>
            store.edit('widgets', (slice) => {
              if (!removed || slice.widgets.some((w) => w.kind === kind)) issue('missing');
              slice.widgets.splice(index, 0, removed);
            }),
          t('ui.restored', { name: t('ui.' + kind) }),
        ),
    });
}
</script>
<template>
  <section v-if="widgets.length || adding || draft" class="widgets" :aria-label="t('ui.widget')">
    <article
      v-for="(widget, i) in widgets"
      :key="widget.kind"
      :draggable="feedback.editing"
      @dragstart="dragged = widget.kind"
      @dragend="dragged = undefined"
      @dragover.prevent
      @drop.prevent="dragged && reorder(dragged, i - widgets.findIndex((w) => w.kind === dragged))"
    >
      <!-- AI modified: the display shares its configure action with the keyboard-accessible button below. -->
      <div class="widget-face" @click="feedback.editing && configure(widget)">
        <WidgetDisplay :widget="widget" :now="now" />
      </div>
      <Transition
        name="manage-slide"
        @before-leave="(controls) => controls.setAttribute('inert', '')"
      >
        <div v-if="feedback.editing" class="actions">
          <button class="btn btn-secondary" @click="configure(widget)">
            {{ t('ui.configure') }} · {{ t('ui.' + widget.kind) }}
          </button>
          <button
            class="icon-btn"
            :aria-label="t('ui.up')"
            :disabled="i === 0"
            @click="reorder(widget.kind, -1)"
          >
            <ArrowUp aria-hidden="true" />
          </button>
          <button
            class="icon-btn"
            :aria-label="t('ui.down')"
            :disabled="i === widgets.length - 1"
            @click="reorder(widget.kind, 1)"
          >
            <ArrowDown aria-hidden="true" />
          </button>
          <button class="btn btn-danger-soft" @click="remove(widget.kind)">
            {{ t('ui.remove') }}
          </button>
        </div>
      </Transition>
    </article>
    <WidgetDialog
      v-if="dialog"
      :widget="draft"
      @close="
        adding = false;
        draft = undefined;
      "
    />
  </section>
</template>
<style scoped>
.widgets {
  display: grid;
  gap: 0.85rem;
}
.widgets article {
  /* AI modified: keep the border footprint stable as editing controls appear. */
  border: 1px dashed transparent;
  border-radius: 18px;
  padding: 0.15rem;
  text-align: center;
  transition:
    border-color 0.2s,
    background-color 0.2s,
    padding 0.2s var(--gtab-ease);
}
.widgets article[draggable='true'] {
  border-color: var(--gtab-border-strong);
  background: var(--gtab-surface);
  padding: 0.85rem;
}
.widgets .actions {
  justify-content: center;
}
.widgets article[draggable='true']:hover {
  border-color: var(--gtab-accent);
}
.widgets article[draggable='true'] .widget-face {
  cursor: pointer;
}
.widgets .btn {
  font-size: 0.76rem;
}
</style>
