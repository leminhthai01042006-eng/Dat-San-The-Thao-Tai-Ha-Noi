import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ApiError } from '@/core/api';
import { theme } from '@/core/theme';
import { Action, Screen, styles as sharedStyles } from '@/components/Screen';
import { cancelBooking, fetchBookingDetail } from './api';
import {
  formatCancelPolicy,
  formatDateTimeVi,
  formatDateVi,
  formatDuration,
  formatTimeRange,
  formatVnd,
  getBookingStatusPresentation,
  getSportLabel,
  isBookingUpcomingCancellableCandidate,
  isHoldExpired,
  isPastCancelDeadline,
} from './format';
import { StatusBadge } from './StatusBadge';
import { isPositiveIdString, type BookingDetail } from './types';

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={localStyles.infoRow}>
      <Text style={localStyles.infoLabel}>{label}</Text>
      <Text style={localStyles.infoValue}>{value}</Text>
    </View>
  );
}

export default function Detail() {
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  const validId = isPositiveIdString(bookingId) ? bookingId : null;

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(Boolean(validId));
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelFeedback, setCancelFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const requestIdRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);

  const loadDetail = useCallback(
    async (mode: 'initial' | 'refresh' | 'focus') => {
      if (!validId) return;
      const requestId = ++requestIdRef.current;

      if (mode === 'refresh') {
        setRefreshing(true);
      } else if (mode === 'initial' || !hasLoadedOnceRef.current) {
        setLoading(true);
      }

      setErrorMessage(null);
      setNotFound(false);

      try {
        const detail = await fetchBookingDetail(validId);
        if (requestId !== requestIdRef.current) return;
        hasLoadedOnceRef.current = true;
        setUnauthorized(false);
        setBooking(detail);
      } catch (error) {
        if (requestId !== requestIdRef.current) return;
        if (error instanceof ApiError && error.status === 401) {
          setUnauthorized(true);
          setBooking(null);
        } else if (error instanceof ApiError && error.status === 404) {
          setNotFound(true);
          setBooking(null);
        } else {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Không thể tải chi tiết đơn đặt sân. Vui lòng thử lại.',
          );
        }
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [validId],
  );

  useFocusEffect(
    useCallback(() => {
      if (!validId) return;
      void loadDetail(hasLoadedOnceRef.current ? 'focus' : 'initial');
    }, [loadDetail, validId]),
  );

  async function handleConfirmCancel() {
    if (!validId || cancelling) return;
    setCancelling(true);
    setCancelFeedback(null);

    try {
      const response = await cancelBooking(validId, cancelReason);
      setConfirmingCancel(false);
      setCancelReason('');
      setCancelFeedback({
        kind: 'success',
        message: response.message || 'Đã hủy đơn đặt sân thành công.',
      });
      await loadDetail('refresh');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUnauthorized(true);
        setBooking(null);
        return;
      }

      if (error instanceof ApiError && error.code === 'CANCEL_WINDOW_CLOSED') {
        setCancelFeedback({
          kind: 'error',
          message:
            error.message ||
            'Đã quá hạn hủy đơn do chủ sân quy định. Bạn không thể hủy đơn này nữa.',
        });
        setConfirmingCancel(false);
        await loadDetail('refresh');
        return;
      }

      setCancelFeedback({
        kind: 'error',
        message:
          error instanceof Error ? error.message : 'Chưa thể hủy đơn đặt sân. Vui lòng thử lại.',
      });
    } finally {
      setCancelling(false);
    }
  }

  if (!validId) {
    return (
      <Screen title="Chi tiết đơn">
        <View style={localStyles.stateCard}>
          <Text style={localStyles.stateTitle}>Mã đơn không hợp lệ</Text>
          <Text style={localStyles.stateBody}>
            Đường dẫn thiếu mã đơn hoặc mã đơn không phải số nguyên dương.
          </Text>
          <Action label="Về lịch của tôi" onPress={() => router.replace('/history')} />
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/home')}
            style={localStyles.secondaryButton}
          >
            <Text style={localStyles.secondaryButtonText}>Về trang chủ</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const presentation = booking
    ? getBookingStatusPresentation(booking.status, booking.approval_status, booking.hold_expires_at)
    : null;
  const priceLabel = booking
    ? formatVnd(booking.total_amount ?? booking.court_rental_amount)
    : null;
  const durationLabel = booking ? formatDuration(booking.start_time, booking.end_time) : null;
  const sportLabel = booking ? getSportLabel(booking.sport_type) : null;
  const cancelPolicyLabel = booking ? formatCancelPolicy(booking.cancel_before_minutes) : null;
  const showCancelSection = booking ? isBookingUpcomingCancellableCandidate(booking) : false;
  const lateCancelWarning = booking ? isPastCancelDeadline(booking) : false;
  const addressFull = booking
    ? [booking.address, booking.district].filter(Boolean).join(', ')
    : '';

  return (
    <ScrollView
      style={sharedStyles.screen}
      contentContainerStyle={localStyles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadDetail('refresh')}
          tintColor={theme.primary}
          colors={[theme.primary]}
        />
      }
    >
      <View style={localStyles.headerRow}>
        <Text accessibilityRole="header" style={sharedStyles.title}>
          Chi tiết đơn #{validId}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Làm mới trạng thái đơn"
          disabled={loading || refreshing}
          onPress={() => void loadDetail('refresh')}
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

      {loading && !booking ? (
        <View style={localStyles.stateCard}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={localStyles.stateTitle}>Đang tải chi tiết đơn…</Text>
          <Text style={localStyles.stateBody}>
            Đang lấy thông tin mới nhất từ máy chủ Sportdi.
          </Text>
        </View>
      ) : unauthorized ? (
        <View style={localStyles.stateCard}>
          <Text style={localStyles.stateTitle}>Phiên đăng nhập đã hết hạn</Text>
          <Text style={localStyles.stateBody}>
            Vui lòng đăng nhập lại bằng tài khoản người chơi để xem chi tiết đơn đặt sân.
          </Text>
          <Action label="Đi đến đăng nhập" onPress={() => router.replace('/auth/login')} />
        </View>
      ) : notFound ? (
        <View style={localStyles.stateCard}>
          <Text style={localStyles.stateTitle}>Không tìm thấy đơn đặt sân</Text>
          <Text style={localStyles.stateBody}>
            Đơn không tồn tại hoặc không thuộc tài khoản hiện tại của bạn.
          </Text>
          <Action label="Về lịch của tôi" onPress={() => router.replace('/history')} />
        </View>
      ) : errorMessage && !booking ? (
        <View style={localStyles.errorCard}>
          <Text style={localStyles.errorTitle}>Không thể tải chi tiết đơn</Text>
          <Text style={localStyles.errorBody}>{errorMessage}</Text>
          <Action label="Thử lại" onPress={() => void loadDetail('initial')} />
        </View>
      ) : booking && presentation ? (
        <>
          {errorMessage ? (
            <View style={localStyles.inlineErrorBanner}>
              <Text style={localStyles.inlineErrorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {cancelFeedback ? (
            <View
              style={
                cancelFeedback.kind === 'success'
                  ? localStyles.successBanner
                  : localStyles.inlineErrorBanner
              }
            >
              <Text
                style={
                  cancelFeedback.kind === 'success'
                    ? localStyles.successBannerText
                    : localStyles.inlineErrorText
                }
              >
                {cancelFeedback.message}
              </Text>
            </View>
          ) : null}

          <View style={localStyles.card}>
            <View style={localStyles.statusHeader}>
              <StatusBadge
                status={booking.status}
                approvalStatus={booking.approval_status}
                holdExpiresAt={booking.hold_expires_at}
              />
              <Text style={localStyles.codeMuted}>#{booking.booking_id}</Text>
            </View>
            <Text style={localStyles.statusDescription}>{presentation.description}</Text>

            {booking.status === 'Pending' &&
            !isHoldExpired(booking.hold_expires_at) &&
            booking.hold_expires_at ? (
              <View style={localStyles.holdBox}>
                <Text style={localStyles.holdBoxText}>
                  Hạn giữ chỗ chờ duyệt: {formatDateTimeVi(booking.hold_expires_at)}
                </Text>
              </View>
            ) : null}

            {booking.cancel_reason ? (
              <View style={localStyles.reasonBox}>
                <Text style={localStyles.reasonTitle}>Lý do hủy / từ chối</Text>
                <Text style={localStyles.reasonText}>{booking.cancel_reason}</Text>
              </View>
            ) : null}
          </View>

          <View style={localStyles.card}>
            <Text style={localStyles.sectionTitle}>Thông tin sân</Text>
            <InfoRow label="Sân con" value={booking.court_name} />
            {sportLabel ? <InfoRow label="Môn thể thao" value={sportLabel} /> : null}
            <InfoRow label="Cụm sân" value={booking.facility_name} />
            {addressFull ? <InfoRow label="Địa chỉ" value={addressFull} /> : null}
            {booking.hotline ? <InfoRow label="Hotline cụm sân" value={booking.hotline} /> : null}
            <InfoRow label="Mã đơn hệ thống" value={booking.booking_code} />
          </View>

          <View style={localStyles.card}>
            <Text style={localStyles.sectionTitle}>Thời gian & giá thuê dự kiến</Text>
            <InfoRow label="Ngày chơi" value={formatDateVi(booking.start_time)} />
            <InfoRow label="Khung giờ" value={formatTimeRange(booking.start_time, booking.end_time)} />
            {durationLabel ? <InfoRow label="Thời lượng" value={durationLabel} /> : null}
            {priceLabel ? (
              <View style={localStyles.priceHighlight}>
                <Text style={localStyles.priceHighlightLabel}>Giá thuê dự kiến</Text>
                <Text style={localStyles.priceHighlightValue}>{priceLabel}</Text>
              </View>
            ) : null}
            <Text style={localStyles.priceFootnote}>
              Sportdi không thu tiền trực tuyến. Mức giá trên là giá thuê dự kiến do hệ thống tính theo khung giờ.
            </Text>
          </View>

          {(cancelPolicyLabel || booking.cancel_deadline || booking.created_at) && (
            <View style={localStyles.card}>
              <Text style={localStyles.sectionTitle}>Chính sách hủy & thời điểm tạo</Text>
              {cancelPolicyLabel ? <InfoRow label="Quy định hủy" value={cancelPolicyLabel} /> : null}
              {booking.cancel_deadline ? (
                <InfoRow label="Hạn hủy hợp lệ" value={formatDateTimeVi(booking.cancel_deadline)} />
              ) : null}
              {booking.created_at ? (
                <InfoRow label="Tạo đơn lúc" value={formatDateTimeVi(booking.created_at)} />
              ) : null}
            </View>
          )}

          {showCancelSection && (
            <View style={localStyles.card}>
              <Text style={localStyles.sectionTitle}>Hủy đơn đặt sân</Text>
              {lateCancelWarning ? (
                <Text style={localStyles.warningText}>
                  Lưu ý: Thời điểm hiện tại đã qua hạn hủy do cụm sân quy định. Nếu bạn gửi yêu cầu hủy, máy chủ sẽ từ chối theo chính sách cụm sân.
                </Text>
              ) : (
                <Text style={localStyles.cancelHint}>
                  Khi hủy đơn thành công, khung giờ sẽ được giải phóng ngay để người khác có thể đặt.
                </Text>
              )}

              {!confirmingCancel ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={cancelling}
                  onPress={() => {
                    setCancelFeedback(null);
                    setConfirmingCancel(true);
                  }}
                  style={({ pressed }) => [
                    localStyles.dangerButton,
                    (pressed || cancelling) && localStyles.pressed,
                  ]}
                >
                  <Text style={localStyles.dangerButtonText}>Hủy đơn đặt sân</Text>
                </Pressable>
              ) : (
                <View style={localStyles.confirmBox}>
                  <Text style={localStyles.confirmTitle}>Xác nhận hủy đơn này?</Text>
                  <TextInput
                    value={cancelReason}
                    onChangeText={setCancelReason}
                    placeholder="Lý do hủy (không bắt buộc, tối đa 255 ký tự)"
                    placeholderTextColor="#64748B"
                    maxLength={255}
                    editable={!cancelling}
                    style={localStyles.reasonInput}
                  />
                  <View style={localStyles.confirmActions}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={cancelling}
                      onPress={() => {
                        setConfirmingCancel(false);
                        setCancelReason('');
                      }}
                      style={({ pressed }) => [
                        localStyles.secondaryButton,
                        localStyles.flexButton,
                        (pressed || cancelling) && localStyles.pressed,
                      ]}
                    >
                      <Text style={localStyles.secondaryButtonText}>Giữ lại đơn</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      disabled={cancelling}
                      onPress={() => void handleConfirmCancel()}
                      style={({ pressed }) => [
                        localStyles.dangerButton,
                        localStyles.flexButton,
                        (pressed || cancelling) && localStyles.pressed,
                      ]}
                    >
                      <Text style={localStyles.dangerButtonText}>
                        {cancelling ? 'Đang hủy…' : 'Xác nhận hủy'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          )}

          <Action label="Quay lại Lịch của tôi" onPress={() => router.replace('/history')} />
        </>
      ) : null}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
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
  card: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E8E0D0',
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  codeMuted: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  statusDescription: {
    fontSize: 15,
    color: theme.text,
    lineHeight: 22,
  },
  holdBox: {
    backgroundColor: '#FEF3DC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#F5D48E',
  },
  holdBoxText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#9A5B00',
  },
  reasonBox: {
    backgroundColor: '#FFF5F5',
    borderRadius: 10,
    padding: 10,
    gap: 4,
    borderWidth: 1,
    borderColor: '#F6C2BE',
  },
  reasonTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B42318',
  },
  reasonText: {
    fontSize: 14,
    color: '#7F1D1D',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.primary,
    marginBottom: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F4EFE4',
  },
  infoLabel: {
    fontSize: 14,
    color: '#64748B',
    flexShrink: 0,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.text,
    textAlign: 'right',
    flex: 1,
  },
  priceHighlight: {
    backgroundColor: '#EBF3FC',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  priceHighlightLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.primary,
  },
  priceHighlightValue: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.primary,
  },
  priceFootnote: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
  },
  cancelHint: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
  },
  warningText: {
    fontSize: 14,
    color: '#9A5B00',
    backgroundColor: '#FEF3DC',
    padding: 10,
    borderRadius: 10,
    lineHeight: 20,
  },
  confirmBox: {
    gap: 10,
    paddingTop: 4,
  },
  confirmTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#B42318',
  },
  reasonInput: {
    backgroundColor: '#FAF7F0',
    borderWidth: 1,
    borderColor: '#D6CFC0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.text,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
  },
  flexButton: {
    flex: 1,
  },
  dangerButton: {
    backgroundColor: '#B42318',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  dangerButtonText: {
    color: theme.surface,
    fontWeight: '700',
    fontSize: 15,
  },
  secondaryButton: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: theme.text,
    fontWeight: '700',
    fontSize: 15,
  },
  stateCard: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 20,
    gap: 12,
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
  inlineErrorBanner: {
    backgroundColor: '#FFF5F5',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F5C2C0',
  },
  inlineErrorText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#B42318',
    lineHeight: 20,
  },
  successBanner: {
    backgroundColor: '#E6F2EC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#B7DFC8',
  },
  successBannerText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#166534',
    lineHeight: 20,
  },
});
