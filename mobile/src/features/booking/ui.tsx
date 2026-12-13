import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { theme } from '@/core/theme';
import { classifyBookingError, type ClassifiedError } from './errors';
import { isHoldExpiredNow } from './time';
import type { ApprovalStatus, BookingStatus } from './types';

export { classifyBookingError, type ClassifiedError };

export const bookingPalette = {
  primary: theme.primary,
  accent: theme.accent,
  background: theme.background,
  surface: theme.surface,
  text: theme.text,
  muted: '#52677B',
  subtleText: '#475569',
  disabledText: '#94A3B8',
  cardBorder: '#E5DEC9',
  divider: '#ECE6D8',
  softCream: '#FAF7F0',
  inputBorder: '#CBD5E1',
  neutralSurface: '#F8FAFC',
  disabledSurface: '#F1F5F9',
  disabledBorder: '#E2E8F0',
  infoBg: '#F4F8FD',
  infoBorder: '#D0E2F8',
  chipBlueBg: '#E8F0FA',
  chipBlueBorder: '#C5DAF2',
  successBg: '#E6F4EC',
  successBorder: '#A7DCC0',
  successText: '#156534',
  warningBg: '#FEF3DC',
  warningBorder: '#F3CF82',
  warningText: '#9A5B00',
  warningAlertBg: '#FFFBEB',
  warningAlertBorder: '#F59E0B',
  warningAlertTitle: '#92400E',
  warningAlertBody: '#78350F',
  dangerBg: '#FDECEC',
  dangerBorder: '#F6BDBD',
  dangerText: '#B42318',
  dangerAlertBg: '#FEF2F2',
  dangerAlertBorder: '#EF4444',
  dangerAlertTitle: '#991B1B',
  dangerAlertBody: '#7F1D1D',
  occupiedBg: '#FEE2E2',
  occupiedBorder: '#FCA5A5',
  occupiedBoxBg: '#FFF5F5',
  occupiedBoxBorder: '#FECACA',
} as const;

export type StatusVisual = {
  label: string;
  headline: string;
  description: string;
  bg: string;
  border: string;
  text: string;
};

const SPORT_ILLUSTRATION: Record<string, string> = {
  BADMINTON: 'booking-badminton.webp',
  PICKLEBALL: 'booking-pickleball.png',
  TABLE_TENNIS: 'table-tennis.jpg',
  VOLLEYBALL: 'volleyball.jpg',
  TENNIS: 'booking-tennis.webp',
};

export function getBookingStatusVisual(
  status: BookingStatus,
  approvalStatus: ApprovalStatus,
  holdExpiresAt?: string | null,
): StatusVisual {
  if (status === 'Confirmed') {
    return {
      label: 'Đã xác nhận',
      headline: 'Đặt sân thành công',
      description:
        'Đơn đặt sân đã được xác nhận ngay trên hệ thống. Khung giờ đã được giữ cho bạn, không cần thanh toán trực tuyến.',
      bg: bookingPalette.successBg,
      border: bookingPalette.successBorder,
      text: bookingPalette.successText,
    };
  }

  if (status === 'Pending') {
    if (isHoldExpiredNow(holdExpiresAt)) {
      return {
        label: 'Hết hạn giữ chỗ',
        headline: 'Đơn đã hết thời gian giữ chỗ',
        description:
          'Yêu cầu đặt sân này đã quá thời hạn giữ chỗ chờ chủ sân duyệt nên khung giờ đã được giải phóng.',
        bg: bookingPalette.disabledSurface,
        border: bookingPalette.inputBorder,
        text: bookingPalette.subtleText,
      };
    }

    if (approvalStatus === 'Pending') {
      return {
        label: 'Chờ chủ sân duyệt',
        headline: 'Đã gửi yêu cầu đặt sân',
        description:
          'Sân này yêu cầu chủ sân xét duyệt. Khung giờ đang được tạm giữ chờ chủ sân xác nhận trên hệ thống Web.',
        bg: bookingPalette.warningBg,
        border: bookingPalette.warningBorder,
        text: bookingPalette.warningText,
      };
    }

    if (approvalStatus === 'Confirmed') {
      return {
        label: 'Đã duyệt',
        headline: 'Chủ sân đã xác nhận yêu cầu',
        description: 'Yêu cầu đặt sân của bạn đã được ghi nhận trên hệ thống.',
        bg: bookingPalette.chipBlueBg,
        border: bookingPalette.chipBlueBorder,
        text: bookingPalette.primary,
      };
    }
  }

  if (status === 'Cancelled') {
    if (approvalStatus === 'Rejected') {
      return {
        label: 'Chủ sân từ chối',
        headline: 'Yêu cầu đặt sân bị từ chối',
        description:
          'Chủ sân đã từ chối yêu cầu đặt sân này và khung giờ đã được giải phóng.',
        bg: bookingPalette.dangerBg,
        border: bookingPalette.dangerBorder,
        text: bookingPalette.dangerText,
      };
    }

    return {
      label: 'Đã hủy',
      headline: 'Đơn đặt sân đã hủy',
      description: 'Đơn đặt sân này đã được hủy và khung giờ đã được mở lại.',
      bg: bookingPalette.dangerBg,
      border: bookingPalette.dangerBorder,
      text: bookingPalette.dangerText,
    };
  }

  if (status === 'Expired') {
    return {
      label: 'Hết hạn giữ chỗ',
      headline: 'Đơn đã hết hạn chờ duyệt',
      description:
        'Đơn tự động hết hạn do quá thời gian giữ chỗ chờ chủ sân duyệt.',
      bg: bookingPalette.disabledSurface,
      border: bookingPalette.inputBorder,
      text: bookingPalette.subtleText,
    };
  }

  if (status === 'Completed') {
    return {
      label: 'Hoàn thành',
      headline: 'Lượt chơi đã hoàn thành',
      description: 'Đơn đặt sân đã hoàn tất.',
      bg: bookingPalette.chipBlueBg,
      border: bookingPalette.chipBlueBorder,
      text: bookingPalette.primary,
    };
  }

  return {
    label: String(status),
    headline: 'Thông tin đơn đặt sân',
    description: 'Trạng thái đơn được đồng bộ trực tiếp từ hệ thống Sportdi.',
    bg: bookingPalette.disabledSurface,
    border: bookingPalette.inputBorder,
    text: bookingPalette.text,
  };
}

export function StatusPill({
  status,
  approvalStatus,
  holdExpiresAt,
}: {
  status: BookingStatus;
  approvalStatus: ApprovalStatus;
  holdExpiresAt?: string | null;
}) {
  const visual = getBookingStatusVisual(status, approvalStatus, holdExpiresAt);
  return (
    <View
      style={[
        uiStyles.pill,
        { backgroundColor: visual.bg, borderColor: visual.border },
      ]}
    >
      <Text style={[uiStyles.pillText, { color: visual.text }]}>{visual.label}</Text>
    </View>
  );
}

export function ApprovalPolicyBadge({ requiresApproval }: { requiresApproval: boolean }) {
  return (
    <View
      style={[
        uiStyles.pill,
        requiresApproval
          ? {
              backgroundColor: bookingPalette.warningBg,
              borderColor: bookingPalette.warningBorder,
            }
          : {
              backgroundColor: bookingPalette.successBg,
              borderColor: bookingPalette.successBorder,
            },
      ]}
    >
      <Text
        style={[
          uiStyles.pillText,
          {
            color: requiresApproval
              ? bookingPalette.warningText
              : bookingPalette.successText,
          },
        ]}
      >
        {requiresApproval ? 'Sân đặc biệt · Cần chủ sân duyệt' : 'Sân thường · Xác nhận ngay'}
      </Text>
    </View>
  );
}

export function CourtBannerPhoto({
  imageUrl,
  sportType,
}: {
  imageUrl?: string | null;
  sportType?: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const base = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/api\/?$/, '');
  const fallbackFile = sportType ? SPORT_ILLUSTRATION[sportType.toUpperCase()] : undefined;

  const resolvedUri =
    typeof imageUrl === 'string' && /^https?:\/\//i.test(imageUrl.trim())
      ? imageUrl.trim()
      : fallbackFile && base
        ? `${base}/assets/img/courtpulse/${fallbackFile}`
        : undefined;

  useEffect(() => {
    setFailed(false);
  }, [resolvedUri]);

  if (resolvedUri && !failed) {
    return (
      <Image
        source={{ uri: resolvedUri }}
        style={uiStyles.photo}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View style={uiStyles.photoFallback}>
      <Text style={uiStyles.photoBrand}>SPORTDI HÀ NỘI</Text>
      <Text style={uiStyles.photoSub}>Đặt sân thể thao trực tuyến</Text>
    </View>
  );
}

export function OutlineButton({
  label,
  onPress,
  disabled = false,
  tone = 'primary',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'primary' | 'danger' | 'neutral';
}) {
  const borderColor =
    tone === 'danger'
      ? '#DC2626'
      : tone === 'neutral'
        ? bookingPalette.disabledText
        : bookingPalette.primary;
  const textColor =
    tone === 'danger'
      ? '#B91C1C'
      : tone === 'neutral'
        ? '#334155'
        : bookingPalette.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        uiStyles.outlineBtn,
        {
          borderColor,
          opacity: pressed || disabled ? 0.6 : 1,
        },
      ]}
    >
      <Text style={[uiStyles.outlineBtnText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

export function InfoRow({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <View style={uiStyles.infoRow}>
      <Text style={uiStyles.infoLabel}>{label}</Text>
      <Text style={[uiStyles.infoValue, emphasize && uiStyles.infoValueEmphasis]}>{value}</Text>
    </View>
  );
}

export function LoadingCard({ message }: { message: string }) {
  return (
    <View style={uiStyles.card}>
      <View style={uiStyles.loadingRow}>
        <ActivityIndicator color={bookingPalette.primary} size="small" />
        <Text style={uiStyles.bodyText}>{message}</Text>
      </View>
    </View>
  );
}

export function ErrorBanner({
  info,
  onRetry,
  retryLabel = 'Thử lại',
  onRefreshSchedule,
  onOpenHistory,
}: {
  info: ClassifiedError;
  onRetry?: () => void;
  retryLabel?: string;
  onRefreshSchedule?: () => void;
  onOpenHistory?: () => void;
}) {
  const isWarning = info.tone === 'warning';
  return (
    <View
      accessibilityRole="alert"
      style={[
        uiStyles.alertBox,
        isWarning ? uiStyles.alertWarning : uiStyles.alertDanger,
      ]}
    >
      <Text
        style={[
          uiStyles.alertTitle,
          {
            color: isWarning
              ? bookingPalette.warningAlertTitle
              : bookingPalette.dangerAlertTitle,
          },
        ]}
      >
        {info.title}
      </Text>
      <Text
        style={[
          uiStyles.alertBody,
          {
            color: isWarning
              ? bookingPalette.warningAlertBody
              : bookingPalette.dangerAlertBody,
          },
        ]}
      >
        {info.message}
      </Text>
      {info.hint ? (
        <Text
          style={[
            uiStyles.alertHint,
            {
              color: isWarning
                ? bookingPalette.warningAlertTitle
                : bookingPalette.dangerAlertTitle,
            },
          ]}
        >
          {info.hint}
        </Text>
      ) : null}

      <View style={uiStyles.alertActions}>
        {info.uncertainSubmitOutcome && onOpenHistory ? (
          <OutlineButton label="Mở Lịch của tôi để kiểm tra" onPress={onOpenHistory} />
        ) : null}
        {(info.status === 409 || info.status === 404 || info.uncertainSubmitOutcome) &&
        onRefreshSchedule ? (
          <OutlineButton label="Làm mới lịch trống" onPress={onRefreshSchedule} />
        ) : null}
        {info.canRetry && onRetry ? (
          <OutlineButton
            label={retryLabel}
            onPress={onRetry}
            tone={isWarning ? 'primary' : 'danger'}
          />
        ) : null}
      </View>
    </View>
  );
}

export const uiStyles = StyleSheet.create({
  card: {
    backgroundColor: bookingPalette.surface,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: bookingPalette.cardBorder,
  },
  heroCard: {
    backgroundColor: bookingPalette.surface,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: bookingPalette.cardBorder,
  },
  heroBody: {
    padding: 16,
    gap: 8,
  },
  photo: {
    width: '100%',
    height: 156,
    backgroundColor: '#D9E4F0',
  },
  photoFallback: {
    width: '100%',
    height: 132,
    backgroundColor: bookingPalette.primary,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    gap: 4,
  },
  photoBrand: {
    color: bookingPalette.surface,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  photoSub: {
    color: '#D5E6FA',
    fontSize: 13,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: bookingPalette.text,
  },
  courtTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: bookingPalette.text,
  },
  facilitySubtitle: {
    fontSize: 15,
    fontWeight: '600',
    color: bookingPalette.primary,
  },
  bodyText: {
    fontSize: 15,
    color: bookingPalette.text,
    lineHeight: 22,
  },
  mutedText: {
    fontSize: 13,
    color: bookingPalette.muted,
    lineHeight: 19,
  },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  outlineBtn: {
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    backgroundColor: bookingPalette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 4,
  },
  infoLabel: {
    fontSize: 14,
    color: bookingPalette.muted,
    flexShrink: 0,
  },
  infoValue: {
    fontSize: 14,
    color: bookingPalette.text,
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  infoValueEmphasis: {
    fontSize: 18,
    fontWeight: '800',
    color: bookingPalette.primary,
  },
  divider: {
    height: 1,
    backgroundColor: bookingPalette.divider,
    marginVertical: 2,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  alertBox: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 6,
  },
  alertWarning: {
    backgroundColor: bookingPalette.warningAlertBg,
    borderColor: bookingPalette.warningAlertBorder,
  },
  alertDanger: {
    backgroundColor: bookingPalette.dangerAlertBg,
    borderColor: bookingPalette.dangerAlertBorder,
  },
  alertTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  alertBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  alertHint: {
    fontSize: 13,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  alertActions: {
    marginTop: 6,
    gap: 8,
  },
});
