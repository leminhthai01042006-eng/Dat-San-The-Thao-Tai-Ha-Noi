import { router } from 'expo-router';
import { Text } from 'react-native';
import { Screen, Action, styles } from '@/components/Screen';

export default function Profile() {
  return <Screen title="Tài khoản">
    <Text style={styles.text}>Khung thông tin người chơi.</Text>
    <Action label="Đến trang đăng nhập" onPress={() => router.push('/auth/login')} />
  </Screen>;
}
