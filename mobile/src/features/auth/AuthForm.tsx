import type { PropsWithChildren } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Screen, styles } from '@/components/Screen';
import { theme } from '@/core/theme';

export function AuthForm({ title, children }: PropsWithChildren<{ title: string }>) {
  return <SafeAreaView style={styles.screen}>
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen title={title}>
        <Text style={formStyles.brand}>Sportdi</Text>
        <View style={styles.card}>{children}</View>
      </Screen>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={formStyles.field}>
    <Text style={formStyles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor="#52677D" style={formStyles.input} {...props} />
  </View>;
}

export function AuthFeedback({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text accessibilityRole="alert" style={formStyles.feedback}>{message}</Text>;
}

export const formStyles = StyleSheet.create({
  brand: { color: theme.primary, fontSize: 18, fontWeight: '700' },
  field: { gap: 5, marginBottom: 6 },
  label: { color: theme.text, fontSize: 15, fontWeight: '600' },
  input: { color: theme.text, backgroundColor: theme.surface, borderColor: theme.accent, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, minHeight: 48, fontSize: 16 },
  feedback: { color: theme.text, backgroundColor: theme.background, padding: 12, borderRadius: 8, fontSize: 15 },
});
