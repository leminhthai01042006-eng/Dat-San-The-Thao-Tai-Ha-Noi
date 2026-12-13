import { useState } from 'react';
import { View } from 'react-native';
import { Action, styles } from '@/components/Screen';
import { ApiError, request } from '@/core/api';
import { AuthFeedback } from './AuthForm';

export function SessionCheck({ path, disabled }: { path: '/auth/me' | '/bookings/me'; disabled: boolean }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function check() {
    setLoading(true);
    setMessage(null);
    try {
      await request(path);
      setMessage('Yêu cầu thành công.');
    } catch (failure) {
      const status = failure instanceof ApiError && failure.status ? `HTTP ${failure.status} · ` : '';
      setMessage(status + (failure instanceof Error ? failure.message : 'Không thể kiểm tra.'));
    } finally {
      setLoading(false);
    }
  }

  return <View style={styles.card}>
    <Action label={loading ? 'Đang kiểm tra…' : `Kiểm tra ${path} (dev)`} onPress={check} disabled={disabled || loading} />
    <AuthFeedback message={message} />
  </View>;
}
