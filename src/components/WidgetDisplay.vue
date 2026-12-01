<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import { useI18n } from 'vue-i18n';
// AI modified: load countdown UI only when the user has added this widget.
const WorkCountdownDisplay = defineAsyncComponent(() => import('./WorkCountdownDisplay.vue'));
import type { Widget } from '@/domain/model';
const props = defineProps<{ widget: Widget; now: Date }>();
const { locale } = useI18n();
const clock = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      hour: '2-digit',
      minute: '2-digit',
      ...(props.widget.kind === 'clock' && props.widget.showSeconds
        ? ({ second: '2-digit' } as const)
        : {}),
      hour12: false,
    }),
);
const date = computed(
  () => new Intl.DateTimeFormat(locale.value, { weekday: 'long', month: 'long', day: 'numeric' }),
);
// AI modified: date and clock formatters follow the app language independently of the OS.
</script>
<template>
  <div v-if="widget.kind === 'clock'" class="clock">
    <time :datetime="now.toISOString()">{{ clock.format(now) }}</time>
    <div>{{ date.format(now) }}</div>
  </div>
  <WorkCountdownDisplay v-else :widget="widget" :now="now" />
</template>
<style scoped>
.clock {
  text-align: center;
  font-variant-numeric: tabular-nums lining-nums;
}
.clock time {
  display: block;
  font-family: 'Inter Tight', 'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif;
  font-size: clamp(3.4rem, 7.5vw, 5.6rem);
  font-weight: 200;
  line-height: 1.05;
  letter-spacing: 0.03em;
  text-shadow:
    0 8px 28px #ffffffc7,
    0 2px 8px #6d58b224;
}
:root[data-theme='dark'] .clock time {
  text-shadow:
    0 0 54px #a78bfa5c,
    0 2px 14px #08061873;
}
.clock div {
  margin-top: 0.55rem;
  color: var(--gtab-text-muted);
  font-size: 0.85rem;
  letter-spacing: 0.16em;
}
</style>
