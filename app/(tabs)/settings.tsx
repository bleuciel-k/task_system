import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { DEFAULT_MODEL } from '@/services/llm';
import { ensurePermissions } from '@/services/notifications';
import { useStore } from '@/store/useStore';
import { colors } from '@/theme/colors';

export default function SettingsScreen() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      <Text style={styles.group}>Claude (task 쪼개기)</Text>

      <Text style={styles.fieldLabel}>API 키</Text>
      <TextInput
        style={styles.input}
        placeholder="sk-ant-…"
        placeholderTextColor={colors.textFaint}
        value={settings.apiKey ?? ''}
        onChangeText={(v) => setSettings({ apiKey: v.trim() || undefined })}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
      />
      <Text style={styles.warn}>
        ⚠️ 키를 기기에 직접 넣는 것은 실습/데모용입니다. 실제 배포 시에는 키를 서버에 두고
        아래 프록시 URL로 호출하세요.
      </Text>

      <Text style={styles.fieldLabel}>프록시 URL (권장)</Text>
      <TextInput
        style={styles.input}
        placeholder="https://my-backend.example.com/breakdown"
        placeholderTextColor={colors.textFaint}
        value={settings.proxyUrl ?? ''}
        onChangeText={(v) => setSettings({ proxyUrl: v.trim() || undefined })}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Text style={styles.help}>
        설정하면 키 대신 이 주소로 요청을 보냅니다. (서버가 Anthropic으로 전달)
      </Text>

      <Text style={styles.fieldLabel}>모델</Text>
      <TextInput
        style={styles.input}
        placeholder={DEFAULT_MODEL}
        placeholderTextColor={colors.textFaint}
        value={settings.model}
        onChangeText={(v) => setSettings({ model: v.trim() || DEFAULT_MODEL })}
        autoCapitalize="none"
        autoCorrect={false}
      />

      <Text style={styles.group}>리마인드</Text>
      <View style={styles.toggleRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.toggleTitle}>부드러운 리마인드</Text>
          <Text style={styles.help}>
            안 보이면 잊는 걸 막기 위해, 적시에 딱 한 번만 살짝 알려줘요.
          </Text>
        </View>
        <Switch
          value={settings.remindersEnabled}
          onValueChange={async (v) => {
            if (v) await ensurePermissions();
            setSettings({ remindersEnabled: v });
          }}
          trackColor={{ true: colors.primaryDeep, false: colors.surfaceAlt }}
          thumbColor={settings.remindersEnabled ? colors.primary : '#888'}
        />
      </View>

      <Text style={styles.footer}>
        키가 없어도 앱은 동작합니다 — 기본 규칙으로 단계를 쪼개요.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  group: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 22,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fieldLabel: { color: colors.text, fontSize: 15, fontWeight: '600', marginTop: 14, marginBottom: 6 },
  input: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 15,
    padding: 14,
  },
  help: { color: colors.textFaint, fontSize: 12, lineHeight: 18, marginTop: 6 },
  warn: { color: colors.energyMedium, fontSize: 12, lineHeight: 18, marginTop: 6 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  toggleTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  footer: { color: colors.textFaint, fontSize: 13, textAlign: 'center', marginTop: 36 },
});
