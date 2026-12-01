import type { Widget } from './model';
export function workCountdown(schedule: Extract<Widget, { kind: 'work' }>, now: Date) {
  // AI modified: use local day boundaries rather than elapsed ticks, including after sleep.
  const at = (time: string) => {
    const date = new Date(now);
    date.setHours(Number(time.slice(0, 2)), Number(time.slice(3)), 0, 0);
    return date.getTime();
  };
  const start = at(schedule.start),
    end = at(schedule.end),
    current = now.getTime();
  const state = !schedule.days.includes(now.getDay())
    ? 'restDay'
    : current < start
      ? 'beforeWork'
      : current < end
        ? 'working'
        : 'afterWork';
  return {
    state,
    seconds: Math.max(
      0,
      Math.ceil(
        (state === 'beforeWork' ? start - current : state === 'working' ? end - current : 0) / 1000,
      ),
    ),
    percent: Math.max(0, Math.min(100, (100 * (current - start)) / (end - start))),
  };
}
