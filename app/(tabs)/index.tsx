import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useStore } from '@/store/useStore';
import { activeTasks, doneToday as doneTodayFn } from '@/store/derive';
import { colors, energyColor, energyLabel } from '@/theme/colors';
import type { Task } from '@/types';

export default function TasksScreen() {
  const router = useRouter();
  const tasks = useStore((s) => s.tasks);
  const active = useMemo(() => activeTasks(tasks), [tasks]);
  const doneToday = useMemo(() => doneTodayFn(tasks), [tasks]);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        {/* Reframe: not a pile of failures, just things waiting for the right moment. */}
        <Text style={styles.intro}>
          못 한 게 아니라, 아직 안 한 것들이에요. 빨간 경고도 벌점도 없어요.
        </Text>

        {active.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🌱</Text>
            <Text style={styles.emptyText}>할 일을 하나 적어볼까요?</Text>
            <Text style={styles.emptySub}>오른쪽 아래 ＋ 를 눌러 추가해요.</Text>
          </View>
        ) : (
          active.map((task) => <TaskRow key={task.id} task={task} />)
        )}

        {doneToday.length > 0 && (
          <>
            <Text style={styles.sectionHeader}>오늘 해낸 것 · {doneToday.length}</Text>
            {doneToday.map((t) => (
              <View key={t.id} style={styles.doneRow}>
                <Text style={styles.doneCheck}>✓</Text>
                <Text style={styles.doneText}>{t.title}</Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>

      {/* Floating add button — sits just above the bottom tab bar, right side. */}
      <Pressable
        style={styles.fab}
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push('/add');
        }}
        accessibilityLabel="할 일 추가"
      >
        <Text style={styles.fabPlus}>＋</Text>
      </Pressable>
    </View>
  );
}

function TaskRow({ task }: { task: Task }) {
  const [open, setOpen] = useState(false);
  const toggleStep = useStore((s) => s.toggleStep);
  const deleteTask = useStore((s) => s.deleteTask);
  const rebreakTask = useStore((s) => s.rebreakTask);
  const breakingDown = useStore((s) => s.breakingDown);

  const doneCount = task.steps.filter((s) => s.done).length;
  const total = task.steps.length;
  const tint = energyColor(task.energy);

  return (
    <View style={styles.row}>
      <Pressable style={styles.rowHead} onPress={() => setOpen((o) => !o)}>
        <View style={[styles.energyDot, { backgroundColor: tint }]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>{task.title}</Text>
          <Text style={styles.rowMeta}>
            {doneCount}/{total} 단계 · 에너지 {energyLabel(task.energy)}
          </Text>
        </View>
        <Text style={styles.chevron}>{open ? '⌄' : '›'}</Text>
      </Pressable>

      {/* Calm progress bar — fills, never warns. */}
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${total ? (doneCount / total) * 100 : 0}%`, backgroundColor: tint },
          ]}
        />
      </View>

      {open && (
        <View style={styles.steps}>
          {task.steps.map((step) => (
            <Pressable
              key={step.id}
              style={styles.stepRow}
              onPress={() => toggleStep(task.id, step.id)}
            >
              <Text style={[styles.checkbox, step.done && styles.checkboxDone]}>
                {step.done ? '✓' : ''}
              </Text>
              <Text style={[styles.stepText, step.done && styles.stepTextDone]}>
                {step.text}
              </Text>
            </Pressable>
          ))}

          <View style={styles.actions}>
            <Pressable
              style={styles.action}
              disabled={breakingDown}
              onPress={() => rebreakTask(task.id)}
            >
              <Text style={styles.actionText}>
                {breakingDown ? '쪼개는 중…' : '↻ 더 작게 쪼개기'}
              </Text>
            </Pressable>
            <Pressable style={styles.action} onPress={() => deleteTask(task.id)}>
              <Text style={[styles.actionText, { color: colors.textFaint }]}>지우기</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  intro: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginBottom: 16 },

  row: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
  },
  rowHead: { flexDirection: 'row', alignItems: 'center' },
  energyDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  rowMeta: { color: colors.textMuted, fontSize: 13, marginTop: 3 },
  chevron: { color: colors.textFaint, fontSize: 20, paddingHorizontal: 6 },

  progressTrack: {
    height: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 3,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: { height: 6, borderRadius: 3 },

  steps: { marginTop: 14, gap: 4 },
  stepRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.border,
    color: colors.success,
    textAlign: 'center',
    lineHeight: 22,
    fontWeight: '800',
    marginRight: 12,
  },
  checkboxDone: { borderColor: colors.success, backgroundColor: colors.successSoft },
  stepText: { color: colors.text, fontSize: 15, flex: 1 },
  stepTextDone: { color: colors.textFaint, textDecorationLine: 'line-through' },

  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  action: { paddingVertical: 8, paddingHorizontal: 4 },
  actionText: { color: colors.primary, fontWeight: '700', fontSize: 14 },

  sectionHeader: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 10,
  },
  doneRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  doneCheck: { color: colors.success, fontWeight: '800', marginRight: 10, fontSize: 15 },
  doneText: { color: colors.textFaint, fontSize: 15, textDecorationLine: 'line-through' },

  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyEmoji: { fontSize: 44, marginBottom: 12 },
  emptyText: { color: colors.textMuted, fontSize: 16, fontWeight: '600' },
  emptySub: { color: colors.textFaint, fontSize: 13, marginTop: 6 },

  // floating action button
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabPlus: { color: '#fff', fontSize: 32, fontWeight: '700', lineHeight: 36, marginTop: -2 },
});
