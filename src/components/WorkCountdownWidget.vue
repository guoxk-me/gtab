<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useWorkCountdown } from "../composables/useWorkCountdown";
import type { WorkCountdownWidgetConfig } from "../widgets/types";

const props = defineProps<WorkCountdownWidgetConfig>();

const { t } = useI18n();
const { state, displayTime } = useWorkCountdown(() => ({
  startTime: props.startTime,
  endTime: props.endTime,
  workDays: props.workDays,
}));

const phaseLabel = computed(() => {
  switch (state.value.phase) {
    case "rest":
      return t("workCountdown.rest");
    case "before-work":
      return t("workCountdown.beforeWork");
    case "working":
      return t("workCountdown.remaining");
    case "done":
      return t("workCountdown.done");
    default:
      return "";
  }
});
</script>

<template>
  <div class="text-center select-none w-full max-w-md">
    <div
      class="text-[clamp(0.65rem,1.2vw,0.8rem)] font-[300] tracking-[0.18em] uppercase transition-colors duration-500 text-white/45 dark:text-white/45 light:text-slate-500"
    >
      {{ phaseLabel }}
    </div>

    <div
      v-if="state.phase === 'working' || state.phase === 'before-work'"
      class="clock-time mt-2 inline-block text-[clamp(1.5rem,4vw,3rem)] font-[200] tracking-[0.04em] leading-none whitespace-nowrap transition-[color,text-shadow] duration-500 text-white dark:text-white light:text-slate-800 [text-shadow:0_0_40px_rgba(120,160,255,0.28),0_2px_10px_rgba(0,0,0,0.28)] dark:[text-shadow:0_0_40px_rgba(120,160,255,0.28),0_2px_10px_rgba(0,0,0,0.28)] light:[text-shadow:0_6px_24px_rgba(255,255,255,0.65),0_2px_8px_rgba(116,138,176,0.12)]"
    >
      {{ displayTime }}
    </div>

    <div
      v-else
      class="mt-2 text-[clamp(1rem,2.5vw,1.5rem)] font-[300] transition-colors duration-500 text-white/80 dark:text-white/80 light:text-slate-700"
    >
      {{ state.phase === "done" ? "🎉" : "☕" }}
    </div>

    <div
      v-if="state.phase === 'working'"
      class="mx-auto mt-4 h-1 w-40 sm:w-52 overflow-hidden rounded-full bg-white/10 dark:bg-white/10 light:bg-slate-300/50"
    >
      <div
        class="h-full rounded-full bg-accent transition-[width] duration-1000 light:bg-accent-light"
        :style="{ width: `${state.progress * 100}%` }"
      />
    </div>
  </div>
</template>
