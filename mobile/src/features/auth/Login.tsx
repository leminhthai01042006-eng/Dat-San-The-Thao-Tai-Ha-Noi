import { useLocalSearchParams, router } from 'expo-router';
import { useState } from 'react';
import { Action } from '@/components/Screen';
import { useAuth } from '@/core/auth';
import { AuthFeedback, AuthForm, Field } from './AuthForm';
import { SessionCheck } from './SessionCheck';
import { isEmail, passwordByteLength } from './validation';

export default function Login() {
  const { registered } = useLocalSearchParams<{ registered?: string }>();
  const { signIn, loading, sessionMessage, refreshUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (loading) return;
    setError(null);
    if (!isEmail(email.trim())) return setError('Vui lòng nhập email hợp lệ.');
    if (!password || passwordByteLength(password) > 72) return setError('Vui lòng nhập mật khẩu hợp lệ, tối đa 72 byte.');
    try {
      await signIn(email, password);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không thể đăng nhập.');
    }
  }

  return <AuthForm title="Đăng nhập">
    <AuthFeedback message={error ?? sessionMessage ?? (registered === '1' ? 'Đăng ký thành công. Bạn có thể đăng nhập.' : null)} />
    <Field label="Email" value={email} onChangeText={setEmail} editable={!loading}
      autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />
    <Field label="Mật khẩu" value={password} onChangeText={setPassword} editable={!loading}
      secureTextEntry autoCapitalize="none" autoComplete="current-password" onSubmitEditing={submit} />
    <Action label={loading ? 'Đang xử lý…' : 'Đăng nhập'} onPress={submit} disabled={loading} />
    <Action label="Tạo tài khoản" onPress={() => router.push('/auth/register')} disabled={loading} />
    {sessionMessage && <Action label="Kiểm tra lại phiên" disabled={loading} onPress={async () => {
      setError(null);
      try {
        await refreshUser();
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'Không thể kiểm tra phiên.');
      }
    }} />}
    {__DEV__ && <SessionCheck path="/auth/me" disabled={loading} />}
  </AuthForm>;
}
