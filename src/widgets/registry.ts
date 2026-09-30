import type { Component } from "vue";
import ClockWidget from "../components/ClockWidget.vue";
import WorkCountdownWidget from "../components/WorkCountdownWidget.vue";
import type { WidgetConfigMap, WidgetType } from "./types";

export interface WidgetDefinition<T extends WidgetType = WidgetType> {
  type: T;
  labelKey: string;
  icon: string;
  allowMultiple: boolean;
  defaultConfig: () => WidgetConfigMap[T];
  component: Component;
}

export const widgetRegistry: { [K in WidgetType]: WidgetDefinition<K> } = {
  clock: {
    type: "clock",
    labelKey: "widgets.clock",
    icon: "icon-[solar--clock-circle-linear]",
    allowMultiple: false,
    defaultConfig: () => ({ showSeconds: true }),
    component: ClockWidget,
  },
  "work-countdown": {
    type: "work-countdown",
    labelKey: "widgets.workCountdown",
    icon: "icon-[solar--hourglass-line-linear]",
    allowMultiple: false,
    defaultConfig: () => ({
      startTime: "09:00",
      endTime: "18:00",
      workDays: [1, 2, 3, 4, 5],
    }),
    component: WorkCountdownWidget,
  },
};

export const widgetTypeList = Object.keys(widgetRegistry) as WidgetType[];
