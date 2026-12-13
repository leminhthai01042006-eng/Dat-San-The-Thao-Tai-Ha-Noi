import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  addVnDays,
  formatDateVi,
  type ParsedOccupiedRange,
  type QuickDurationOption,
  type TimeSlotItem,
} from './time';
import {
  bookingPalette,
  ErrorBanner,
  OutlineButton,
  uiStyles,
  type ClassifiedError,
} from './ui';

type Props = {
  selectedDate: string;
  loading: boolean;
  error: ClassifiedError | null;
  slots: TimeSlotItem[];
  parsedOccupied: ParsedOccupiedRange[];
  selectedStartMs: number | null;
  selectedEndMs: number | null;
  startTime: string;
  endTime: string;
  activeStartSlotIndex: number | null;
  quickDurations: QuickDurationOption[];
  slotHint: string | null;
  staleNotice: string | null;
  isCourtBookable: boolean;
  submitting: boolean;
  onRefresh: () => void;
  onTapSlot: (slot: TimeSlotItem) => void;
  onSelectQuickDuration: (endDateTime: string | null) => void;
  onClearSelection: () => void;
  onApplyManualRange: (start: string, end: string) => void;
  onJumpToDate: (date: string) => void;
};

export function SlotGridCard({
  selectedDate,
  loading,
  error,
  slots,
  parsedOccupied,
  selectedStartMs,
  selectedEndMs,
  startTime,
  endTime,
  activeStartSlotIndex,
  quickDurations,
  slotHint,
  staleNotice,
  isCourtBookable,
  submitting,
  onRefresh,
  onTapSlot,
  onSelectQuickDuration,
  onClearSelection,
  onApplyManualRange,
  onJumpToDate,
}: Props) {
  const [showManualTime, setShowManualTime] = useState(false);
  const [manualStart, setManualStart] = useState('');
  const [manualEnd, setManualEnd] = useState('');

  useEffect(() => {
    setManualStart(startTime || `${selectedDate} 18:00`);
    setManualEnd(endTime || `${selectedDate} 19:00`);
  }, [startTime, endTime, selectedDate]);

  const availableCount = slots.filter((s) => s.state === 'available').length;
  const hasSelection = Boolean(startTime && endTime);

  return (
    <View style={uiStyles.card}>
      <View style={sStyles.headerBetween}>
        <Text style={uiStyles.sectionTitle}>2. Chọn khung giờ trống</Text>
        <View style={sStyles.headerActions}>
          {hasSelection ? (
            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              onPress={onClearSelection}
            >
              <Text style={sStyles.clearLink}>Xóa chọn</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={loading || submitting}
            onPress={onRefresh}
          >
            <Text style={sStyles.linkText}>{loading ? 'Đang tải...' : 'Làm mới'}</Text>
          </Pressable>
        </View>
      </View>

      <Text style={uiStyles.mutedText}>
        Lưới 30 phút hiển thị theo giờ mở cửa và các đơn đang giữ chỗ. Khung giờ nhận đặt và giá
        thuê chính thức được máy chủ xác nhận ở Bước 3.
      </Text>

      {staleNotice ? (
        <View style={sStyles.staleNoticeBox}>
          <Text style={sStyles.staleNoticeText}>{staleNotice}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={uiStyles.loadingRow}>
          <ActivityIndicator color={bookingPalette.primary} size="small" />
          <Text style={uiStyles.bodyText}>Đang kiểm tra lịch trống trên máy chủ...</Text>
        </View>
      ) : error ? (
        <ErrorBanner
          info={error}
          onRetry={onRefresh}
          retryLabel="Tải lại lịch trống"
        />
      ) : (
        <>
          <View style={sStyles.legendRow}>
            <View style={sStyles.legendItem}>
              <View
                style={[
                  sStyles.legendDot,
                  {
                    backgroundColor: bookingPalette.surface,
                    borderColor: bookingPalette.disabledText,
                  },
                ]}
              />
              <Text style={sStyles.legendLabel}>Trống ({availableCount})</Text>
            </View>
            <View style={sStyles.legendItem}>
              <View
                style={[
                  sStyles.legendDot,
                  {
                    backgroundColor: bookingPalette.primary,
                    borderColor: bookingPalette.primary,
                  },
                ]}
              />
              <Text style={sStyles.legendLabel}>Đang chọn</Text>
            </View>
            <View style={sStyles.legendItem}>
              <View
                style={[
                  sStyles.legendDot,
                  {
                    backgroundColor: bookingPalette.occupiedBg,
                    borderColor: bookingPalette.occupiedBorder,
                  },
                ]}
              />
              <Text style={sStyles.legendLabel}>Đã đặt</Text>
            </View>
            <View style={sStyles.legendItem}>
              <View
                style={[
                  sStyles.legendDot,
                  {
                    backgroundColor: bookingPalette.disabledBorder,
                    borderColor: bookingPalette.inputBorder,
                  },
                ]}
              />
              <Text style={sStyles.legendLabel}>Đã qua</Text>
            </View>
          </View>

          {parsedOccupied.length > 0 ? (
            <View style={sStyles.occupiedBox}>
              <Text style={sStyles.occupiedTitle}>
                Khung giờ đã có lịch đặt ({parsedOccupied.length}):
              </Text>
              <View style={sStyles.occupiedPills}>
                {parsedOccupied.map((occ, idx) => (
                  <View key={`${occ.startMs}-${idx}`} style={sStyles.occupiedTag}>
                    <Text style={sStyles.occupiedTagText}>{occ.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <Text style={uiStyles.mutedText}>
              Chưa có đơn đặt nào chiếm chỗ trong ngày vận hành này.
            </Text>
          )}

          {slots.length === 0 ? (
            <Text style={uiStyles.bodyText}>
              Không có khung giờ hoạt động khả dụng trong ngày đã chọn.
            </Text>
          ) : availableCount === 0 ? (
            <View style={sStyles.emptySlotBox}>
              <Text style={uiStyles.bodyText}>
                Tất cả khung giờ của ngày {formatDateVi(selectedDate)} đã qua hoặc đã kín lịch.
              </Text>
              <OutlineButton
                label="Xem lịch ngày kế tiếp"
                disabled={submitting}
                onPress={() => onJumpToDate(addVnDays(selectedDate, 1))}
              />
            </View>
          ) : (
            <View style={sStyles.slotGrid}>
              {slots.map((slot) => {
                const isInSelectedRange =
                  selectedStartMs !== null &&
                  selectedEndMs !== null &&
                  slot.startMs >= selectedStartMs &&
                  slot.endMs <= selectedEndMs;

                const isOccupied = slot.state === 'occupied';
                const isPast = slot.state === 'past';
                const disabled = slot.state !== 'available' || !isCourtBookable || submitting;

                return (
                  <Pressable
                    key={slot.startDateTime}
                    accessibilityRole="button"
                    accessibilityLabel={`Khung giờ ${slot.startClock} đến ${slot.endClock}`}
                    accessibilityState={{ selected: isInSelectedRange, disabled }}
                    disabled={disabled}
                    onPress={() => onTapSlot(slot)}
                    style={[
                      sStyles.slotCell,
                      isOccupied && sStyles.slotCellOccupied,
                      isPast && sStyles.slotCellPast,
                      isInSelectedRange && sStyles.slotCellSelected,
                    ]}
                  >
                    <Text
                      style={[
                        sStyles.slotClockText,
                        isOccupied && sStyles.slotTextOccupied,
                        isPast && sStyles.slotTextPast,
                        isInSelectedRange && sStyles.slotTextSelected,
                      ]}
                    >
                      {slot.startClock}
                      {slot.isNextDayStart ? ' (+1)' : ''}
                    </Text>
                    <Text
                      style={[
                        sStyles.slotSubText,
                        isOccupied && sStyles.slotTextOccupied,
                        isPast && sStyles.slotTextPast,
                        isInSelectedRange && sStyles.slotTextSelected,
                      ]}
                    >
                      {isOccupied
                        ? 'Đã đặt'
                        : isPast
                          ? 'Đã qua'
                          : `→ ${slot.endClock}${slot.isNextDayEnd ? ' (+1)' : ''}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {slotHint ? <Text style={sStyles.hintText}>{slotHint}</Text> : null}

          {activeStartSlotIndex !== null ? (
            <View style={sStyles.quickDurationBox}>
              <Text style={sStyles.quickDurationTitle}>
                Chọn nhanh thời lượng từ {startTime.slice(11, 16)}:
              </Text>
              <View style={sStyles.quickDurationRow}>
                {quickDurations.map((opt) => {
                  const active = opt.available && opt.endDateTime === endTime;
                  return (
                    <Pressable
                      key={opt.minutes}
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: active,
                        disabled: !opt.available || submitting,
                      }}
                      disabled={!opt.available || submitting}
                      onPress={() => onSelectQuickDuration(opt.endDateTime)}
                      style={[
                        sStyles.durationPill,
                        active && sStyles.durationPillActive,
                        !opt.available && sStyles.durationPillDisabled,
                      ]}
                    >
                      <Text
                        style={[
                          sStyles.durationPillText,
                          active && sStyles.durationPillTextActive,
                          !opt.available && sStyles.durationPillTextDisabled,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </>
      )}

      <View style={uiStyles.divider} />
      <Pressable
        accessibilityRole="button"
        disabled={submitting}
        onPress={() => setShowManualTime((prev) => !prev)}
      >
        <Text style={sStyles.linkText}>
          {showManualTime
            ? 'Ẩn nhập giờ thủ công'
            : 'Nhập khung giờ tùy chọn (YYYY-MM-DD HH:mm)'}
        </Text>
      </Pressable>

      {showManualTime ? (
        <View style={sStyles.customInputBox}>
          <Text style={uiStyles.mutedText}>
            Giờ địa phương Việt Nam (UTC+7), thời lượng từ 30 đến 720 phút:
          </Text>
          <Text style={sStyles.inputLabel}>Giờ bắt đầu</Text>
          <TextInput
            accessibilityLabel="Giờ bắt đầu YYYY-MM-DD HH:mm"
            value={manualStart}
            onChangeText={setManualStart}
            placeholder="YYYY-MM-DD HH:mm"
            placeholderTextColor={bookingPalette.disabledText}
            maxLength={16}
            autoCapitalize="none"
            editable={!submitting}
            style={sStyles.textInput}
          />
          <Text style={sStyles.inputLabel}>Giờ kết thúc</Text>
          <TextInput
            accessibilityLabel="Giờ kết thúc YYYY-MM-DD HH:mm"
            value={manualEnd}
            onChangeText={setManualEnd}
            placeholder="YYYY-MM-DD HH:mm"
            placeholderTextColor={bookingPalette.disabledText}
            maxLength={16}
            autoCapitalize="none"
            editable={!submitting}
            style={sStyles.textInput}
          />
          <OutlineButton
            label="Áp dụng khung giờ & lấy báo giá"
            onPress={() => onApplyManualRange(manualStart, manualEnd)}
            disabled={submitting}
          />
        </View>
      ) : null}
    </View>
  );
}

const sStyles = StyleSheet.create({
  headerBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  linkText: {
    color: bookingPalette.accent,
    fontSize: 14,
    fontWeight: '700',
  },
  clearLink: {
    color: bookingPalette.dangerText,
    fontSize: 14,
    fontWeight: '700',
  },
  staleNoticeBox: {
    backgroundColor: bookingPalette.warningAlertBg,
    borderColor: bookingPalette.warningAlertBorder,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  staleNoticeText: {
    fontSize: 13,
    color: bookingPalette.warningAlertTitle,
    fontWeight: '600',
    lineHeight: 19,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 14,
    height: 14,
    borderRadius: 4,
    borderWidth: 1,
  },
  legendLabel: {
    fontSize: 12,
    color: bookingPalette.subtleText,
    fontWeight: '600',
  },
  occupiedBox: {
    backgroundColor: bookingPalette.occupiedBoxBg,
    borderRadius: 12,
    padding: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: bookingPalette.occupiedBoxBorder,
  },
  occupiedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: bookingPalette.dangerAlertTitle,
  },
  occupiedPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  occupiedTag: {
    backgroundColor: bookingPalette.occupiedBg,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  occupiedTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: bookingPalette.dangerAlertTitle,
  },
  emptySlotBox: {
    backgroundColor: bookingPalette.neutralSurface,
    borderRadius: 12,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: bookingPalette.disabledBorder,
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotCell: {
    width: '30%',
    minWidth: 82,
    flexGrow: 1,
    backgroundColor: bookingPalette.surface,
    borderWidth: 1.2,
    borderColor: bookingPalette.inputBorder,
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },
  slotCellSelected: {
    backgroundColor: bookingPalette.primary,
    borderColor: bookingPalette.primary,
  },
  slotCellOccupied: {
    backgroundColor: bookingPalette.occupiedBg,
    borderColor: bookingPalette.occupiedBorder,
  },
  slotCellPast: {
    backgroundColor: bookingPalette.disabledSurface,
    borderColor: bookingPalette.disabledBorder,
  },
  slotClockText: {
    fontSize: 14,
    fontWeight: '800',
    color: bookingPalette.text,
  },
  slotSubText: {
    fontSize: 11,
    fontWeight: '600',
    color: bookingPalette.muted,
  },
  slotTextSelected: {
    color: bookingPalette.surface,
  },
  slotTextOccupied: {
    color: bookingPalette.dangerAlertTitle,
  },
  slotTextPast: {
    color: bookingPalette.disabledText,
  },
  hintText: {
    fontSize: 12,
    color: bookingPalette.primary,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  quickDurationBox: {
    backgroundColor: bookingPalette.infoBg,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: bookingPalette.infoBorder,
  },
  quickDurationTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: bookingPalette.primary,
  },
  quickDurationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  durationPill: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: bookingPalette.surface,
    borderWidth: 1,
    borderColor: '#93C5FD',
  },
  durationPillActive: {
    backgroundColor: bookingPalette.accent,
    borderColor: bookingPalette.accent,
  },
  durationPillDisabled: {
    backgroundColor: bookingPalette.disabledSurface,
    borderColor: bookingPalette.disabledBorder,
  },
  durationPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: bookingPalette.primary,
  },
  durationPillTextActive: {
    color: bookingPalette.surface,
  },
  durationPillTextDisabled: {
    color: bookingPalette.disabledText,
  },
  customInputBox: {
    backgroundColor: bookingPalette.softCream,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: bookingPalette.cardBorder,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: bookingPalette.text,
  },
  textInput: {
    backgroundColor: bookingPalette.surface,
    borderWidth: 1,
    borderColor: bookingPalette.inputBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: bookingPalette.text,
  },
});
