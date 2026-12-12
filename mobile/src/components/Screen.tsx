import type { PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { theme } from '@/core/theme';

export function Screen({ title, children }: PropsWithChildren<{ title: string }>) {
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
    {children}
  </ScrollView>;
}

export function Action({ label, onPress, disabled = false }: {
  label: string; onPress(): void; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.button, { opacity: pressed || disabled ? 0.7 : 1 }]}>
    <Text style={styles.label}>{label}</Text>
  </Pressable>;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingBottom: 40, gap: 14 },
  title: { fontSize: 28, fontWeight: '700', color: theme.text },
  card: { backgroundColor: theme.surface, borderRadius: 12, padding: 16, gap: 8 },
  text: { fontSize: 16, color: theme.text },
  button: { backgroundColor: theme.primary, padding: 14, borderRadius: 10 },
  label: { color: theme.surface, fontWeight: '600', textAlign: 'center' },
});
