import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { Screen, Action, styles } from '@/components/Screen';

export default function Booking() {
  const { facilityId, courtId } = useLocalSearchParams<{ facilityId?: string; courtId?: string }>();
  if (typeof facilityId !== 'string' || !/^[1-9]\d*$/.test(facilityId) || typeof courtId !== 'string' || !/^[1-9]\d*$/.test(courtId)) {
    return <Screen title="Đặt sân"><Text style={styles.text}>Mã điều hướng không hợp lệ.</Text>
      <Action label="Về trang chủ" onPress={() => router.replace('/home')} /></Screen>;
  }
  return <Screen title="Đặt sân">
    <Text style={styles.text}>Khung chọn giờ và báo giá.</Text>
    <Text style={styles.text}>Mã cụm sân · {facilityId}</Text>
    <Text style={styles.text}>Mã sân · {courtId}</Text>
    <Action label="Xem màn hình kết quả minh họa" onPress={() => router.push({ pathname: '/booking/result', params: { bookingId: '1' } })} />
  </Screen>;
}
