import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { Screen, Action, styles } from '@/components/Screen';

export default function Detail() {
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  if (typeof bookingId !== 'string' || !/^[1-9]\d*$/.test(bookingId)) {
    return <Screen title="Chi tiết đơn"><Text style={styles.text}>Mã điều hướng không hợp lệ.</Text>
      <Action label="Về trang chủ" onPress={() => router.replace('/home')} /></Screen>;
  }
  return <Screen title="Chi tiết đơn">
    <Text style={styles.text}>Màn hình minh họa điều hướng.</Text>
    <Text style={styles.text}>Mã đơn · {bookingId}</Text>
    <Action label="Về lịch của tôi" onPress={() => router.replace('/history')} />
  </Screen>;
}
