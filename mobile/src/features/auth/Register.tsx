import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Action } from '@/components/Screen';
import { request } from '@/core/api';
import { AuthFeedback, AuthForm, Field } from './AuthForm';
import { isEmail, passwordByteLength } from './validation';

export default function Register() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);

  async function submit() {
    if (submitting.current) return;
    const full_name = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone.trim();
    if (!full_name || full_name.length > 120) return setError('Họ tên phải có từ 1 đến 120 ký tự.');
    if (!isEmail(normalizedEmail)) return setError('Vui lòng nhập email hợp lệ.');
    if (!/^(?:0|\+84)[35789][0-9]{8}$/.test(normalizedPhone)) {
      return setError('Vui lòng nhập số di động Việt Nam hợp lệ, bắt đầu bằng 0 hoặc +84.');
    }
    if (password.length < 8) return setError('Mật khẩu phải có ít nhất 8 ký tự.');
    if (passwordByteLength(password) > 72) return setError('Mật khẩu vượt quá 72 byte. Vui lòng nhập mật khẩu ngắn hơn.');

    submitting.current = true;
    setLoading(true);
    setError(null);
    try {
      await request('/auth/register', {
        method: 'POST',
        body: { full_name, email: normalizedEmail, phone: normalizedPhone, password },
      });
      router.dismissTo({ pathname: '/auth/login', params: { registered: '1' } });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không thể đăng ký tài khoản.');
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return <AuthForm title="Đăng ký">
    <AuthFeedback message={error} />
    <Field label="Họ tên" value={fullName} onChangeText={setFullName} editable={!loading} autoComplete="name" />
    <Field label="Email" value={email} onChangeText={setEmail} editable={!loading}
      autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />
    <Field label="Số điện thoại" value={phone} onChangeText={setPhone} editable={!loading}
      keyboardType="phone-pad" autoComplete="tel" />
    <Field label="Mật khẩu" value={password} onChangeText={setPassword} editable={!loading}
      secureTextEntry autoCapitalize="none" autoComplete="new-password" onSubmitEditing={submit} />
    <Action label={loading ? 'Đang đăng ký…' : 'Đăng ký'} onPress={submit} disabled={loading} />
    <Action label="Về đăng nhập" onPress={() => router.dismissTo('/auth/login')} disabled={loading} />
  </AuthForm>;
}
