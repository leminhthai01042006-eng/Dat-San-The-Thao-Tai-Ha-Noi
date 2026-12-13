import { useState } from 'react';
import { Linking, Text } from 'react-native';
import { Action } from '@/components/Screen';
import type { Facility } from './model';
import { s } from './ui';

function coordinate(value: unknown, limit: number) {
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim())) {
    value = Number(value);
  }
  return typeof value === 'number' && Math.abs(value) <= limit ? value : null;
}

export function FacilityAddress({ facility }: { facility: Facility }) {
  const [failed, setFailed] = useState(false);
  const latitude = coordinate(facility.latitude, 90);
  const longitude = coordinate(facility.longitude, 180);
  const address = [facility.address, facility.district, facility.city].filter(Boolean).join(' · ');

  async function openMap() {
    setFailed(false);
    const pin = encodeURIComponent(`${latitude},${longitude}`);
    try {
      await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${pin}`);
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <Text style={s.body}>{address}</Text>
      {latitude !== null && longitude !== null && (
        <Action label="Xem địa chỉ" onPress={openMap} />
      )}
      {failed && (
        <Text accessibilityRole="alert" style={s.body}>
          Không mở được Google Maps. Hãy thử lại hoặc tìm theo tọa độ {latitude}, {longitude}.
        </Text>
      )}
    </>
  );
}
