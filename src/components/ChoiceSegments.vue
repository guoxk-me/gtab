<script setup lang="ts">
import {
  SegmentedControl,
  SegmentedControlItem,
  SegmentedControlIndicator,
} from '@ui-sdk/vue/segmented-control';
import { useI18n } from 'vue-i18n';
import Monitor from '~icons/lucide/monitor';
import Sun from '~icons/lucide/sun';
import Moon from '~icons/lucide/moon';
defineProps<{
  label: string;
  options: readonly string[];
  value: string;
  disabled?: boolean;
  themeIcons?: boolean;
}>();
defineEmits<{ change: [choice: string] }>();
const { t } = useI18n();
const icons = { system: Monitor, dark: Moon, light: Sun };
// AI modified: settings and import modes share the same labeled keyboard radio group.
</script>
<template>
  <SegmentedControl
    class="segments"
    :aria-label="label"
    :value="value"
    :disabled="disabled"
    @value-change="(choice) => choice && $emit('change', choice)"
  >
    <SegmentedControlIndicator class="indicator" />
    <SegmentedControlItem
      v-for="choice in options"
      :key="choice"
      :value="choice"
      :data-choice="choice"
    >
      <component :is="icons[choice as keyof typeof icons]" v-if="themeIcons" aria-hidden="true" />
      {{
        choice === 'zh-CN' ? '简体中文' : choice === 'en' ? 'English' : t('ui.' + choice)
      }}</SegmentedControlItem
    ></SegmentedControl
  >
</template>
<style scoped>
.segments {
  position: relative;
  isolation: isolate;
  display: flex;
  gap: 2px;
  padding: 4px;
  border-radius: 12px;
  background: var(--gtab-surface-muted);
  border: 1px solid var(--gtab-border);
}
.segments :deep([role='radio']) {
  flex: 1;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.32rem;
  padding: 0.45rem 0.25rem;
  line-height: 1.25;
  font-size: 0.8rem;
  color: var(--gtab-text-muted);
  border-radius: 9px;
}
.segments :deep([role='radio'][aria-checked='true']) {
  color: var(--gtab-accent);
  font-weight: 650;
}
.segments :deep(svg) {
  width: 0.9rem;
  height: 0.9rem;
}
.indicator {
  position: absolute;
  z-index: -1;
  left: 0;
  top: 0;
  width: var(--segmented-control-indicator-width);
  height: var(--segmented-control-indicator-height);
  transform: translate(
    var(--segmented-control-indicator-left, 0px),
    var(--segmented-control-indicator-top, 0px)
  );
  background: var(--gtab-surface-elevated);
  border-radius: 9px;
  box-shadow: var(--gtab-shadow-soft);
  transition:
    transform 0.18s var(--gtab-ease),
    width 0.18s;
}
</style>
