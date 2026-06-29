import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useStore } from '@/store/useStore';
import { colors } from '@/theme/colors';

type DueChoice = 'none' | 'today' | 'tomorrow';

function dueFromChoice(choice: DueChoice): number | undefined {
  if (choice === 'none') return undefined;
  const d = new Date();
  if (choice === 'today') {
    d.setHours(21, 0, 0, 0); // soft "by tonight"
  } else {
    d.setDate(d.getDate() + 1);
    d.setHours(12, 0, 0, 0);
  }
  return d.getTime();
}

export default function AddScreen() {
  const router = useRouter();
  const addTask = useStore((s) => s.addTask);
  const breakingDown = useStore((s) => s.breakingDown);
  const hasKey = useStore((s) => Boolean(s.settings.apiKey || s.settings.proxyUrl));

  const [title, setTitle] = useState('');
  const [due, setDue] = useState<DueChoice>('none');

  const canSubmit = title.trim().length > 0 && !breakingDown;

  const submit = async () => {
    if (!canSubmit) return;
    await addTask(title, dueFromChoice(due));
    router.back();
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.body}>
        <Text style={styles.label}>막막한 일을 그냥 적어주세요</Text>
        <Text style={styles.hint}>
          {hasKey
            ? '제가 시작 가능한 작은 단계로 쪼개드릴게요.'
            : 'API 키 없이도 기본 단계로 쪼개드려요. (설정에서 키를 넣으면 더 똑똑해져요)'}
        </Text>

        <TextInput
          style={styles.input}
          placeholder="예: 보고서 작성"
          placeholderTextColor={colors.textFaint}
          value={title}
          onChangeText={setTitle}
          autoFocus
          multiline
          editable={!breakingDown}
          onSubmitEditing={submit}
        />

        <Text style={styles.sectionLabel}>언제까지 (선택)</Text>
        <View style={styles.dueRow}>
          {(
            [
              ['none', '시간 없음'],
              ['today', '오늘 안에'],
              ['tomorrow', '내일'],
            ] as [DueChoice, string][]
          ).map(([key, lbl]) => (
            <Pressable
              key={key}
              onPress={() => setDue(key)}
              style={[styles.dueChip, due === key && styles.dueChipActive]}
            >
              <Text style={[styles.dueChipText, due === key && styles.dueChipTextActive]}>
                {lbl}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Pressable
        style={[styles.submit, !canSubmit && styles.submitDisabled]}
        onPress={submit}
        disabled={!canSubmit}
      >
        {breakingDown ? (
          <View style={styles.submitInner}>
            <ActivityIndicator color="#fff" />
            <Text style={styles.submitText}>작은 단계로 쪼개는 중…</Text>
          </View>
        ) : (
          <Text style={styles.submitText}>추가하기</Text>
        )}
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, justifyContent: 'space-between' },
  body: { padding: 20 },
  label: { color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 6 },
  hint: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginBottom: 18 },
  input: {
    minHeight: 90,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 18,
    padding: 16,
    textAlignVertical: 'top',
  },
  sectionLabel: { color: colors.textFaint, fontSize: 13, marginTop: 22, marginBottom: 10 },
  dueRow: { flexDirection: 'row', gap: 10 },
  dueChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dueChipActive: { backgroundColor: colors.surfaceAlt, borderColor: colors.primary },
  dueChipText: { color: colors.textMuted, fontWeight: '600' },
  dueChipTextActive: { color: colors.primary },

  submit: {
    margin: 20,
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingVertical: 18,
    alignItems: 'center',
  },
  submitDisabled: { backgroundColor: colors.surfaceAlt },
  submitInner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  submitText: { color: '#fff', fontSize: 17, fontWeight: '800' },
});
