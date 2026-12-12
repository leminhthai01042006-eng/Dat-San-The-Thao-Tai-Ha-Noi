import { router } from 'expo-router';
import { Text } from 'react-native';
import { Screen, Action, styles } from '@/components/Screen';

export default function Register() {
  return <Screen title="Đăng ký">
    <Text style={styles.text}>Biểu mẫu đăng ký sẽ được bổ sung ở giai đoạn tài khoản.</Text>
    <Action label="Về đăng nhập" onPress={() => router.replace('/auth/login')} />
  </Screen>;
}
