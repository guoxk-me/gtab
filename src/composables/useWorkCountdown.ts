import { computed, onMounted, onUnmounted, ref } from "vue";

export type WorkCountdownPhase = "rest" | "before-work" | "working" | "done";

export interface WorkCountdownOptions {
  startTime: string;
  endTime: string;
  workDays: number[];
}

export interface WorkCountdownState {
  phase: WorkCountdownPhase;
  remainingMs: number;
  progress: number;
}

function parseTimeToDate(base: Date, time: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  const next = new Date(base);
  next.setHours(hours, minutes, 0, 0);
  return next;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function computeWorkCountdown(now: Date, options: WorkCountdownOptions): WorkCountdownState {
  const day = now.getDay();
  if (!options.workDays.includes(day)) {
    return { phase: "rest", remainingMs: 0, progress: 0 };
  }

  const startAt = parseTimeToDate(now, options.startTime);
  const endAt = parseTimeToDate(now, options.endTime);

  if (now < startAt) {
    return {
      phase: "before-work",
      remainingMs: startAt.getTime() - now.getTime(),
      progress: 0,
    };
  }

  if (now >= endAt) {
    return { phase: "done", remainingMs: 0, progress: 1 };
  }

  const total = endAt.getTime() - startAt.getTime();
  const elapsed = now.getTime() - startAt.getTime();

  return {
    phase: "working",
    remainingMs: endAt.getTime() - now.getTime(),
    progress: total > 0 ? Math.min(1, Math.max(0, elapsed / total)) : 0,
  };
}

export function useWorkCountdown(options: () => WorkCountdownOptions) {
  const now = ref(new Date());
  let timer: ReturnType<typeof setInterval> | null = null;

  const state = computed(() => computeWorkCountdown(now.value, options()));

  const displayTime = computed(() => {
    if (state.value.phase === "done" || state.value.phase === "rest") return "";
    return formatDuration(state.value.remainingMs);
  });

  onMounted(() => {
    now.value = new Date();
    timer = setInterval(() => {
      now.value = new Date();
    }, 1000);
  });

  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });

  return {
    state,
    displayTime,
  };
}
