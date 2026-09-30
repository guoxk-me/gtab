import { widgetRegistry, widgetTypeList } from "./registry";
import type { WidgetConfigMap, WidgetInstance, WidgetType } from "./types";

export function createWidgetId(type: WidgetType): string {
  const suffix =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : String(Date.now()).slice(-8);

  return `${type}-${suffix}`;
}

export function canAddWidget(widgets: WidgetInstance[], type: WidgetType): boolean {
  const definition = widgetRegistry[type];
  if (definition.allowMultiple) return true;
  return !widgets.some((widget) => widget.type === type);
}

export function addWidget(widgets: WidgetInstance[], type: WidgetType): WidgetInstance[] {
  if (!canAddWidget(widgets, type)) return widgets;

  return [
    ...widgets,
    {
      id: createWidgetId(type),
      type,
      config: widgetRegistry[type].defaultConfig(),
    },
  ];
}

export function removeWidget(widgets: WidgetInstance[], id: string): WidgetInstance[] {
  return widgets.filter((widget) => widget.id !== id);
}

export function moveWidget(
  widgets: WidgetInstance[],
  id: string,
  direction: -1 | 1,
): WidgetInstance[] {
  const index = widgets.findIndex((widget) => widget.id === id);
  if (index < 0) return widgets;

  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= widgets.length) return widgets;

  const next = [...widgets];
  const [item] = next.splice(index, 1);
  if (!item) return widgets;
  next.splice(targetIndex, 0, item);
  return next;
}

export function updateWidgetConfig(
  widgets: WidgetInstance[],
  id: string,
  config: WidgetInstance["config"],
): WidgetInstance[] {
  return widgets.map((widget) => (widget.id === id ? { ...widget, config } : widget));
}

function isValidTime(value: unknown): value is string {
  return typeof value === "string" && /^\d{2}:\d{2}$/.test(value);
}

function sanitizeWorkDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [1, 2, 3, 4, 5];
  const days = value.filter(
    (day): day is number => typeof day === "number" && day >= 0 && day <= 6,
  );
  return days.length > 0 ? [...new Set(days)].sort((a, b) => a - b) : [1, 2, 3, 4, 5];
}

export function sanitizeWidget(raw: unknown): WidgetInstance | null {
  if (!raw || typeof raw !== "object") return null;

  const candidate = raw as Partial<WidgetInstance>;
  if (typeof candidate.id !== "string" || typeof candidate.type !== "string") return null;
  if (!widgetTypeList.includes(candidate.type as WidgetType)) return null;

  const type = candidate.type as WidgetType;
  const definition = widgetRegistry[type];
  const config = candidate.config;

  if (type === "clock") {
    const fallback = definition.defaultConfig() as WidgetConfigMap["clock"];
    return {
      id: candidate.id,
      type,
      config: {
        showSeconds:
          config && typeof config === "object" && "showSeconds" in config
            ? Boolean((config as WidgetConfigMap["clock"]).showSeconds)
            : fallback.showSeconds,
      },
    };
  }

  const fallback = definition.defaultConfig() as WidgetConfigMap["work-countdown"];
  const workConfig = config as WidgetConfigMap["work-countdown"] | undefined;
  return {
    id: candidate.id,
    type,
    config: {
      startTime: isValidTime(workConfig?.startTime) ? workConfig.startTime : fallback.startTime,
      endTime: isValidTime(workConfig?.endTime) ? workConfig.endTime : fallback.endTime,
      workDays: sanitizeWorkDays(workConfig?.workDays),
    },
  };
}

export function sanitizeWidgets(raw: unknown): WidgetInstance[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(sanitizeWidget).filter((widget): widget is WidgetInstance => widget !== null);
}

export function migrateLegacyClockSettings(raw: Record<string, unknown>): WidgetInstance[] {
  if (Array.isArray(raw.widgets)) return sanitizeWidgets(raw.widgets);

  const widgets: WidgetInstance[] = [];
  if (raw.showClock === true) {
    widgets.push({
      id: "clock-1",
      type: "clock",
      config: {
        showSeconds: raw.showSeconds !== false,
      },
    });
  }

  return widgets;
}
