import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { theme } from '@/core/theme';

const icons: Record<string, string> = { home: '⌂', history: '◷', profile: '●' };

export default function TabLayout() {
  return <Tabs screenOptions={({ route }) => ({
    headerTitle: 'Sportdi', headerTintColor: theme.primary, tabBarActiveTintColor: theme.primary,
    tabBarInactiveTintColor: theme.text,
    tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>{icons[route.name]}</Text>,
  })}>
    <Tabs.Screen name="home" options={{ title: 'Trang chủ' }} />
    <Tabs.Screen name="history" options={{ title: 'Lịch của tôi' }} />
    <Tabs.Screen name="profile" options={{ title: 'Tài khoản' }} />
  </Tabs>;
}
