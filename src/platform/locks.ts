import type { LockAdapter } from './types';

export const storageLock = 'workspace';
const fallbackQueues = new Map<string, Promise<unknown>>();

export function createLockAdapter(): LockAdapter {
  return {
    async withLock<T>(name: string, task: () => Promise<T>): Promise<T> {
      const lockName = `gtab:${name}`;

      if (
        typeof navigator !== 'undefined' &&
        'locks' in navigator &&
        typeof navigator.locks?.request === 'function'
      ) {
        return navigator.locks.request(lockName, async () => task());
      }

      const previous = fallbackQueues.get(lockName) ?? Promise.resolve();
      const next = previous.catch(() => undefined).then(task);
      const tracked = next.finally(() => {
        if (fallbackQueues.get(lockName) === tracked) {
          fallbackQueues.delete(lockName);
        }
      });
      fallbackQueues.set(lockName, tracked);
      // AI modified: expose the tracked rejection to the caller instead of orphaning it.
      return tracked;
    },
  };
}
