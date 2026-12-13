import { router } from 'expo-router';
import { Text } from 'react-native';
import { Screen, Action, styles } from '@/components/Screen';

export default function History() {
  return <Screen title="Lịch của tôi">
    <Text style={styles.text}>Danh sách đơn sẽ được kết nối sau khi kiểm thử phiên đăng nhập.</Text>
    <Action label="Mở chi tiết minh họa" onPress={() => router.push({ pathname: '/history/[bookingId]', params: { bookingId: '1' } })} />
  </Screen>;
}
