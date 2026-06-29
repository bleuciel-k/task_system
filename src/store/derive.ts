import type { Task } from '../types';

// Pure derivations over the task list. Kept as plain functions (not zustand
// selectors) so screens can wrap them in useMemo — returning a fresh array from
// a selector on every call trips React's "getSnapshot should be cached" guard
// under useSyncExternalStore.

export function activeTasks(tasks: Task[]): Task[] {
  return tasks.filter((t) => !t.done && t.steps.some((s) => !s.done));
}

export function countActive(tasks: Task[]): number {
  return activeTasks(tasks).length;
}

export function doneToday(tasks: Task[]): Task[] {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return tasks.filter((t) => t.done && (t.completedAt ?? 0) >= start.getTime());
}

export function countDoneToday(tasks: Task[]): number {
  return doneToday(tasks).length;
}
