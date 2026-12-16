import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Action, Screen } from '@/components/Screen';
import { fetchBookingReceipt } from './api';
import {
  formatCancelPolicyVi,
  formatDateTimeVi,
  formatDateVi,
  formatDurationFromRange,
  formatMoneyVnd,
  formatTimeRangeVi,
  getSportLabelVi,
} from './time';
import { parsePositiveId, type BookingReceiptDetail } from './types';
import {
  bookingPalette,
  classifyBookingError,
  ErrorBanner,
  getBookingStatusVisual,
  InfoRow,
  LoadingCard,
  OutlineButton,
  StatusPill,
  uiStyles,
  type ClassifiedError,
} from './ui';

function shortBookingCode(code: string): string {
  const trimmed = code.trim();
  if (trimmed.length <= 12) return trimmed.toUpperCase();
  return `${trimmed.slice(0, 8).toUpperCase()}…`;
}

export default function Result() {
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  const bookingIdNum =
    typeof bookingId === 'string' ? parsePositiveId(bookingId) : null;

  const [receiptState, setReceiptState] = useState<{
    loading: boolean;
    data: BookingReceiptDetail | null;
    error: ClassifiedError | null;
  }>({ loading: true, data: null, error: null });
  const [reloadTick, setReloadTick] = useState(0);
  const mountedOnceRef = useRef(false);

  useEffect(() => {
    if (bookingIdNum === null) return;
    let active = true;
    setReceiptState((prev) => ({ ...prev, loading: true, error: null }));

    fetchBookingReceipt(bookingIdNum)
      .then((detail) => {
        if (!active) return;
        setReceiptState({ loading: false, data: detail, error: null });
      })
      .catch((err) => {
        if (!active) return;
        // Nếu máy chủ trả lỗi (401/403/404/500/mất mạng), xóa data cũ hoặc giữ trạng thái lỗi rõ ràng,
        // tuyệt đối không tự dựng trạng thái thành công từ query params.
        setReceiptState((prev) => ({
          loading: false,
          data: err && typeof err === 'object' && 'status' in err && Number((err as { status: unknown }).status) > 0
            ? null
            : prev.data,
          error: classifyBookingError(err, 'load'),
        }));
      });

    return () => {
      active = false;
    };
  }, [bookingIdNum, reloadTick]);

  // Tự làm mới trạng thái đơn khi người dùng quay lại màn hình này (ví dụ sau khi chủ sân duyệt trên Web)
  useFocusEffect(
    useCallback(() => {
      if (!mountedOnceRef.current) {
        mountedOnceRef.current = true;
        return;
      }
      if (bookingIdNum !== null) {
        setReloadTick((v) => v + 1);
      }
    }, [bookingIdNum]),
  );

  if (bookingIdNum === null) {
    return (
      <Screen title="Kết quả đặt sân">
        <View style={uiStyles.card}>
          <Text style={uiStyles.sectionTitle}>Mã đơn không hợp lệ</Text>
          <Text style={uiStyles.bodyText}>
            Không tìm thấy mã đơn đặt sân hợp lệ trên đường dẫn. Vui lòng kiểm tra trong mục Lịch của
            tôi.
          </Text>
          <Action label="Về lịch của tôi" onPress={() => router.replace('/history')} />
          <OutlineButton
            label="Về trang chủ"
            tone="neutral"
            onPress={() => router.replace('/home')}
          />
        </View>
      </Screen>
    );
  }

  const detail = receiptState.data;

  // Khi chưa có dữ liệu xác thực từ GET /bookings/:bookingId/receipt, tuyệt đối không hiển thị trạng thái thành công
  if (!detail) {
    if (receiptState.loading) {
      return (
        <Screen title="Kết quả đặt sân">
          <LoadingCard message={`Đang xác thực thông tin đơn #${bookingIdNum} từ máy chủ...`} />
        </Screen>
      );
    }

    return (
      <Screen title="Kết quả đặt sân">
        {receiptState.error ? (
          <ErrorBanner
            info={receiptState.error}
            onRetry={
              receiptState.error.canRetry
                ? () => setReloadTick((v) => v + 1)
                : undefined
            }
          />
        ) : null}
        <Action label="Về lịch của tôi" onPress={() => router.replace('/history')} />
        <OutlineButton
          label="Về trang chủ"
          tone="neutral"
          onPress={() => router.replace('/home')}
        />
      </Screen>
    );
  }

  const visual = getBookingStatusVisual(
    detail.status,
    detail.approval_status,
    detail.hold_expires_at,
  );
  const durationLabel = formatDurationFromRange(detail.start_time, detail.end_time);
  const sportLabel = detail.sport_type ? getSportLabelVi(detail.sport_type) : null;
  const addressLabel =
    detail.address && detail.district
      ? `${detail.address} · ${detail.district}`
      : detail.address ?? null;
  const cancelPolicy = formatCancelPolicyVi(detail.cancel_before_minutes);

  return (
    <Screen title="Kết quả đặt sân">
      <View
        style={[
          rStyles.bannerCard,
          { backgroundColor: visual.bg, borderColor: visual.border },
        ]}
      >
        <StatusPill
          status={detail.status}
          approvalStatus={detail.approval_status}
          holdExpiresAt={detail.hold_expires_at}
        />
        <Text style={[rStyles.bannerHeadline, { color: visual.text }]}>
          {visual.headline}
        </Text>
        <Text style={[rStyles.bannerDesc, { color: visual.text }]}>
          {visual.description}
        </Text>

        {detail.status === 'Pending' && detail.hold_expires_at ? (
          <View style={rStyles.holdBox}>
            <Text style={rStyles.holdLabel}>Thời hạn giữ chỗ chờ chủ sân duyệt:</Text>
            <Text style={rStyles.holdValue}>{formatDateTimeVi(detail.hold_expires_at)}</Text>
          </View>
        ) : null}
      </View>

      {receiptState.error ? (
        <ErrorBanner
          info={receiptState.error}
          onRetry={
            receiptState.error.canRetry
              ? () => setReloadTick((v) => v + 1)
              : undefined
          }
          retryLabel="Thử đồng bộ lại"
        />
      ) : null}

      <View style={uiStyles.card}>
        <View style={rStyles.headerRow}>
          <Text style={uiStyles.sectionTitle}>Chi tiết đơn #{detail.booking_id}</Text>
          {receiptState.loading ? (
            <ActivityIndicator color={bookingPalette.primary} size="small" />
          ) : null}
        </View>

        <InfoRow label="Mã đơn hệ thống" value={`#${detail.booking_id}`} />
        <InfoRow label="Mã tham chiếu" value={shortBookingCode(detail.booking_code)} />
        <View style={uiStyles.divider} />

        <InfoRow label="Cụm sân" value={detail.facility_name} />
        {addressLabel ? <InfoRow label="Địa chỉ" value={addressLabel} /> : null}
        <InfoRow
          label="Sân đặt"
          value={sportLabel ? `${detail.court_name} · ${sportLabel}` : detail.court_name}
        />
        {detail.hotline ? <InfoRow label="Hotline cụm sân" value={detail.hotline} /> : null}

        <View style={uiStyles.divider} />

        <InfoRow label="Ngày chơi" value={formatDateVi(detail.start_time.slice(0, 10))} />
        <InfoRow
          label="Khung giờ"
          value={formatTimeRangeVi(detail.start_time, detail.end_time)}
        />
        {durationLabel ? <InfoRow label="Thời lượng" value={durationLabel} /> : null}

        <View style={uiStyles.divider} />

        <InfoRow
          label="Giá thuê dự kiến"
          value={formatMoneyVnd(detail.total_amount)}
          emphasize
        />

        {cancelPolicy ? <InfoRow label="Chính sách hủy" value={cancelPolicy} /> : null}
        {detail.cancel_deadline ? (
          <InfoRow label="Hạn hủy đơn" value={formatDateTimeVi(detail.cancel_deadline)} />
        ) : null}

        <View style={rStyles.noteBox}>
          <Text style={rStyles.noteText}>
            Ứng dụng Sportdi không thu tiền trực tuyến. Vui lòng có mặt đúng khung giờ đã đặt và làm
            việc trực tiếp tại sân.
          </Text>
        </View>
      </View>

      <View style={rStyles.actionsGroup}>
        <Action
          label="Xem chi tiết trong Lịch của tôi"
          onPress={() =>
            router.push({
              pathname: '/history/[bookingId]',
              params: { bookingId: String(detail.booking_id) },
            })
          }
        />

        <OutlineButton
          label={
            receiptState.loading ? 'Đang làm mới trạng thái...' : 'Cập nhật trạng thái đơn'
          }
          disabled={receiptState.loading}
          onPress={() => setReloadTick((v) => v + 1)}
        />

        <OutlineButton
          label="Về danh sách Lịch của tôi"
          tone="neutral"
          onPress={() => router.replace('/history')}
        />

        <OutlineButton
          label="Tiếp tục tìm sân khác"
          tone="neutral"
          onPress={() => router.replace('/home')}
        />
      </View>
    </Screen>
  );
}

const rStyles = StyleSheet.create({
  bannerCard: {
    borderRadius: 18,
    padding: 18,
    gap: 8,
    borderWidth: 1.5,
  },
  bannerHeadline: {
    fontSize: 22,
    fontWeight: '800',
  },
  bannerDesc: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '500',
  },
  holdBox: {
    marginTop: 4,
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderRadius: 10,
    padding: 10,
    gap: 2,
  },
  holdLabel: {
    fontSize: 12,
    color: bookingPalette.warningAlertBody,
    fontWeight: '600',
  },
  holdValue: {
    fontSize: 15,
    color: bookingPalette.warningAlertTitle,
    fontWeight: '800',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  noteBox: {
    marginTop: 4,
    backgroundColor: bookingPalette.infoBg,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: bookingPalette.infoBorder,
  },
  noteText: {
    fontSize: 12,
    lineHeight: 18,
    color: bookingPalette.primary,
    fontWeight: '600',
  },
  actionsGroup: {
    gap: 10,
  },
});
