import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '../theme/colors';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Props {
  /** Total duration in seconds the disc represents. */
  durationSeconds: number;
  /** When true, the disc drains; when false it pauses. */
  running: boolean;
  size?: number;
  onComplete?: () => void;
}

/**
 * Time Disc — externalizes time for time-blind brains. A shrinking wedge is far
 * more visceral than the text "2 hours left": you can *see* time disappearing.
 *
 * The bar is intentionally very thick — thick enough that the remaining time
 * reads as a solid disc being eaten away (a pie/clock wipe) rather than a thin
 * donut ring. The wedge drains *clockwise*, like a clock hand sweeping the
 * remaining time away.
 */
export function TimeDisc({ durationSeconds, running, size = 240, onComplete }: Props) {
  // Very thick stroke so the inner hole is small and it looks like a shrinking
  // disc. Just enough hole is left in the middle for the countdown numerals.
  const stroke = Math.round(size * 0.24);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const [remaining, setRemaining] = useState(durationSeconds);
  const progress = useRef(new Animated.Value(1)).current; // 1 = full, 0 = empty
  const finishedRef = useRef(false);

  // Reset whenever duration changes.
  useEffect(() => {
    setRemaining(durationSeconds);
    progress.setValue(1);
    finishedRef.current = false;
  }, [durationSeconds, progress]);

  // Tick the numeric countdown while running.
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setRemaining((r) => {
        const next = Math.max(0, r - 1);
        if (next === 0 && !finishedRef.current) {
          finishedRef.current = true;
          onComplete?.();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running, onComplete]);

  // Drive the ring animation to match remaining time.
  useEffect(() => {
    const target = durationSeconds > 0 ? remaining / durationSeconds : 0;
    Animated.timing(progress, {
      toValue: target,
      duration: 950,
      easing: Easing.linear,
      useNativeDriver: false, // strokeDashoffset isn't supported by native driver
    }).start();
  }, [remaining, durationSeconds, progress]);

  const strokeDashoffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  // Color shifts gently from calm blue toward warm amber as time runs low —
  // a nudge, never an alarm.
  const ringColor = progress.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [colors.energyMedium, colors.energyMedium, colors.discFill],
  });

  const label = useMemo(() => formatClock(remaining), [remaining]);

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {/* Track */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.discTrack}
          strokeWidth={stroke}
          fill="none"
        />
        {/* Draining wedge */}
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ringColor as any}
          strokeWidth={stroke}
          // Butt cap keeps the thick wedge edges clean, like a pie slice.
          strokeLinecap="butt"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset as any}
          // Start at 12 o'clock; the mirror (scale -1 on x) makes the wedge
          // drain *clockwise* — the emptied sector sweeps clockwise from the top.
          transform={`translate(${size} 0) scale(-1 1) rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text style={styles.time}>{label}</Text>
        <Text style={styles.caption}>{running ? '진행 중' : '준비됨'}</Text>
      </View>
    </View>
  );
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  time: { color: colors.text, fontSize: 38, fontWeight: '800', fontVariant: ['tabular-nums'] },
  caption: { color: colors.textMuted, fontSize: 14, marginTop: 4 },
});
