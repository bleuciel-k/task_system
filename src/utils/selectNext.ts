import type { EnergyLevel, Task } from '../types';

const ENERGY_RANK: Record<EnergyLevel, number> = { low: 0, medium: 1, high: 2 };

/**
 * Pick the single best task to surface right now, given the user's current
 * energy. This intentionally replaces the conventional "sort by priority"
 * model: ADHD runs on an interest-based nervous system, and capacity varies
 * wildly hour to hour, so we match the *task* to the *state* instead of forcing
 * the "most important" thing to the top.
 *
 * Scoring (higher = surfaced first):
 *   + energy fit       — tasks made for the current energy win big; tasks that
 *                        need MORE energy than the user has are penalized hard
 *                        (asking a depleted brain to do deep work is how things
 *                        stall). Lighter-than-current tasks are fine.
 *   + interest/novelty — interest drives initiation more than importance.
 *   + freshness        — a task that hasn't been shown recently gets a nudge so
 *                        the same item doesn't get "stuck" on screen.
 *   + gentle urgency   — a soft, *small* bump as a due time approaches. Never a
 *                        cliff, never a penalty for being past due.
 */
export function selectNextTask(
  tasks: Task[],
  energy: EnergyLevel,
  now: number = Date.now(),
): Task | null {
  const candidates = tasks.filter((t) => !t.done && t.steps.some((s) => !s.done));
  if (candidates.length === 0) return null;

  let best: Task | null = null;
  let bestScore = -Infinity;

  for (const task of candidates) {
    const score = scoreTask(task, energy, now);
    if (score > bestScore) {
      bestScore = score;
      best = task;
    }
  }
  return best;
}

function scoreTask(task: Task, energy: EnergyLevel, now: number): number {
  const need = ENERGY_RANK[task.energy];
  const have = ENERGY_RANK[energy];

  let score = 0;

  // Energy fit.
  if (need === have) {
    score += 40; // perfect match
  } else if (need < have) {
    score += 22 - (have - need) * 4; // lighter than capacity — still fine
  } else {
    score -= (need - have) * 30; // needs more energy than available — avoid
  }

  // Interest / novelty — the real motivator.
  score += task.interest * 8;

  // Freshness: reward tasks not surfaced recently (max ~12 over 6h).
  const sinceSurfaced = task.lastSurfacedAt ? now - task.lastSurfacedAt : Infinity;
  score += Math.min(12, sinceSurfaced / (1000 * 60 * 30)); // +1 per 30 min, capped

  // Gentle urgency — a small, bounded nudge as a due time nears. Capped low on
  // purpose so deadlines never bulldoze energy/interest matching.
  if (task.dueAt) {
    const hoursLeft = (task.dueAt - now) / (1000 * 60 * 60);
    if (hoursLeft <= 24) {
      score += Math.max(0, 15 - Math.max(0, hoursLeft)); // up to +15 near due
    }
  }

  // Slight bias toward tasks already in progress, so we help finish before
  // starting yet another thing.
  const doneSteps = task.steps.filter((s) => s.done).length;
  if (doneSteps > 0) score += 6;

  return score;
}
