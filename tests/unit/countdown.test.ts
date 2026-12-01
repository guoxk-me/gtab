import { it, expect } from 'vitest';
import { workCountdown } from '@/domain/work-countdown';
it('switches exactly at work boundaries and respects rest days', () => {
  const schedule = { kind: 'work' as const, start: '09:00', end: '18:00', days: [1] };
  const at = (day: number, h: number, m = 0) =>
    workCountdown(schedule, new Date(2024, 0, day, h, m));
  expect(at(1, 8).seconds).toBe(3600);
  expect(at(1, 9).state).toBe('working');
  expect(at(1, 13, 30).percent).toBe(50);
  expect(at(1, 18)).toMatchObject({ seconds: 0, state: 'afterWork' });
  expect(at(2, 12).state).toBe('restDay');
});
