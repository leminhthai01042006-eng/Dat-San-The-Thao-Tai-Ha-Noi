import { Stack } from 'expo-router';
import { AuthProvider } from '@/core/auth';
import { theme } from '@/core/theme';

export default function RootLayout() {
  return <AuthProvider>
    <Stack screenOptions={{ title: 'Sportdi', headerTintColor: theme.primary, headerStyle: { backgroundColor: theme.surface } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  </AuthProvider>;
}
