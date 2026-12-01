<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Switch, SwitchThumb } from '@ui-sdk/vue/switch';
import Clock from '~icons/lucide/clock';
import Briefcase from '~icons/lucide/briefcase-business';
import * as v from 'valibot';
import { workSchema, type Widget } from '@/domain/model';
import { issue } from '@/domain/library';
import { useCommand } from '@/composables/use-command';
import { useWorkspace } from '@/stores/workspace';
import TaskDialog from './TaskDialog.vue';
const props = defineProps<{ widget?: Widget }>();
const emit = defineEmits<{ close: [] }>();
const store = useWorkspace(),
  run = useCommand(),
  { t, locale } = useI18n();
// AI modified: keep the SDK switch, picker and unsaved edits in the on-demand dialog.
const draft = ref(
  props.widget
    ? { ...props.widget, ...(props.widget.kind === 'work' ? { days: [...props.widget.days] } : {}) }
    : undefined,
);
const busy = ref(false),
  error = ref('');
const shifts = [
  ['09:00', '18:00'],
  ['09:30', '18:30'],
  ['10:00', '19:00'],
] as const;
const week = [1, 2, 3, 4, 5, 6, 0];
// AI modified: presets only change the open draft until the user saves it.
function chooseShift(start: string, end: string) {
  if (draft.value?.kind !== 'work') return;
  Object.assign(draft.value, { start, end });
  if (error.value === 'invalidTime') error.value = '';
}
function chooseDays(count: number) {
  if (draft.value?.kind !== 'work') return;
  draft.value.days = week.slice(0, count);
  if (error.value === 'invalidDays') error.value = '';
}
async function addKind(kind: Widget['kind']) {
  if (busy.value) return;
  busy.value = true;
  const ok = await run(
    () =>
      store.edit('widgets', (slice) => {
        if (slice.widgets.some((w) => w.kind === kind)) issue('missing');
        slice.widgets.push(
          kind === 'clock'
            ? { kind, showSeconds: true }
            : { kind, start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
        );
      }),
    t('ui.added', { name: t('ui.' + kind) }),
  );
  if (ok) emit('close');
  busy.value = false;
}
async function save() {
  const widget = draft.value;
  if (!widget || busy.value) return;
  if (widget.kind === 'work' && !v.safeParse(workSchema, widget).success) {
    error.value = widget.days.length ? 'invalidTime' : 'invalidDays';
    return;
  }
  busy.value = true;
  if (
    await run(
      () =>
        store.edit('widgets', (slice) => {
          const index = slice.widgets.findIndex((w) => w.kind === widget.kind);
          if (index < 0) issue('missing');
          slice.widgets[index] =
            widget.kind === 'work' ? { ...widget, days: [...widget.days] } : { ...widget };
        }),
      t(
        store.temporary
          ? 'ui.saveTemporary'
          : widget.kind === 'clock'
            ? 'ui.clockSaved'
            : 'ui.workSaved',
      ),
    )
  )
    emit('close');
  busy.value = false;
}
function weekday(day: number) {
  return new Intl.DateTimeFormat(locale.value, { weekday: 'short' }).format(
    new Date(2024, 0, 7 + day),
  );
}
</script>
<template>
  <TaskDialog
    :title="draft ? t('ui.configure') + ' · ' + t('ui.' + draft.kind) : t('ui.addWidget')"
    @close="!busy && emit('close')"
  >
    <div v-if="!draft" class="pick-grid">
      <button
        v-for="kind in ['clock', 'work'] as const"
        :key="kind"
        class="pick-card section-card"
        :disabled="busy || store.workspace.widgets.widgets.some((w) => w.kind === kind)"
        @click="addKind(kind)"
      >
        <component :is="kind === 'clock' ? Clock : Briefcase" aria-hidden="true" /><strong>{{
          t('ui.' + kind)
        }}</strong
        ><small>{{
          t(
            'ui.' +
              (store.workspace.widgets.widgets.some((w) => w.kind === kind)
                ? 'alreadyAdded'
                : kind + 'Hint'),
          )
        }}</small>
      </button>
    </div>
    <form v-else @submit.prevent="save">
      <div v-if="draft.kind === 'clock'" class="toggle-row">
        <span>{{ t('ui.seconds') }}</span><Switch
          v-model="draft.showSeconds"
          class="switch"
          :aria-label="t('ui.seconds')"
          ><SwitchThumb class="thumb"
        /></Switch>
      </div>
      <template v-else
        ><div class="time-pair">
          <label class="field-label"
            >{{ t('ui.start')
            }}<input v-model="draft.start" type="time" class="field-input" required /></label
          ><label class="field-label"
            >{{ t('ui.end') }}<input v-model="draft.end" type="time" class="field-input" required
          /></label>
        </div>
        <div class="presets">
          <button
            v-for="[start, end] in shifts"
            :key="start"
            type="button"
            :disabled="busy"
            @click="chooseShift(start, end)"
          >
            {{ start }}–{{ end }}
          </button>
        </div>
        <fieldset :aria-label="t('ui.days')">
          <legend>
            <span class="day-tools"
              >{{ t('ui.days')
              }}<span class="presets">
                <button type="button" :disabled="busy" @click="chooseDays(5)">
                  {{ t('ui.weekdays') }}
                </button>
                <button type="button" :disabled="busy" @click="chooseDays(7)">
                  {{ t('ui.everyday') }}
                </button>
              </span></span
            >
          </legend>
          <div class="day-row">
            <label v-for="day in week" :key="day"
              ><input v-model="draft.days" type="checkbox" class="sr-only" :value="day" /><span>{{
                weekday(day)
              }}</span></label
            >
          </div>
        </fieldset></template
      >
      <span v-if="error" class="error" role="alert">{{ t('ui.' + error) }}</span>
      <div class="actions dialog-actions">
        <button type="button" :disabled="busy" class="btn btn-ghost" @click="emit('close')">
          {{ t('ui.cancel') }}
        </button>
        <button :disabled="busy" class="btn btn-primary">{{ t('ui.save') }}</button>
      </div>
    </form></TaskDialog
  >
</template>
<style scoped>
.pick-grid,
.time-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.7rem;
}
.pick-card {
  text-align: left;
}
.pick-card svg {
  color: var(--gtab-accent);
  width: 1.4rem;
  height: 1.4rem;
}
.pick-card small {
  font-weight: 400;
}
.toggle-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.switch {
  border-radius: 99px;
  width: 44px;
  height: 26px;
  background: var(--gtab-border-strong);
  padding: 3px;
  text-align: left;
}
.thumb {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: white;
  box-shadow: 0 1px 3px #30244540;
  transition: transform 0.15s;
}
.switch[aria-checked='true'] {
  background: var(--gtab-accent-strong);
}
.switch[aria-checked='true'] .thumb {
  transform: translateX(18px);
}
fieldset {
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  width: 100%;
  font-size: 0.86rem;
  font-weight: 550;
  margin-bottom: 0.4rem;
}
.day-tools,
.presets {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}
.day-tools {
  justify-content: space-between;
}
.presets button {
  padding: 0.25rem 0.55rem;
  border-radius: 99px;
  background: var(--gtab-surface-muted);
  color: var(--gtab-text-muted);
  font-size: 0.76rem;
}
.presets button:hover {
  color: var(--gtab-accent);
  background: var(--gtab-accent-soft);
}
.day-row {
  display: flex;
  gap: 0.25rem;
  flex-wrap: wrap;
}
.day-row label {
  cursor: pointer;
}
.day-row span {
  display: inline-block;
  padding: 0.4rem 0.55rem;
  background: var(--gtab-surface-muted);
  border-radius: 99px;
  font-size: 0.78rem;
}
.day-row input:checked + span {
  background: #7140be;
  color: white;
}
.day-row input:focus-visible + span {
  outline: 2px solid var(--gtab-focus-ring);
  outline-offset: 2px;
}
</style>
