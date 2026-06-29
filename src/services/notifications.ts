import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Task } from '../types';

// ---------------------------------------------------------------------------
// Active reminders. ADHD weakens object permanence: out of sight = out of mind,
// so a passive list isn't enough — the app has to gently push tasks back into
// view. But notification spam gets muted, so we keep it sparse and kind:
//   - one nudge per task, near its soft due time (or a default gentle delay);
//   - friendly, shame-free copy ("아직 안 한" not "overdue!").
// ---------------------------------------------------------------------------

Notifications.setNotificationHandler({
  // Field names differ across expo-notifications versions (older: shouldShowAlert;
  // newer: shouldShowBanner/shouldShowList). Provide all so it works on either.
  handleNotification: async () =>
    ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }) as Notifications.NotificationBehavior,
});

export async function ensurePermissions(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: '부드러운 리마인드',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: undefined,
      vibrationPattern: [0, 120],
      lightColor: '#5B8DEF',
    });
  }
  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

const FRIENDLY_TITLES = [
  '지금 5분이면 돼요',
  '한 가지만 같이 시작해볼까요',
  '작은 한 걸음, 지금 어때요',
];

/**
 * Schedule (or reschedule) a single gentle reminder for a task. Returns the
 * notification id so the caller can store and later cancel it.
 */
export async function scheduleReminder(task: Task): Promise<string | undefined> {
  const ok = await ensurePermissions();
  if (!ok) return undefined;

  const firstStep = task.steps.find((s) => !s.done)?.text ?? task.title;

  // Fire near the soft due time; otherwise default to a gentle 3-hour nudge.
  // Never schedule in the past — if a due time already passed, nudge soon but
  // softly (10 min), framed as an invitation, not a failure.
  const now = Date.now();
  let fireAt: number;
  if (task.dueAt && task.dueAt > now) {
    fireAt = Math.max(now + 60_000, task.dueAt - 30 * 60_000); // 30 min before
  } else if (task.dueAt) {
    fireAt = now + 10 * 60_000;
  } else {
    fireAt = now + 3 * 60 * 60_000;
  }

  const title = FRIENDLY_TITLES[Math.floor(Math.random() * FRIENDLY_TITLES.length)];

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: `${task.title} · 첫 단계: ${firstStep}`,
        data: { taskId: task.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(fireAt),
        channelId: 'reminders',
      },
    });
    return id;
  } catch (err) {
    console.warn('[notifications] schedule failed:', err);
    return undefined;
  }
}

export async function cancelReminder(reminderId?: string): Promise<void> {
  if (!reminderId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(reminderId);
  } catch {
    // best effort
  }
}
