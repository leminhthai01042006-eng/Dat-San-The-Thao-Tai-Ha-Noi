import { router } from 'expo-router';
import { Text } from 'react-native';
import { Screen, Action, styles } from '@/components/Screen';

export default function Search() {
  return <Screen title="Tìm sân">
    <Text style={styles.text}>Các mã minh họa chỉ dùng để thử chuyển màn hình.</Text>
    <Action label="Mở cụm sân minh họa" onPress={() => router.push({ pathname: '/courts/[facilityId]', params: { facilityId: '1' } })} />
  </Screen>;
}
