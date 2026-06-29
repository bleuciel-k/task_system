// Domain types for the ADHD task system.
//
// Design note: this is deliberately NOT a generic todo model. The vocabulary is
// chosen to keep the "shame-zero" framing — there is no "overdue" or "failed"
// state, only tasks that are done and tasks that are "아직 안 한" (not yet done).

export type EnergyLevel = 'low' | 'medium' | 'high';

/**
 * Interest/novelty drives an ADHD (interest-based) nervous system far more than
 * abstract "importance". 1 = chore, 5 = genuinely engaging.
 */
export type Interest = 1 | 2 | 3 | 4 | 5;

/** A single, deliberately tiny step. The first one should be almost laughably small. */
export interface Step {
  id: string;
  text: string;
  done: boolean;
}

/**
 * A task is a container of steps. We never surface the whole list at once;
 * the Now view shows exactly one task and one step.
 */
export interface Task {
  id: string;
  title: string;
  steps: Step[];
  /** Energy level this task is best suited to. Used by the matching engine. */
  energy: EnergyLevel;
  interest: Interest;
  /** Optional self-estimate. We mostly externalize time visually instead. */
  estimatedMinutes?: number;
  createdAt: number;
  /** Soft due time, used only for gentle reminders — never to shame. */
  dueAt?: number;
  done: boolean;
  completedAt?: number;
  /**
   * When this task was last shown in the Now view. Used to rotate tasks so the
   * same one doesn't get stuck on screen (novelty matters).
   */
  lastSurfacedAt?: number;
  /** Notification id, so we can cancel/reschedule reminders. */
  reminderId?: string;
}

/** Result returned by the task-breakdown service. */
export interface Breakdown {
  steps: string[];
  energy: EnergyLevel;
  interest: Interest;
  estimatedMinutes?: number;
}
