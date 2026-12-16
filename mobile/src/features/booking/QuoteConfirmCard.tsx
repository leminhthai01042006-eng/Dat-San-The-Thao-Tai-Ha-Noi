import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Action } from '@/components/Screen';
import {
  formatDateVi,
  formatDurationVi,
  formatMoneyVnd,
  formatTimeRangeVi,
} from './time';
import {
  bookingPalette,
  ErrorBanner,
  InfoRow,
  OutlineButton,
  uiStyles,
  type ClassifiedError,
} from './ui';

export type QuoteState =
  | { status: 'idle' }
  | { status: 'invalid'; message: string }
  | { status: 'loading'; key: string }
  | {
      status: 'ready';
      key: string;
      amountNumber: number;
      amountRaw: number | string;
      durationMinutes: number;
    }
  | { status: 'error'; key: string; error: ClassifiedError };

type Props = {
  startTime: string;
  endTime: string;
  currentSelectionKey: string;
  quoteState: QuoteState;
  requiresApproval: boolean;
  canConfirmBooking: boolean;
  submitting: boolean;
  submitError: ClassifiedError | null;
  onRetryQuote: () => void;
  onConfirmBooking: () => void;
  onRefreshScheduleAndQuote: () => void;
  onOpenHistory: () => void;
  onBackToFacility: () => void;
};

export function QuoteConfirmCard({
  startTime,
  endTime,
  currentSelectionKey,
  quoteState,
  requiresApproval,
  canConfirmBooking,
  submitting,
  submitError,
  onRetryQuote,
  onConfirmBooking,
  onRefreshScheduleAndQuote,
  onOpenHistory,
  onBackToFacility,
}: Props) {
  const quoteReady =
    quoteState.status === 'ready' && quoteState.key === currentSelectionKey
      ? quoteState
      : null;

  return (
    <View style={uiStyles.card}>
      <Text style={uiStyles.sectionTitle}>3. Báo giá & xác nhận đặt sân</Text>

      {!startTime || !endTime ? (
        <Text style={uiStyles.mutedText}>
          Hãy chạm chọn một hoặc nhiều ô giờ trống liên tiếp ở Bước 2 để hệ thống tính giá thuê dự
          kiến từ máy chủ.
        </Text>
      ) : quoteState.status === 'invalid' ? (
        <View style={[uiStyles.alertBox, uiStyles.alertWarning]}>
          <Text style={[uiStyles.alertTitle, { color: bookingPalette.warningAlertTitle }]}>
            Khung giờ chưa hợp lệ
          </Text>
          <Text style={[uiStyles.alertBody, { color: bookingPalette.warningAlertBody }]}>
            {quoteState.message}
          </Text>
        </View>
      ) : quoteState.status === 'loading' ? (
        <View style={uiStyles.loadingRow}>
          <ActivityIndicator color={bookingPalette.primary} size="small" />
          <Text style={uiStyles.bodyText}>Đang lấy báo giá chính xác từ máy chủ...</Text>
        </View>
      ) : quoteState.status === 'error' ? (
        <ErrorBanner
          info={quoteState.error}
          onRetry={quoteState.error.canRetry ? onRetryQuote : undefined}
          retryLabel="Thử báo giá lại"
        />
      ) : quoteReady ? (
        <View style={qStyles.quoteSummaryBox}>
          <InfoRow label="Ngày chơi" value={formatDateVi(startTime.slice(0, 10))} />
          <InfoRow label="Khung giờ" value={formatTimeRangeVi(startTime, endTime)} />
          <InfoRow label="Thời lượng" value={formatDurationVi(quoteReady.durationMinutes)} />
          <InfoRow
            label="Hình thức xử lý"
            value={
              requiresApproval
                ? 'Chờ chủ sân duyệt (giữ chỗ tối đa 10 phút)'
                : 'Tự động xác nhận ngay'
            }
          />
          <View style={uiStyles.divider} />
          <InfoRow
            label="Giá thuê dự kiến"
            value={formatMoneyVnd(quoteReady.amountRaw)}
            emphasize
          />
          <View style={qStyles.noPaymentBox}>
            <Text style={qStyles.noPaymentText}>
              Giá thuê dự kiến được tính trực tiếp từ máy chủ Sportdi. Không yêu cầu thanh toán
              online hay chuyển khoản đặt cọc trên ứng dụng.
            </Text>
          </View>
        </View>
      ) : null}

      {submitError ? (
        <ErrorBanner
          info={submitError}
          onRetry={submitError.canRetry ? onConfirmBooking : undefined}
          retryLabel="Thử gửi đơn lại"
          onRefreshSchedule={onRefreshScheduleAndQuote}
          onOpenHistory={onOpenHistory}
        />
      ) : null}

      <Action
        label={
          submitting
            ? 'Đang gửi đơn đặt sân...'
            : requiresApproval
              ? 'Gửi yêu cầu đặt sân (Chờ chủ sân duyệt)'
              : 'Xác nhận đặt sân ngay'
        }
        disabled={!canConfirmBooking}
        onPress={onConfirmBooking}
      />

      <OutlineButton
        label="Quay lại chi tiết cụm sân"
        disabled={submitting}
        tone="neutral"
        onPress={onBackToFacility}
      />
    </View>
  );
}

const qStyles = StyleSheet.create({
  quoteSummaryBox: {
    backgroundColor: bookingPalette.softCream,
    borderRadius: 14,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: bookingPalette.cardBorder,
  },
  noPaymentBox: {
    marginTop: 6,
    backgroundColor: bookingPalette.chipBlueBg,
    borderRadius: 10,
    padding: 10,
  },
  noPaymentText: {
    fontSize: 12,
    lineHeight: 18,
    color: bookingPalette.primary,
    fontWeight: '600',
  },
});
