import { Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AuthProvider, useAuth } from '@/core/auth';
import { theme } from '@/core/theme';

function AppStack() {
  const { user, initializing } = useAuth();

  if (initializing) {
    return <View style={styles.loading}>
      <ActivityIndicator size="large" color={theme.primary} />
      <Text style={styles.text}>Đang kiểm tra phiên đăng nhập…</Text>
    </View>;
  }

  return <Stack screenOptions={{ title: 'Sportdi', headerTintColor: theme.primary, headerStyle: { backgroundColor: theme.surface } }}>
    <Stack.Screen name="index" options={{ headerShown: false }} />
    <Stack.Protected guard={!user}>
      <Stack.Screen name="auth/login" options={{ headerShown: false }} />
      <Stack.Screen name="auth/register" options={{ headerShown: false }} />
    </Stack.Protected>
    <Stack.Protected guard={!!user}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="search/index" />
      <Stack.Screen name="courts/[facilityId]" />
      <Stack.Screen name="booking/index" />
      <Stack.Screen name="booking/result" />
      <Stack.Screen name="history/[bookingId]" />
    </Stack.Protected>
  </Stack>;
}

export default function RootLayout() {
  return <AuthProvider><AppStack /></AuthProvider>;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: theme.background },
  text: { color: theme.text, fontSize: 16 },
});
