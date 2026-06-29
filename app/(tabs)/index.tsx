import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EnergyPicker } from '@/components/EnergyPicker';
import { TimeDisc } from '@/components/TimeDisc';
import { useStore } from '@/store/useStore';
import { colors, energyColor, energyLabel } from '@/theme/colors';
import { countActive, countDoneToday } from '@/store/derive';

const SPRINTS = [5, 10, 15, 25]; // minute options for a focus sprint

export default function NowScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const energy = useStore((s) => s.energy);
  const setEnergy = useStore((s) => s.setEnergy);
  const tasks = useStore((s) => s.tasks);
  const completeStep = useStore((s) => s.completeStep);
  const snoozeTask = useStore((s) => s.snoozeTask);
  const markSurfaced = useStore((s) => s.markSurfaced);

  // Recompute the single "now" task whenever tasks or energy change.
  const pickNow = useStore((s) => s.pickNow);
  const current = useMemo(() => pickNow(), [pickNow, tasks, energy]);

  const activeCount = useMemo(() => countActive(tasks), [tasks]);
  const doneToday = useMemo(() => countDoneToday(tasks), [tasks]);

  const [sprintMin, setSprintMin] = useState(5);
  const [running, setRunning] = useState(false);

  const currentStep = current?.steps.find((s) => !s.done) ?? null;

  // --- empty / done states (never shame, always invite) ---
  if (!current || !currentStep) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyEmoji}>{activeCount === 0 && doneToday > 0 ? '🎉' : '🌱'}</Text>
          <Text style={styles.emptyTitle}>
            {activeCount === 0 && doneToday > 0
              ? '지금은 비어 있어요'
              : '아직 할 일이 없어요'}
          </Text>
          <Text style={styles.emptyBody}>
            {doneToday > 0
              ? `오늘 ${doneToday}가지를 해냈어요. 쉬어도 좋아요.`
              : '딱 하나만 적어볼까요? 시작 부담은 제가 줄여줄게요.'}
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.push('/add')}>
            <Text style={styles.primaryBtnText}>＋ 할 일 적기</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const tint = energyColor(current.energy);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Energy state — drives what's shown below */}
      <View style={styles.headerRow}>
        <Text style={styles.kicker}>지금 내 에너지</Text>
        <Pressable onPress={() => router.push('/add')} hitSlop={12}>
          <Text style={styles.addLink}>＋ 추가</Text>
        </Pressable>
      </View>
      <View style={{ paddingHorizontal: 20 }}>
        <EnergyPicker value={energy} onChange={setEnergy} />
      </View>

      {/* The one thing */}
      <View style={styles.card}>
        <View style={[styles.energyTag, { backgroundColor: colors.surfaceAlt }]}>
          <View style={[styles.dot, { backgroundColor: tint }]} />
          <Text style={[styles.energyTagText, { color: tint }]}>
            에너지 {energyLabel(current.energy)}에 맞는 일
          </Text>
        </View>

        <Text style={styles.taskTitle}>{current.title}</Text>

        <Text style={styles.stepLabel}>지금 할 단 하나</Text>
        <Text style={styles.stepText}>{currentStep.text}</Text>

        <Pressable
          style={styles.completeBtn}
          onPress={() => {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            completeStep(current.id, currentStep.id);
            setRunning(false);
          }}
        >
          <Text style={styles.completeBtnText}>✓ 이 단계 했어요</Text>
        </Pressable>
      </View>

      {/* Time Disc — visual, not numeric */}
      <View style={styles.discWrap}>
        <TimeDisc
          durationSeconds={sprintMin * 60}
          running={running}
          onComplete={() => {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setRunning(false);
          }}
        />

        <View style={styles.sprintRow}>
          {SPRINTS.map((m) => (
            <Pressable
              key={m}
              onPress={() => {
                setSprintMin(m);
                setRunning(false);
              }}
              style={[styles.sprintChip, sprintMin === m && styles.sprintChipActive]}
            >
              <Text
                style={[
                  styles.sprintChipText,
                  sprintMin === m && styles.sprintChipTextActive,
                ]}
              >
                {m}분
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={[styles.startBtn, running && styles.startBtnRunning]}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            if (!running) markSurfaced(current.id);
            setRunning((r) => !r);
          }}
        >
          <Text style={styles.startBtnText}>{running ? '잠깐 멈추기' : '▶ 지금 시작'}</Text>
        </Pressable>

        <Pressable
          style={styles.snoozeBtn}
          onPress={() => {
            snoozeTask(current.id);
            setRunning(false);
          }}
        >
          <Text style={styles.snoozeBtnText}>지금 말고 · 다른 거 보여줘</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },

  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  kicker: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  addLink: { color: colors.primary, fontSize: 15, fontWeight: '700' },

  card: {
    margin: 20,
    padding: 22,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  energyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 14,
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  energyTagText: { fontSize: 12, fontWeight: '700' },

  taskTitle: { color: colors.textMuted, fontSize: 16, fontWeight: '600' },
  stepLabel: { color: colors.textFaint, fontSize: 13, marginTop: 18, marginBottom: 6 },
  stepText: { color: colors.text, fontSize: 26, fontWeight: '800', lineHeight: 34 },

  completeBtn: {
    marginTop: 22,
    backgroundColor: colors.successSoft,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  completeBtnText: { color: colors.success, fontSize: 17, fontWeight: '800' },

  discWrap: { alignItems: 'center', marginTop: 8 },
  sprintRow: { flexDirection: 'row', gap: 8, marginTop: 22 },
  sprintChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sprintChipActive: { backgroundColor: colors.surfaceAlt, borderColor: colors.primary },
  sprintChipText: { color: colors.textMuted, fontWeight: '700' },
  sprintChipTextActive: { color: colors.primary },

  startBtn: {
    marginTop: 22,
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingVertical: 18,
    paddingHorizontal: 56,
  },
  startBtnRunning: { backgroundColor: colors.surfaceAlt },
  startBtnText: { color: '#fff', fontSize: 19, fontWeight: '800' },

  snoozeBtn: { marginTop: 16, paddingVertical: 10 },
  snoozeBtnText: { color: colors.textFaint, fontSize: 14, fontWeight: '600' },

  // empty / done
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyEmoji: { fontSize: 56, marginBottom: 16 },
  emptyTitle: { color: colors.text, fontSize: 22, fontWeight: '800', marginBottom: 8 },
  emptyBody: {
    color: colors.textMuted,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingVertical: 16,
    paddingHorizontal: 40,
  },
  primaryBtnText: { color: '#fff', fontSize: 17, fontWeight: '800' },
});
