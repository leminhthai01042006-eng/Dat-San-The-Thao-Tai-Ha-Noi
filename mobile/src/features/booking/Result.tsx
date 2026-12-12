import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { Screen, Action, styles } from '@/components/Screen';

export default function Result() {
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  if (typeof bookingId !== 'string' || !/^[1-9]\d*$/.test(bookingId)) {
    return <Screen title="Kết quả minh họa"><Text style={styles.text}>Mã điều hướng không hợp lệ.</Text>
      <Action label="Về trang chủ" onPress={() => router.replace('/home')} /></Screen>;
  }
  return <Screen title="Kết quả minh họa">
    <Text style={styles.text}>Đây là bản xem trước. Chưa tạo đơn đặt sân.</Text>
    <Text style={styles.text}>Mã đơn · {bookingId}</Text>
    <Action label="Xem chi tiết minh họa" onPress={() => router.push({ pathname: '/history/[bookingId]', params: { bookingId } })} />
    <Action label="Về lịch của tôi" onPress={() => router.replace('/history')} />
  </Screen>;
}
