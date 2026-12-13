import { useState } from 'react';
import { Text, View } from 'react-native';
import { Action, Screen, styles } from '@/components/Screen';
import { useAuth } from '@/core/auth';
import { AuthFeedback, formStyles } from './AuthForm';
import { SessionCheck } from './SessionCheck';

export default function Profile() {
  const { user, loading, refreshUser, signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);

  async function perform(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không thể cập nhật phiên.');
    }
  }

  if (!user) return null;
  return <Screen title="Tài khoản">
    <View style={styles.card}>
      <Text accessibilityRole="header" style={formStyles.label}>{user.full_name}</Text>
      <Text style={styles.text}>{user.email}</Text>
      <Text style={styles.text}>Người chơi</Text>
    </View>
    <AuthFeedback message={loading ? 'Đang xử lý…' : error} />
    <Action label="Tải lại thông tin" onPress={() => perform(refreshUser)} disabled={loading} />
    <Action label="Đăng xuất" onPress={() => perform(signOut)} disabled={loading} />
    {__DEV__ && <SessionCheck path="/bookings/me" disabled={loading} />}
  </Screen>;
}
