import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  formatDateVi,
  isValidDateString,
  type DateChipOption,
} from './time';
import { bookingPalette, OutlineButton, uiStyles } from './ui';

type Props = {
  selectedDate: string;
  dateChips: DateChipOption[];
  minAllowedDate: string;
  hasActiveOvernightShift: boolean;
  disabled: boolean;
  onSelectDate: (date: string) => void;
};

export function DateSelectorCard({
  selectedDate,
  dateChips,
  minAllowedDate,
  hasActiveOvernightShift,
  disabled,
  onSelectDate,
}: Props) {
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [draftDate, setDraftDate] = useState(selectedDate);
  const [dateError, setDateError] = useState<string | null>(null);

  function handleApplyCustom() {
    if (disabled) return;
    const trimmed = draftDate.trim();
    if (!isValidDateString(trimmed)) {
      setDateError('Nhập ngày hợp lệ theo định dạng YYYY-MM-DD (ví dụ 2026-12-20).');
      return;
    }
    if (trimmed < minAllowedDate) {
      setDateError(
        `Ngày vận hành không được nhỏ hơn ${minAllowedDate}.`,
      );
      return;
    }
    setDateError(null);
    setShowCustomInput(false);
    onSelectDate(trimmed);
  }

  return (
    <View style={uiStyles.card}>
      <View style={dStyles.headerBetween}>
        <Text style={uiStyles.sectionTitle}>1. Chọn ngày vận hành</Text>
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => {
            setDraftDate(selectedDate);
            setDateError(null);
            setShowCustomInput((prev) => !prev);
          }}
        >
          <Text style={dStyles.linkText}>
            {showCustomInput ? 'Ẩn nhập ngày' : 'Nhập ngày khác'}
          </Text>
        </Pressable>
      </View>

      <Text style={uiStyles.mutedText}>
        Đang xem lịch ngày: <Text style={dStyles.boldText}>{formatDateVi(selectedDate)}</Text>
      </Text>

      {hasActiveOvernightShift ? (
        <Text style={dStyles.overnightNotice}>
          Sân mở xuyên đêm: các khung giờ sau 00:00 đến giờ đóng cửa sáng nay thuộc ca vận hành
          &ldquo;Ca đêm qua&rdquo;.
        </Text>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={dStyles.dateScroll}
      >
        {dateChips.map((chip) => {
          const selected = chip.date === selectedDate;
          return (
            <Pressable
              key={chip.date}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => {
                setDateError(null);
                onSelectDate(chip.date);
              }}
              style={[dStyles.dateChip, selected && dStyles.dateChipSelected]}
            >
              <Text style={[dStyles.dateChipTop, selected && dStyles.dateChipTextSelected]}>
                {chip.badge ?? chip.weekdayShort}
              </Text>
              <Text style={[dStyles.dateChipDay, selected && dStyles.dateChipTextSelected]}>
                {chip.dayMonth}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {showCustomInput ? (
        <View style={dStyles.customBox}>
          <Text style={uiStyles.mutedText}>Nhập ngày vận hành (YYYY-MM-DD):</Text>
          <View style={dStyles.inlineRow}>
            <TextInput
              accessibilityLabel="Ngày đặt sân YYYY-MM-DD"
              value={draftDate}
              onChangeText={setDraftDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={bookingPalette.disabledText}
              maxLength={10}
              autoCapitalize="none"
              editable={!disabled}
              style={[dStyles.textInput, { flex: 1 }]}
            />
            <OutlineButton
              label="Xem lịch"
              onPress={handleApplyCustom}
              disabled={disabled}
            />
          </View>
          {dateError ? <Text style={dStyles.errorText}>{dateError}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const dStyles = StyleSheet.create({
  headerBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  linkText: {
    color: bookingPalette.accent,
    fontSize: 14,
    fontWeight: '700',
  },
  boldText: {
    fontWeight: '700',
    color: bookingPalette.text,
  },
  overnightNotice: {
    fontSize: 12,
    color: bookingPalette.primary,
    backgroundColor: bookingPalette.infoBg,
    borderColor: bookingPalette.infoBorder,
    borderWidth: 1,
    borderRadius: 10,
    padding: 8,
    lineHeight: 18,
  },
  dateScroll: {
    gap: 8,
    paddingVertical: 4,
  },
  dateChip: {
    minWidth: 76,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: bookingPalette.neutralSurface,
    borderWidth: 1,
    borderColor: bookingPalette.inputBorder,
    alignItems: 'center',
    gap: 2,
  },
  dateChipSelected: {
    backgroundColor: bookingPalette.primary,
    borderColor: bookingPalette.primary,
  },
  dateChipTop: {
    fontSize: 12,
    fontWeight: '600',
    color: bookingPalette.muted,
  },
  dateChipDay: {
    fontSize: 15,
    fontWeight: '800',
    color: bookingPalette.text,
  },
  dateChipTextSelected: {
    color: bookingPalette.surface,
  },
  customBox: {
    backgroundColor: bookingPalette.softCream,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: bookingPalette.cardBorder,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  errorText: {
    fontSize: 13,
    color: bookingPalette.dangerText,
    fontWeight: '600',
  },
});
