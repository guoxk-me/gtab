<script setup lang="ts">
import { reactive, watch } from "vue";
import { useI18n } from "vue-i18n";
import { widgetRegistry } from "../widgets/registry";
import type { WidgetConfigMap, WidgetInstance } from "../widgets/types";

const props = defineProps<{
  widget: WidgetInstance | null;
}>();

const emit = defineEmits<{
  save: [config: WidgetInstance["config"]];
  close: [];
}>();

const { t } = useI18n();

const local = reactive<WidgetConfigMap[keyof WidgetConfigMap]>(
  {} as WidgetConfigMap[keyof WidgetConfigMap],
);

const weekdayOptions = [
  { value: 1, labelKey: "workCountdown.weekdays.mon" },
  { value: 2, labelKey: "workCountdown.weekdays.tue" },
  { value: 3, labelKey: "workCountdown.weekdays.wed" },
  { value: 4, labelKey: "workCountdown.weekdays.thu" },
  { value: 5, labelKey: "workCountdown.weekdays.fri" },
  { value: 6, labelKey: "workCountdown.weekdays.sat" },
  { value: 0, labelKey: "workCountdown.weekdays.sun" },
] as const;

watch(
  () => props.widget,
  (widget) => {
    if (!widget) return;
    Object.assign(local, JSON.parse(JSON.stringify(widget.config)));
  },
  { immediate: true },
);

function toggleWorkDay(day: number) {
  if (props.widget?.type !== "work-countdown") return;
  const config = local as WidgetConfigMap["work-countdown"];
  if (config.workDays.includes(day)) {
    config.workDays = config.workDays.filter((value) => value !== day);
  } else {
    config.workDays = [...config.workDays, day].sort((a, b) => a - b);
  }
}

function save() {
  if (!props.widget) return;
  emit("save", JSON.parse(JSON.stringify(local)));
  emit("close");
}

const title = () => {
  if (!props.widget) return "";
  return t(widgetRegistry[props.widget.type].labelKey);
};
</script>

<template>
  <Teleport to="body">
    <div
      v-if="widget"
      class="fixed inset-0 z-[190] flex items-center justify-center bg-black/45 backdrop-blur-sm px-4"
      @click.self="emit('close')"
    >
      <div
        class="w-full max-w-sm rounded-[20px] border p-5 shadow-[0_24px_64px_rgba(0,0,0,0.45)] transition-colors duration-500 bg-slate-950/96 border-white/10 dark:bg-slate-950/96 dark:border-white/10 light:bg-[rgba(247,250,255,0.96)] light:border-[rgba(255,255,255,0.85)]"
      >
        <div class="flex items-center justify-between gap-3">
          <h3 class="text-base font-medium text-white dark:text-white light:text-slate-900">
            {{ title() }}
          </h3>
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-lg text-white/55 hover:bg-white/8 hover:text-white dark:text-white/55 dark:hover:bg-white/8 dark:hover:text-white light:text-slate-500 light:hover:bg-[rgba(109,141,196,0.08)] light:hover:text-slate-800"
            @click="emit('close')"
          >
            <span class="icon-[solar--close-circle-linear] h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div v-if="widget.type === 'clock'" class="mt-5 flex flex-col gap-4">
          <label
            class="flex items-center justify-between text-sm text-white/75 dark:text-white/75 light:text-slate-700"
          >
            <span>{{ t("settings.showSeconds") }}</span>
            <input v-model="(local as WidgetConfigMap['clock']).showSeconds" type="checkbox" />
          </label>
        </div>

        <div v-else-if="widget.type === 'work-countdown'" class="mt-5 flex flex-col gap-4">
          <label
            class="flex flex-col gap-1.5 text-sm text-white/75 dark:text-white/75 light:text-slate-700"
          >
            <span>{{ t("workCountdown.startTime") }}</span>
            <input
              v-model="(local as WidgetConfigMap['work-countdown']).startTime"
              type="time"
              class="rounded-xl border px-3 py-2 bg-white/6 border-white/12 text-white outline-none focus:border-accent/50 dark:bg-white/6 dark:border-white/12 dark:text-white light:bg-white light:border-slate-200 light:text-slate-800"
            />
          </label>

          <label
            class="flex flex-col gap-1.5 text-sm text-white/75 dark:text-white/75 light:text-slate-700"
          >
            <span>{{ t("workCountdown.endTime") }}</span>
            <input
              v-model="(local as WidgetConfigMap['work-countdown']).endTime"
              type="time"
              class="rounded-xl border px-3 py-2 bg-white/6 border-white/12 text-white outline-none focus:border-accent/50 dark:bg-white/6 dark:border-white/12 dark:text-white light:bg-white light:border-slate-200 light:text-slate-800"
            />
          </label>

          <div class="flex flex-col gap-2">
            <span class="text-sm text-white/75 dark:text-white/75 light:text-slate-700">
              {{ t("workCountdown.workDays") }}
            </span>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="day in weekdayOptions"
                :key="day.value"
                type="button"
                class="rounded-full border px-3 py-1 text-xs transition-colors duration-150"
                :class="
                  (local as WidgetConfigMap['work-countdown']).workDays.includes(day.value)
                    ? 'border-accent/50 bg-accent/15 text-accent dark:border-accent/50 dark:bg-accent/15 dark:text-accent light:border-[rgba(120,155,231,0.46)] light:bg-[rgba(74,122,255,0.1)] light:text-accent-light'
                    : 'border-white/12 text-white/60 hover:border-white/25 dark:border-white/12 dark:text-white/60 light:border-slate-200 light:text-slate-600'
                "
                @click="toggleWorkDay(day.value)"
              >
                {{ t(day.labelKey) }}
              </button>
            </div>
          </div>
        </div>

        <div class="mt-6 flex justify-end gap-2">
          <button
            type="button"
            class="rounded-full border px-4 py-2 text-sm transition-colors duration-150 border-white/12 text-white/70 hover:bg-white/8 dark:border-white/12 dark:text-white/70 dark:hover:bg-white/8 light:border-slate-200 light:text-slate-600 light:hover:bg-slate-100"
            @click="emit('close')"
          >
            {{ t("common.cancel") }}
          </button>
          <button
            type="button"
            class="rounded-full border px-4 py-2 text-sm transition-colors duration-150 border-accent/50 bg-accent/15 text-accent hover:bg-accent/25 dark:border-accent/50 dark:bg-accent/15 dark:text-accent light:border-[rgba(120,155,231,0.46)] light:bg-[rgba(74,122,255,0.1)] light:text-accent-light"
            @click="save"
          >
            {{ t("common.save") }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
