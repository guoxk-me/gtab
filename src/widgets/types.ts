export type WidgetType = "clock" | "work-countdown";

export interface ClockWidgetConfig {
  showSeconds: boolean;
}

export interface WorkCountdownWidgetConfig {
  startTime: string;
  endTime: string;
  workDays: number[];
}

export interface WidgetConfigMap {
  clock: ClockWidgetConfig;
  "work-countdown": WorkCountdownWidgetConfig;
}

export interface WidgetInstance<T extends WidgetType = WidgetType> {
  id: string;
  type: T;
  config: WidgetConfigMap[T];
}
