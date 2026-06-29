import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  breakdownTask as llmBreakdown,
  DEFAULT_MODEL,
  type LlmConfig,
} from '../services/llm';
import { cancelReminder, scheduleReminder } from '../services/notifications';
import type { Breakdown, EnergyLevel, Interest, Step, Task } from '../types';
import { uid } from '../utils/id';
import { selectNextTask } from '../utils/selectNext';

interface Settings {
  apiKey?: string;
  proxyUrl?: string;
  model: string;
  /** Whether to schedule gentle reminders when a task is added. */
  remindersEnabled: boolean;
}

interface State {
  tasks: Task[];
  energy: EnergyLevel;
  settings: Settings;
  /** True while an LLM breakdown is in flight (for UI spinners). */
  breakingDown: boolean;

  // ----- actions -----
  setEnergy: (e: EnergyLevel) => void;

  /**
   * Add a task. Runs LLM breakdown to produce tiny steps, then (optionally)
   * schedules a gentle reminder. Returns the created task id.
   */
  addTask: (title: string, dueAt?: number) => Promise<string>;

  /** Re-run the breakdown for an existing task (e.g. steps weren't small enough). */
  rebreakTask: (taskId: string) => Promise<void>;

  /** Mark the current first-incomplete step of a task as done. */
  completeStep: (taskId: string, stepId: string) => void;

  /** Manually toggle any step. */
  toggleStep: (taskId: string, stepId: string) => void;

  /** Mark a whole task done (celebration path). */
  completeTask: (taskId: string) => void;

  /**
   * "지금 말고" — push this task out of the Now view for a while. This is the
   * shame-free defer: it just updates lastSurfacedAt so the matcher picks
   * something else; the task is never penalized.
   */
  snoozeTask: (taskId: string) => void;

  deleteTask: (taskId: string) => void;

  setSettings: (patch: Partial<Settings>) => void;

  /** Compute the single task to show in the Now view, given current energy. */
  pickNow: () => Task | null;

  /** Mark a task as having just been surfaced (rotation/novelty bookkeeping). */
  markSurfaced: (taskId: string) => void;
}

function llmConfig(s: Settings): LlmConfig {
  return { apiKey: s.apiKey, proxyUrl: s.proxyUrl, model: s.model || DEFAULT_MODEL };
}

function stepsFrom(breakdown: Breakdown): Step[] {
  return breakdown.steps.map((text) => ({ id: uid(), text, done: false }));
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      tasks: [],
      energy: 'medium',
      breakingDown: false,
      settings: {
        model: DEFAULT_MODEL,
        remindersEnabled: true,
      },

      setEnergy: (energy) => set({ energy }),

      addTask: async (title, dueAt) => {
        const id = uid();
        set({ breakingDown: true });

        let breakdown: Breakdown;
        try {
          breakdown = await llmBreakdown(title, llmConfig(get().settings));
        } finally {
          set({ breakingDown: false });
        }

        const task: Task = {
          id,
          title: title.trim(),
          steps: stepsFrom(breakdown),
          energy: breakdown.energy,
          interest: breakdown.interest as Interest,
          estimatedMinutes: breakdown.estimatedMinutes,
          createdAt: Date.now(),
          dueAt,
          done: false,
        };

        if (get().settings.remindersEnabled) {
          task.reminderId = await scheduleReminder(task);
        }

        set((s) => ({ tasks: [task, ...s.tasks] }));
        return id;
      },

      rebreakTask: async (taskId) => {
        const task = get().tasks.find((t) => t.id === taskId);
        if (!task) return;
        set({ breakingDown: true });
        let breakdown: Breakdown;
        try {
          breakdown = await llmBreakdown(task.title, llmConfig(get().settings));
        } finally {
          set({ breakingDown: false });
        }
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId
              ? { ...t, steps: stepsFrom(breakdown), energy: breakdown.energy }
              : t,
          ),
        }));
      },

      completeStep: (taskId, stepId) => {
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  steps: t.steps.map((st) =>
                    st.id === stepId ? { ...st, done: true } : st,
                  ),
                }
              : t,
          ),
        }));
        // If that was the last step, auto-complete the task.
        const task = get().tasks.find((t) => t.id === taskId);
        if (task && task.steps.every((st) => st.done)) {
          get().completeTask(taskId);
        }
      },

      toggleStep: (taskId, stepId) => {
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  steps: t.steps.map((st) =>
                    st.id === stepId ? { ...st, done: !st.done } : st,
                  ),
                }
              : t,
          ),
        }));
      },

      completeTask: (taskId) => {
        const task = get().tasks.find((t) => t.id === taskId);
        if (task?.reminderId) void cancelReminder(task.reminderId);
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  done: true,
                  completedAt: Date.now(),
                  steps: t.steps.map((st) => ({ ...st, done: true })),
                  reminderId: undefined,
                }
              : t,
          ),
        }));
      },

      snoozeTask: (taskId) => {
        // Just mark it as freshly surfaced so the matcher rotates to another
        // task. No penalty, no "snoozed N times" counter — by design.
        get().markSurfaced(taskId);
      },

      deleteTask: (taskId) => {
        const task = get().tasks.find((t) => t.id === taskId);
        if (task?.reminderId) void cancelReminder(task.reminderId);
        set((s) => ({ tasks: s.tasks.filter((t) => t.id !== taskId) }));
      },

      setSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),

      pickNow: () => selectNextTask(get().tasks, get().energy),

      markSurfaced: (taskId) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId ? { ...t, lastSurfacedAt: Date.now() } : t,
          ),
        })),
    }),
    {
      name: 'momentum-store-v1',
      storage: createJSONStorage(() => AsyncStorage),
      // Don't persist the transient breakingDown flag.
      partialize: (s) => ({ tasks: s.tasks, energy: s.energy, settings: s.settings }),
    },
  ),
);
