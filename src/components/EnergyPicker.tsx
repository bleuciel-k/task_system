import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, energyColor, energyLabel } from '../theme/colors';
import type { EnergyLevel } from '../types';

const LEVELS: EnergyLevel[] = ['low', 'medium', 'high'];
const EMOJI: Record<EnergyLevel, string> = { low: '🌙', medium: '🌤️', high: '⚡' };

interface Props {
  value: EnergyLevel;
  onChange: (e: EnergyLevel) => void;
  compact?: boolean;
}

/**
 * The user tells the app their current capacity, and the Now view re-matches a
 * task to it. This makes "what should I do" a function of *state*, not a fixed
 * priority list — the core ADHD-friendly inversion.
 */
export function EnergyPicker({ value, onChange, compact }: Props) {
  return (
    <View style={styles.row}>
      {LEVELS.map((level) => {
        const active = value === level;
        return (
          <Pressable
            key={level}
            onPress={() => {
              void Haptics.selectionAsync();
              onChange(level);
            }}
            style={[
              styles.chip,
              compact && styles.chipCompact,
              active && { borderColor: energyColor(level), backgroundColor: colors.surfaceAlt },
            ]}
          >
            <Text style={styles.emoji}>{EMOJI[level]}</Text>
            <Text style={[styles.label, active && { color: energyColor(level) }]}>
              {energyLabel(level)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipCompact: { paddingVertical: 8, flexDirection: 'row', gap: 6, justifyContent: 'center' },
  emoji: { fontSize: 20 },
  label: { color: colors.textMuted, fontSize: 13, marginTop: 4, fontWeight: '600' },
});
