import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { Screen, Action, styles } from '@/components/Screen';

export default function Facility() {
  const { facilityId } = useLocalSearchParams<{ facilityId?: string }>();
  if (typeof facilityId !== 'string' || !/^[1-9]\d*$/.test(facilityId)) {
    return <Screen title="Chi tiết cụm sân"><Text style={styles.text}>Mã điều hướng không hợp lệ.</Text>
      <Action label="Về trang chủ" onPress={() => router.replace('/home')} /></Screen>;
  }
  return <Screen title="Chi tiết cụm sân">
    <Text style={styles.text}>Mã cụm sân · {facilityId}</Text>
    <Action label="Chọn sân con minh họa" onPress={() => router.push({ pathname: '/booking', params: { facilityId, courtId: '1' } })} />
  </Screen>;
}
