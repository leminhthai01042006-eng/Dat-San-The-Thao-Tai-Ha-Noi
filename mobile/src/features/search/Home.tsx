import { router } from 'expo-router';
import { Screen, Action } from '@/components/Screen';
import { BackendChecks } from '@/components/BackendChecks';

export default function Home() {
  return <Screen title="Trang chủ">
    <Action label="Tìm sân" onPress={() => router.push('/search')} />
    <BackendChecks />
  </Screen>;
}
