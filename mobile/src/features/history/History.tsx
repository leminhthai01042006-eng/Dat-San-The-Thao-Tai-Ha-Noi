import { useCallback, useMemo, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ApiError } from '@/core/api';
import { useAuth } from '@/core/auth';
import { theme } from '@/core/theme';
import { Action, styles as sharedStyles } from '@/components/Screen';
import { fetchMyBookings } from './api';
import {
  formatDateTimeVi,
  formatDateVi,
  formatTimeRange,
  formatVnd,
  getSportLabel,
  isHoldExpired,
  matchesHistoryFilter,
} from './format';
import { StatusBadge } from './StatusBadge';
import type { BookingListItem, HistoryFilterKey } from './types';

const FILTER_OPTIONS: { key: HistoryFilterKey; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'confirmed', label: 'Đã xác nhận' },
  { key: 'pending', label: 'Chờ duyệt' },
  { key: 'closed', label: 'Đã hủy / Hết hạn' },
];

export default function History() {
  const { user, loading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<BookingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [activeFilter, setActiveFilter] = useState<HistoryFilterKey>('all');
  const requestIdRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);

  const loadBookings = useCallback(async (mode: 'initial' | 'refresh' | 'focus') => {
    const requestId = ++requestIdRef.current;

    if (mode === 'refresh') {
      setRefreshing(true);
    } else if (mode === 'initial' || !hasLoadedOnceRef.current) {
      setLoading(true);
    }
    setErrorMessage(null);

    try {
      const items = await fetchMyBookings();
      if (requestId !== requestIdRef.current) return;
      hasLoadedOnceRef.current = true;
      setUnauthorized(false);
      setBookings(items);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      if (error instanceof ApiError && error.status === 401) {
        setUnauthorized(true);
        setBookings([]);
        setErrorMessage(null);
      } else {
        setUnauthorized(false);
        setErrorMessage(
          error instanceof Error ? error.message : 'Không thể tải lịch đặt sân. Vui lòng thử lại.',
        );
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadBookings(hasLoadedOnceRef.current ? 'focus' : 'initial');
    }, [loadBookings]),
  );

  const counts = useMemo(() => {
    let confirmed = 0;
    let pending = 0;
    let closed = 0;

    for (const item of bookings) {
      if (item.status === 'Confirmed' || item.status === 'Completed') {
        confirmed += 1;
      } else if (item.status === 'Pending' && !isHoldExpired(item.hold_expires_at)) {
        pending += 1;
      } else {
        closed += 1;
      }
    }

    return { all: bookings.length, confirmed, pending, closed };
  }, [bookings]);

  const visibleBookings = useMemo(
    () => bookings.filter((item) => matchesHistoryFilter(item, activeFilter)),
    [bookings, activeFilter],
  );

  return (
    <ScrollView
      style={sharedStyles.screen}
      contentContainerStyle={localStyles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadBookings('refresh')}
          tintColor={theme.primary}
          colors={[theme.primary]}
        />
      }
    >
      <View style={localStyles.headerRow}>
        <View style={localStyles.headerCopy}>
          <Text accessibilityRole="header" style={sharedStyles.title}>
            Lịch của tôi
          </Text>
          <Text style={localStyles.subtitle}>
            {user ? `Tài khoản: ${user.full_name}` : 'Theo dõi trạng thái đơn và hủy lịch trước hạn'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Làm mới danh sách lịch đặt sân"
          disabled={loading || refreshing}
          onPress={() => void loadBookings('refresh')}
          style={({ pressed }) => [
            localStyles.refreshButton,
            (pressed || loading || refreshing) && localStyles.pressed,
          ]}
        >
          <Text style={localStyles.refreshButtonText}>
            {refreshing ? 'Đang tải…' : 'Làm mới'}
          </Text>
        </Pressable>
      </View>

      {!unauthorized && !loading && !errorMessage && bookings.length > 0 && (
        <View style={localStyles.summaryCard}>
          <View style={localStyles.summaryStat}>
            <Text style={localStyles.summaryNumber}>{counts.all}</Text>
            <Text style={localStyles.summaryLabel}>Tổng đơn</Text>
          </View>
          <View style={localStyles.summaryDivider} />
          <View style={localStyles.summaryStat}>
            <Text style={localStyles.summaryNumber}>{counts.confirmed}</Text>
            <Text style={localStyles.summaryLabel}>Đã xác nhận</Text>
          </View>
          <View style={localStyles.summaryDivider} />
          <View style={localStyles.summaryStat}>
            <Text style={localStyles.summaryNumber}>{counts.pending}</Text>
            <Text style={localStyles.summaryLabel}>Chờ duyệt</Text>
          </View>
        </View>
      )}

      {!unauthorized && bookings.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={localStyles.filterRow}
        >
          {FILTER_OPTIONS.map((option) => {
            const active = activeFilter === option.key;
            const count = counts[option.key];
            return (
              <Pressable
                key={option.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setActiveFilter(option.key)}
                style={[localStyles.filterChip, active && localStyles.filterChipActive]}
              >
                <Text style={[localStyles.filterText, active && localStyles.filterTextActive]}>
                  {option.label} ({count})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {(loading || authLoading) && !refreshing && bookings.length === 0 ? (
        <View style={localStyles.stateCard}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={localStyles.stateTitle}>Đang tải lịch đặt sân…</Text>
          <Text style={localStyles.stateBody}>
            Hệ thống đang đồng bộ danh sách đơn mới nhất từ máy chủ Sportdi.
          </Text>
        </View>
      ) : unauthorized ? (
        <View style={localStyles.stateCard}>
          <Text style={localStyles.stateTitle}>Bạn chưa đăng nhập</Text>
          <Text style={localStyles.stateBody}>
            Vui lòng đăng nhập bằng tài khoản người chơi để xem lịch đặt sân và quản lý đơn của bạn.
          </Text>
          <Action label="Đi đến đăng nhập" onPress={() => router.replace('/auth/login')} />
        </View>
      ) : errorMessage ? (
        <View style={localStyles.errorCard}>
          <Text style={localStyles.errorTitle}>Không thể tải lịch đặt sân</Text>
          <Text style={localStyles.errorBody}>{errorMessage}</Text>
          <Action label="Thử lại" onPress={() => void loadBookings('initial')} />
        </View>
      ) : bookings.length === 0 ? (
        <View style={localStyles.stateCard}>
          <Text style={localStyles.stateTitle}>Chưa có đơn đặt sân nào</Text>
          <Text style={localStyles.stateBody}>
            Khi bạn đặt sân trên Sportdi, lịch đã xác nhận và đơn chờ chủ sân duyệt sẽ hiển thị tại đây.
          </Text>
          <Action label="Tìm sân ngay" onPress={() => router.push('/home')} />
        </View>
      ) : visibleBookings.length === 0 ? (
        <View style={localStyles.stateCard}>
          <Text style={localStyles.stateTitle}>Không có đơn thuộc mục này</Text>
          <Text style={localStyles.stateBody}>
            Chọn bộ lọc khác hoặc bấm Làm mới để cập nhật trạng thái mới nhất từ chủ sân.
          </Text>
          <Action label="Xem tất cả đơn" onPress={() => setActiveFilter('all')} />
        </View>
      ) : (
        <View style={localStyles.list}>
          {visibleBookings.map((item) => {
            const priceLabel = formatVnd(item.total_amount ?? item.court_rental_amount);
            const sportLabel = getSportLabel(item.sport_type);
            const pendingActive = item.status === 'Pending' && !isHoldExpired(item.hold_expires_at);

            return (
              <Pressable
                key={item.booking_id}
                accessibilityRole="button"
                accessibilityLabel={`Xem chi tiết đơn ${item.court_name} tại ${item.facility_name}`}
                onPress={() =>
                  router.push({
                    pathname: '/history/[bookingId]',
                    params: { bookingId: String(item.booking_id) },
                  })
                }
                style={({ pressed }) => [localStyles.bookingCard, pressed && localStyles.cardPressed]}
              >
                <View style={localStyles.cardTopRow}>
                  <View style={localStyles.cardTitleWrap}>
                    {sportLabel ? <Text style={localStyles.sportTag}>{sportLabel}</Text> : null}
                    <Text style={localStyles.courtName}>{item.court_name}</Text>
                    <Text style={localStyles.facilityName}>{item.facility_name}</Text>
                  </View>
                  <StatusBadge
                    status={item.status}
                    approvalStatus={item.approval_status}
                    holdExpiresAt={item.hold_expires_at}
                  />
                </View>

                <View style={localStyles.scheduleBox}>
                  <Text style={localStyles.timeText}>
                    {formatTimeRange(item.start_time, item.end_time)}
                  </Text>
                  <Text style={localStyles.dateText}>{formatDateVi(item.start_time)}</Text>
                </View>

                {pendingActive && item.hold_expires_at ? (
                  <Text style={localStyles.holdNotice}>
                    Giữ chỗ chờ duyệt đến {formatDateTimeVi(item.hold_expires_at)}
                  </Text>
                ) : null}

                <View style={localStyles.cardFooter}>
                  <View>
                    {priceLabel ? (
                      <Text style={localStyles.priceText}>Giá thuê dự kiến: {priceLabel}</Text>
                    ) : (
                      <Text style={localStyles.codeText}>Mã đơn #{item.booking_id}</Text>
                    )}
                  </View>
                  <Text style={localStyles.detailLink}>Chi tiết →</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerCopy: {
    flex: 1,
    gap: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#475569',
  },
  refreshButton: {
    backgroundColor: theme.surface,
    borderColor: theme.accent,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  refreshButtonText: {
    color: theme.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
  summaryCard: {
    backgroundColor: theme.primary,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  summaryStat: {
    alignItems: 'center',
    flex: 1,
    gap: 2,
  },
  summaryNumber: {
    color: theme.surface,
    fontSize: 22,
    fontWeight: '800',
  },
  summaryLabel: {
    color: '#D6E6F7',
    fontSize: 12,
    fontWeight: '600',
  },
  summaryDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: '#D6CFC0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  filterChipActive: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.text,
  },
  filterTextActive: {
    color: theme.surface,
  },
  list: {
    gap: 12,
  },
  bookingCard: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E8E0D0',
  },
  cardPressed: {
    opacity: 0.88,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardTitleWrap: {
    flex: 1,
    gap: 2,
  },
  sportTag: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.accent,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  courtName: {
    fontSize: 17,
    fontWeight: '700',
    color: theme.text,
  },
  facilityName: {
    fontSize: 14,
    color: '#475569',
  },
  scheduleBox: {
    backgroundColor: '#F6F1E6',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  timeText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.primary,
  },
  dateText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.text,
  },
  holdNotice: {
    fontSize: 13,
    fontWeight: '600',
    color: '#9A5B00',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1ECE0',
    paddingTop: 10,
    gap: 8,
  },
  priceText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.text,
  },
  codeText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  detailLink: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.accent,
  },
  stateCard: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 20,
    gap: 12,
    alignItems: 'stretch',
    borderWidth: 1,
    borderColor: '#E8E0D0',
  },
  stateTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.text,
    textAlign: 'center',
  },
  stateBody: {
    fontSize: 15,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 22,
  },
  errorCard: {
    backgroundColor: '#FFF5F5',
    borderRadius: 14,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: '#F5C2C0',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#B42318',
  },
  errorBody: {
    fontSize: 15,
    color: '#7F1D1D',
    lineHeight: 22,
  },
});
