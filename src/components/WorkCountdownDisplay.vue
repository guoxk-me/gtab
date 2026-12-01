<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Progress, ProgressLabel, ProgressTrack, ProgressIndicator } from '@ui-sdk/vue/progress';
import { workCountdown } from '@/domain/work-countdown';
import type { Widget } from '@/domain/model';
const props = defineProps<{ widget: Extract<Widget, { kind: 'work' }>; now: Date }>();
const { t } = useI18n();
const work = computed(() => workCountdown(props.widget, props.now));
const duration = computed(() => {
  const seconds = work.value.seconds;
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((unit) => String(unit).padStart(2, '0'))
    .join(':');
});
</script>
<template>
  <div class="countdown glass" :data-state="work.state">
    <i class="status-dot" aria-hidden="true" /><strong>{{ t('ui.' + work.state) }}</strong>
    <span v-if="work.state === 'beforeWork' || work.state === 'working'"> {{ duration }}</span>
    <small v-if="work.state === 'working'">{{ Math.round(work.percent) }}%</small
    ><Progress v-if="work.state === 'working'" :value="work.percent" class="progress">
      <ProgressLabel class="sr-only">{{ t('ui.working') }}</ProgressLabel>
      <ProgressTrack>
        <ProgressIndicator :style="{ width: work.percent + '%' }" />
      </ProgressTrack>
    </Progress>
  </div>
</template>
<style scoped>
.countdown {
  margin: auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 0.45rem 0.6rem;
  border-radius: 16px;
  padding: 0.65rem 1.15rem;
  max-width: 20rem;
  font-size: 0.84rem;
  font-variant-numeric: tabular-nums;
}
.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #c68b26;
}
.countdown[data-state='working'] .status-dot {
  background: var(--gtab-success);
  /* AI modified: pulse only while the countdown is running. */
  animation: dot-breathe 2.4s ease-in-out infinite;
}
@keyframes dot-breathe {
  from {
    box-shadow: 0 0 0 0 #5eead473;
  }
  to {
    box-shadow: 0 0 0 6px #5eead400;
  }
}
.countdown[data-state='beforeWork'] .status-dot {
  background: var(--gtab-accent);
}
.countdown small {
  color: var(--gtab-text-muted);
}
.progress {
  flex-basis: 100%;
  height: 6px;
  border-radius: 99px;
  background: var(--gtab-surface-muted);
  overflow: hidden;
}
.progress :deep([data-slot='progress-indicator']) {
  height: 6px;
  display: block;
  border-radius: 99px;
  background: linear-gradient(90deg, #8b5cf6, #c084fc);
  transition: width 0.6s var(--gtab-ease);
}
</style>
