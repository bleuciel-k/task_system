import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EnergyPicker } from '@/components/EnergyPicker';
import { TimeDisc } from '@/components/TimeDisc';
import { useStore } from '@/store/useStore';
import { colors, energyColor, energyLabel } from '@/theme/colors';
import { activeTasks, countActive, countDoneToday } from '@/store/derive';

const SPRINTS = [10, 25, 45, 60]; // preset focus-sprint minutes; "그외" = custom

export default function NowScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const energy = useStore((s) => s.energy);
  const setEnergy = useStore((s) => s.setEnergy);
  const tasks = useStore((s) => s.tasks);
  const completeStep = useStore((s) => s.completeStep);
  const snoozeTask = useStore((s) => s.snoozeTask);
  const markSurfaced = useStore((s) => s.markSurfaced);

  // The list of tasks the user wrote that are still in progress — what they can
  // choose from in the Now view.
  const active = useMemo(() => activeTasks(tasks), [tasks]);

  // The app's energy-matched suggestion, recomputed when tasks/energy change.
  const pickNow = useStore((s) => s.pickNow);
  const suggested = useMemo(() => pickNow(), [pickNow, tasks, energy]);

  // Let the user pick which of their tasks to do right now. When nothing is
  // hand-picked (or the pick is no longer active), fall back to the suggestion.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const current = useMemo(() => {
    if (selectedId) {
      const chosen = active.find((t) => t.id === selectedId);
      if (chosen) return chosen;
    }
    return suggested;
  }, [selectedId, active, suggested]);

  const activeCount = useMemo(() => countActive(tasks), [tasks]);
  const doneToday = useMemo(() => countDoneToday(tasks), [tasks]);

  const [sprintMin, setSprintMin] = useState(10);
  const [running, setRunning] = useState(false);

  // Custom-duration ("그외") modal state.
  const [customOpen, setCustomOpen] = useState(false);
  const [customText, setCustomText] = useState('');
  const isPreset = SPRINTS.includes(sprintMin);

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
      </View>
      <View style={{ paddingHorizontal: 20 }}>
        <EnergyPicker value={energy} onChange={setEnergy} />
      </View>

      {/* Task picker — choose which of my tasks to do right now. The matcher's
          suggestion is highlighted by default; tap any to take over. */}
      {active.length > 1 && (
        <View style={styles.pickerWrap}>
          <Text style={styles.kicker}>지금 할 일 고르기</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pickerRow}
          >
            {active.map((t) => {
              const selected = t.id === current?.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setSelectedId(t.id);
                    setRunning(false);
                  }}
                  style={[styles.taskChip, selected && styles.taskChipActive]}
                >
                  <View
                    style={[styles.taskChipDot, { backgroundColor: energyColor(t.energy) }]}
                  />
                  <Text
                    style={[styles.taskChipText, selected && styles.taskChipTextActive]}
                    numberOfLines={1}
                  >
                    {t.title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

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
          <Pressable
            onPress={() => {
              setCustomText(isPreset ? '' : String(sprintMin));
              setCustomOpen(true);
            }}
            style={[styles.sprintChip, !isPreset && styles.sprintChipActive]}
          >
            <Text
              style={[styles.sprintChipText, !isPreset && styles.sprintChipTextActive]}
            >
              {isPreset ? '그외' : `${sprintMin}분`}
            </Text>
          </Pressable>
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
            setSelectedId(null);
            setRunning(false);
          }}
        >
          <Text style={styles.snoozeBtnText}>지금 말고 · 다른 거 보여줘</Text>
        </Pressable>
      </View>

      {/* Custom-duration modal ("그외") */}
      <Modal
        visible={customOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCustomOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setCustomOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>몇 분으로 할까요?</Text>
            <TextInput
              style={styles.modalInput}
              value={customText}
              onChangeText={(t) => setCustomText(t.replace(/[^0-9]/g, ''))}
              placeholder="예: 90"
              placeholderTextColor={colors.textFaint}
              keyboardType="number-pad"
              autoFocus
              maxLength={3}
            />
            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancel} onPress={() => setCustomOpen(false)}>
                <Text style={styles.modalCancelText}>취소</Text>
              </Pressable>
              <Pressable
                style={styles.modalConfirm}
                onPress={() => {
                  const n = Math.min(180, Math.max(1, parseInt(customText, 10) || 0));
                  if (n > 0) {
                    setSprintMin(n);
                    setRunning(false);
                  }
                  setCustomOpen(false);
                }}
              >
                <Text style={styles.modalConfirmText}>설정</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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

  pickerWrap: { marginTop: 20, paddingLeft: 20 },
  pickerRow: { gap: 8, paddingTop: 10, paddingRight: 20 },
  taskChip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 200,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  taskChipActive: { backgroundColor: colors.surfaceAlt, borderColor: colors.primary },
  taskChipDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  taskChipText: { color: colors.textMuted, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  taskChipTextActive: { color: colors.text, fontWeight: '700' },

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
  sprintRow: { flexDirection: 'row', gap: 8, marginTop: 22, flexWrap: 'wrap', justifyContent: 'center' },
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

  // custom-duration modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
  modalTitle: { color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 14 },
  modalInput: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
    padding: 14,
    textAlign: 'center',
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  modalCancel: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.surfaceAlt,
  },
  modalCancelText: { color: colors.textMuted, fontWeight: '700' },
  modalConfirm: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  modalConfirmText: { color: '#fff', fontWeight: '800' },
});
