// "Shame-zero" palette.
//
// The single most important rule: nothing in this app is ever red, never an
// "overdue" badge, never a punishing count. Undone work is shown in calm,
// neutral tones — it is simply "not yet", not "failed". Accent colors are warm
// and inviting to lower the activation energy of starting.

export const colors = {
  // Backgrounds — deep, calm, low-stimulation.
  bg: '#10141C',
  surface: '#181F2B',
  surfaceAlt: '#212B3A',

  // Text.
  text: '#EDF1F7',
  textMuted: '#9AA7BD',
  textFaint: '#5E6B82',

  // Primary action — the "start" button. Inviting blue, not alarming.
  primary: '#5B8DEF',
  primaryDeep: '#3F6FD1',

  // Positive reinforcement (completion). We celebrate done work generously.
  success: '#4CD3A5',
  successSoft: '#1E3A33',

  // Energy levels — distinct but none of them "bad".
  energyLow: '#7DD3C0', // gentle teal — restful
  energyMedium: '#F2C879', // warm amber — steady
  energyHigh: '#C792EA', // electric lavender — deep focus

  // Time Disc.
  discTrack: '#2A3342',
  discFill: '#5B8DEF',

  // Borders / dividers.
  border: '#27313F',
} as const;

export const energyColor = (level: 'low' | 'medium' | 'high') =>
  level === 'low'
    ? colors.energyLow
    : level === 'medium'
      ? colors.energyMedium
      : colors.energyHigh;

export const energyLabel = (level: 'low' | 'medium' | 'high') =>
  level === 'low' ? '낮음' : level === 'medium' ? '보통' : '높음';
