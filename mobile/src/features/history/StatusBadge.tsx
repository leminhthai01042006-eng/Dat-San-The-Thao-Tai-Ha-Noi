import { StyleSheet, Text, View } from 'react-native';
import { getBookingStatusPresentation } from './format';
import type { ApprovalStatus, BookingStatus } from './types';

type Props = {
  status: BookingStatus;
  approvalStatus: ApprovalStatus;
  holdExpiresAt?: string | null;
};

export function StatusBadge({ status, approvalStatus, holdExpiresAt }: Props) {
  const presentation = getBookingStatusPresentation(status, approvalStatus, holdExpiresAt);

  return (
    <View
      style={[
        badgeStyles.pill,
        {
          backgroundColor: presentation.backgroundColor,
          borderColor: presentation.borderColor,
        },
      ]}
    >
      <Text style={[badgeStyles.text, { color: presentation.textColor }]}>{presentation.label}</Text>
    </View>
  );
}

const badgeStyles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});
