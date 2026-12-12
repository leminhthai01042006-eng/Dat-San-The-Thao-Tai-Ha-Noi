import { router } from 'expo-router';
import { Text } from 'react-native';
import { Screen, Action, styles } from '@/components/Screen';

export default function Login() {
  return <Screen title="Đăng nhập">
    <Text style={styles.text}>Bạn có thể mở khung ứng dụng để thử điều hướng và kết nối máy chủ.</Text>
    <Action label="Mở khung ứng dụng" onPress={() => router.replace('/home')} />
    <Action label="Đến trang đăng ký" onPress={() => router.push('/auth/register')} />
  </Screen>;
}
