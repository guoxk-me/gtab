import { describe, expect, it } from "vitest";
import {
  addWidget,
  canAddWidget,
  migrateLegacyClockSettings,
  moveWidget,
  removeWidget,
} from "./widgetActions";
import type { WidgetInstance } from "./types";

describe("widgetActions", () => {
  it("migrates legacy clock settings into widgets", () => {
    expect(migrateLegacyClockSettings({ showClock: true, showSeconds: false })).toEqual([
      {
        id: "clock-1",
        type: "clock",
        config: { showSeconds: false },
      },
    ]);
  });

  it("adds and removes widgets while respecting single-instance types", () => {
    const widgets: WidgetInstance[] = [];
    const withClock = addWidget(widgets, "clock");
    expect(withClock.length).toBe(1);
    expect(canAddWidget(withClock, "clock")).toBe(false);
    expect(addWidget(withClock, "clock")).toEqual(withClock);

    const withCountdown = addWidget(withClock, "work-countdown");
    expect(withCountdown.length).toBe(2);
    expect(removeWidget(withCountdown, withCountdown[1]!.id).length).toBe(1);
  });

  it("reorders widgets", () => {
    const widgets: WidgetInstance[] = [
      { id: "clock-1", type: "clock", config: { showSeconds: true } },
      {
        id: "work-1",
        type: "work-countdown",
        config: { startTime: "09:00", endTime: "18:00", workDays: [1, 2, 3, 4, 5] },
      },
    ];

    const moved = moveWidget(widgets, "work-1", -1);
    expect(moved.map((widget) => widget.id)).toEqual(["work-1", "clock-1"]);
  });
});
