import { useState } from 'react';
import { Text, View } from 'react-native';
import { ApiError, request } from '@/core/api';
import { Action, styles } from './Screen';

async function health() {
  const data = await request<{ status: string; database: string }>('/health');
  if (data.status !== 'ok' || data.database !== 'connected') throw new Error('Máy chủ chưa sẵn sàng.');
  return 'Máy chủ hoạt động, đã kết nối MySQL.';
}

async function sports() {
  const rows = await request<{ sport_code: string; name: string }[]>('/facilities/sports');
  if (!Array.isArray(rows) || rows.some(row => typeof row?.name !== 'string' || typeof row?.sport_code !== 'string')) {
    throw new Error('Danh sách môn không đúng định dạng.');
  }
  return rows.length ? rows.map(row => row.name).join(', ') : 'Chưa có môn thể thao đang hoạt động.';
}

function Check({ label, run }: { label: string; run(): Promise<string> }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  async function check() {
    setBusy(true);
    try {
      setResult(await run());
    } catch (error) {
      const prefix = error instanceof ApiError && error.status ? `HTTP ${error.status} · ` : '';
      setResult(prefix + (error instanceof Error ? error.message : 'Kiểm tra thất bại.'));
    } finally {
      setBusy(false);
    }
  }
  return <View style={styles.card}>
    <Action label={label} onPress={check} disabled={busy} />
    <Text accessibilityLiveRegion="polite" style={styles.text}>{busy ? 'Đang kiểm tra…' : result || 'Chưa kiểm tra'}</Text>
  </View>;
}

export function BackendChecks() {
  return <>
    <Check label="Kiểm tra kết nối máy chủ" run={health} />
    <Check label="Tải danh sách môn thể thao" run={sports} />
  </>;
}
