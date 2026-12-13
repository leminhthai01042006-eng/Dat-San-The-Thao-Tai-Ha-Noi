import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Action, Screen } from '@/components/Screen';
import { ApiError } from '@/core/api';
import {
  fetchCourtAvailability,
  fetchCourtBookingContext,
  requestBookingQuote,
  submitCreateBooking,
  type CourtBookingContext,
} from './api';
import { DateSelectorCard } from './DateSelectorCard';
import { QuoteConfirmCard, type QuoteState } from './QuoteConfirmCard';
import { SlotGridCard } from './SlotGridCard';
import {
  buildQuickDurations,
  buildUpcomingDates,
  computeTimeSlots,
  deriveOperatingDateFromStart,
  doesRangeOverlapOccupied,
  formatCancelPolicyVi,
  formatMoneyVnd,
  getMinAllowedOperatingDate,
  getOvernightYesterdayState,
  getSportLabelVi,
  getVnDateString,
  isValidDateString,
  MAX_BOOKING_MINUTES,
  parseVnDateTime,
  validateBookingSlotInput,
  type TimeSlotItem,
} from './time';
import {
  parsePositiveId,
  toBooleanFlag,
  type CourtAvailabilityResponse,
} from './types';
import {
  ApprovalPolicyBadge,
  bookingPalette,
  classifyBookingError,
  CourtBannerPhoto,
  ErrorBanner,
  InfoRow,
  LoadingCard,
  OutlineButton,
  uiStyles,
  type ClassifiedError,
} from './ui';

const QUOTE_DEBOUNCE_MS = 280;
const CLOCK_TICK_MS = 30_000;

function resolveInitialDate(paramDate?: string, paramStart?: string): string {
  if (typeof paramStart === 'string') {
    const derived = deriveOperatingDateFromStart(paramStart.trim());
    if (derived) return derived;
  }
  if (typeof paramDate === 'string' && isValidDateString(paramDate.trim())) {
    return paramDate.trim();
  }
  return getVnDateString();
}

type WorkspaceProps = {
  facilityIdNum: number;
  courtIdNum: number;
  initialDate: string;
  hasExplicitInitialDateOrTime: boolean;
  initialStartParam?: string;
  initialEndParam?: string;
};

function BookingWorkspace({
  facilityIdNum,
  courtIdNum,
  initialDate,
  hasExplicitInitialDateOrTime,
  initialStartParam,
  initialEndParam,
}: WorkspaceProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const userPickedDateRef = useRef<boolean>(hasExplicitInitialDateOrTime);
  const adjustedInitialOvernightRef = useRef<boolean>(false);

  const [contextState, setContextState] = useState<{
    loading: boolean;
    data: CourtBookingContext | null;
    error: ClassifiedError | null;
  }>({ loading: true, data: null, error: null });
  const [contextReloadTick, setContextReloadTick] = useState(0);

  const [selectedDate, setSelectedDate] = useState<string>(initialDate);

  const [availabilityState, setAvailabilityState] = useState<{
    loading: boolean;
    data: CourtAvailabilityResponse | null;
    error: ClassifiedError | null;
  }>({ loading: true, data: null, error: null });
  const [availabilityTick, setAvailabilityTick] = useState(0);

  const [startTime, setStartTime] = useState<string>(
    typeof initialStartParam === 'string' ? initialStartParam.trim() : '',
  );
  const [endTime, setEndTime] = useState<string>(
    typeof initialEndParam === 'string' ? initialEndParam.trim() : '',
  );
  const [rangeAnchorIdx, setRangeAnchorIdx] = useState<number | null>(null);
  const [slotHint, setSlotHint] = useState<string | null>(null);
  const [staleNotice, setStaleNotice] = useState<string | null>(null);

  const [quoteState, setQuoteState] = useState<QuoteState>({ status: 'idle' });
  const [quoteRetryTick, setQuoteRetryTick] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [submitError, setSubmitError] = useState<ClassifiedError | null>(null);

  // Cập nhật đồng hồ thực mỗi 30 giây và mỗi khi màn hình được focus lại
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setNowMs(Date.now());
    }, []),
  );

  // 1. Tải thông tin cụm sân + sân con + môn thể thao
  useEffect(() => {
    let active = true;
    setContextState((prev) => ({ ...prev, loading: true, error: null }));

    fetchCourtBookingContext(facilityIdNum, courtIdNum, {
      forceRefresh: contextReloadTick > 0,
    })
      .then((data) => {
        if (!active) return;
        setContextState({ loading: false, data, error: null });
      })
      .catch((err) => {
        if (!active) return;
        setContextState({
          loading: false,
          data: null,
          error: classifyBookingError(err, 'load'),
        });
      });

    return () => {
      active = false;
    };
  }, [facilityIdNum, courtIdNum, contextReloadTick]);

  // 2. Tải lịch trống theo ngày vận hành
  useEffect(() => {
    let active = true;
    setAvailabilityState((prev) => ({ ...prev, loading: true, error: null }));

    fetchCourtAvailability(facilityIdNum, courtIdNum, selectedDate)
      .then((data) => {
        if (!active) return;
        setAvailabilityState({ loading: false, data, error: null });
      })
      .catch((err) => {
        if (!active) return;
        setAvailabilityState({
          loading: false,
          data: null,
          error: classifyBookingError(err, 'load'),
        });
      });

    return () => {
      active = false;
    };
  }, [facilityIdNum, courtIdNum, selectedDate, availabilityTick]);

  // 3. Xử lý ngày vận hành sân qua đêm (ca sau 00:00 thuộc ngày vận hành hôm qua)
  const overnightState = useMemo(
    () =>
      getOvernightYesterdayState({
        nowMs,
        openTime: availabilityState.data?.open_time,
        closeTime: availabilityState.data?.close_time,
        isOvernight: availabilityState.data?.is_overnight,
      }),
    [
      nowMs,
      availabilityState.data?.open_time,
      availabilityState.data?.close_time,
      availabilityState.data?.is_overnight,
    ],
  );

  const minAllowedDate = useMemo(
    () =>
      getMinAllowedOperatingDate({
        nowMs,
        openTime: availabilityState.data?.open_time,
        closeTime: availabilityState.data?.close_time,
        isOvernight: availabilityState.data?.is_overnight,
      }),
    [
      nowMs,
      availabilityState.data?.open_time,
      availabilityState.data?.close_time,
      availabilityState.data?.is_overnight,
    ],
  );

  useEffect(() => {
    if (!availabilityState.data || adjustedInitialOvernightRef.current) return;
    adjustedInitialOvernightRef.current = true;

    if (typeof initialStartParam === 'string' && initialStartParam.trim()) {
      const exactOpDate = deriveOperatingDateFromStart(initialStartParam.trim(), {
        openTime: availabilityState.data.open_time,
        isOvernight: availabilityState.data.is_overnight,
      });
      if (exactOpDate && exactOpDate !== selectedDate) {
        setSelectedDate(exactOpDate);
        return;
      }
    }

    if (!userPickedDateRef.current && overnightState.hasActiveOvernightShift) {
      setSelectedDate(overnightState.yesterdayDate);
    }
  }, [
    availabilityState.data,
    initialStartParam,
    overnightState.hasActiveOvernightShift,
    overnightState.yesterdayDate,
    selectedDate,
  ]);

  const dateChips = useMemo(
    () =>
      buildUpcomingDates(14, {
        nowMs,
        includeOvernightYesterday: overnightState.hasActiveOvernightShift,
      }),
    [nowMs, overnightState.hasActiveOvernightShift],
  );

  // 4. Tính lưới ô giờ 30 phút
  const schedule = useMemo(() => {
    if (!availabilityState.data) {
      return {
        slots: [] as TimeSlotItem[],
        operatingWindowLabel: '—',
        parsedOccupied: [],
      };
    }
    return computeTimeSlots({
      date: availabilityState.data.date,
      openTime: availabilityState.data.open_time,
      closeTime: availabilityState.data.close_time,
      isOvernight: availabilityState.data.is_overnight,
      occupied: availabilityState.data.occupied,
      nowMs,
    });
  }, [availabilityState.data, nowMs]);

  const selectedStartMs = useMemo(() => parseVnDateTime(startTime), [startTime]);
  const selectedEndMs = useMemo(() => parseVnDateTime(endTime), [endTime]);

  const clearSelection = useCallback((notice: string | null = null) => {
    setStartTime('');
    setEndTime('');
    setRangeAnchorIdx(null);
    setSlotHint(null);
    setQuoteState({ status: 'idle' });
    if (notice !== null) {
      setStaleNotice(notice);
    }
  }, []);

  // 5. Tự động hủy lựa chọn cũ nếu lịch vừa tải lại bị trùng hoặc giờ bắt đầu đã trôi qua
  useEffect(() => {
    if (selectedStartMs === null || selectedEndMs === null || submittingRef.current) return;

    if (selectedStartMs <= nowMs) {
      clearSelection('Giờ bắt đầu bạn chọn vừa trôi qua. Vui lòng chọn khung giờ mới ở tương lai.');
      return;
    }

    if (!availabilityState.data || availabilityState.loading) return;

    const selectionOpDate = deriveOperatingDateFromStart(startTime, {
      openTime: availabilityState.data.open_time,
      isOvernight: availabilityState.data.is_overnight,
    });

    if (
      selectionOpDate === availabilityState.data.date &&
      doesRangeOverlapOccupied(selectedStartMs, selectedEndMs, schedule.parsedOccupied)
    ) {
      clearSelection(
        'Khung giờ bạn đang chọn đã có người đặt trên hệ thống. Vui lòng chọn khung giờ trống khác.',
      );
    }
  }, [
    availabilityState.data,
    availabilityState.loading,
    clearSelection,
    nowMs,
    schedule.parsedOccupied,
    selectedEndMs,
    selectedStartMs,
    startTime,
  ]);

  const activeStartSlotIndex = useMemo(() => {
    if (selectedStartMs === null) return null;
    const found = schedule.slots.find((slot) => slot.startMs === selectedStartMs);
    return found ? found.index : null;
  }, [schedule.slots, selectedStartMs]);

  const quickDurations = useMemo(
    () => buildQuickDurations(schedule.slots, activeStartSlotIndex),
    [schedule.slots, activeStartSlotIndex],
  );

  // 6. Gọi POST /bookings/quote có debounce 280ms khi khung giờ hợp lệ thay đổi
  const currentSelectionKey = `${courtIdNum}|${startTime.trim()}|${endTime.trim()}`;

  useEffect(() => {
    if (!startTime.trim() || !endTime.trim()) {
      setQuoteState({ status: 'idle' });
      return;
    }

    const validation = validateBookingSlotInput(startTime, endTime, Date.now());
    if (!validation.ok) {
      setQuoteState({ status: 'invalid', message: validation.error });
      return;
    }

    let active = true;
    const requestKey = `${courtIdNum}|${startTime.trim()}|${endTime.trim()}`;
    setQuoteState({ status: 'loading', key: requestKey });

    const timer = setTimeout(() => {
      requestBookingQuote({
        court_id: courtIdNum,
        start_time: startTime.trim(),
        end_time: endTime.trim(),
      })
        .then((res) => {
          if (!active) return;
          setQuoteState({
            status: 'ready',
            key: requestKey,
            amountNumber: res.amountNumber,
            amountRaw: res.amountRaw,
            durationMinutes: validation.durationMinutes,
          });
        })
        .catch((err) => {
          if (!active) return;
          setQuoteState({
            status: 'error',
            key: requestKey,
            error: classifyBookingError(err, 'quote'),
          });
        });
    }, QUOTE_DEBOUNCE_MS);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [courtIdNum, startTime, endTime, quoteRetryTick]);

  const handleSelectDate = useCallback(
    (nextDate: string) => {
      if (submittingRef.current) return;
      userPickedDateRef.current = true;
      setSelectedDate(nextDate);
      setStaleNotice(null);
      setSubmitError(null);
      clearSelection();
    },
    [clearSelection],
  );

  const handleTapSlot = useCallback(
    (slot: TimeSlotItem) => {
      if (submittingRef.current || slot.state !== 'available') return;
      setSubmitError(null);
      setStaleNotice(null);

      // Chạm lại đúng ô đơn lẻ đang chọn -> bỏ chọn
      if (
        startTime === slot.startDateTime &&
        endTime === slot.endDateTime &&
        rangeAnchorIdx === slot.index
      ) {
        clearSelection();
        return;
      }

      if (rangeAnchorIdx !== null && slot.index > rangeAnchorIdx) {
        const anchorSlot = schedule.slots[rangeAnchorIdx];
        if (anchorSlot && anchorSlot.state === 'available') {
          const totalMinutes = Math.round((slot.endMs - anchorSlot.startMs) / 60_000);
          if (totalMinutes > MAX_BOOKING_MINUTES) {
            setSlotHint('Thời lượng đặt tối đa cho một đơn là 12 giờ (720 phút).');
            return;
          }

          let hasBlockedBetween = false;
          for (let i = rangeAnchorIdx; i <= slot.index; i += 1) {
            if (schedule.slots[i]?.state !== 'available') {
              hasBlockedBetween = true;
              break;
            }
          }

          if (!hasBlockedBetween) {
            setStartTime(anchorSlot.startDateTime);
            setEndTime(slot.endDateTime);
            setRangeAnchorIdx(null);
            setSlotHint(null);
            return;
          }

          setSlotHint(
            'Khoảng giờ vừa chạm đi qua ô đã có người đặt, đã chuyển giờ bắt đầu sang ô mới.',
          );
        }
      } else {
        setSlotHint(
          'Chạm thêm một ô trống phía sau để mở rộng giờ chơi, chọn nhanh thời lượng bên dưới, hoặc chạm lại để bỏ chọn.',
        );
      }

      setStartTime(slot.startDateTime);
      setEndTime(slot.endDateTime);
      setRangeAnchorIdx(slot.index);
    },
    [clearSelection, endTime, rangeAnchorIdx, schedule.slots, startTime],
  );

  const handleSelectQuickDuration = useCallback(
    (targetEndDateTime: string | null) => {
      if (submittingRef.current || !targetEndDateTime || activeStartSlotIndex === null) return;
      const anchor = schedule.slots[activeStartSlotIndex];
      if (!anchor) return;
      setSubmitError(null);
      setStaleNotice(null);
      setStartTime(anchor.startDateTime);
      setEndTime(targetEndDateTime);
      setRangeAnchorIdx(null);
      setSlotHint(null);
    },
    [activeStartSlotIndex, schedule.slots],
  );

  const handleApplyManualRange = useCallback(
    (manualStart: string, manualEnd: string) => {
      if (submittingRef.current) return;
      const trimmedStart = manualStart.trim();
      const trimmedEnd = manualEnd.trim();
      setSubmitError(null);
      setStaleNotice(null);
      setRangeAnchorIdx(null);
      setSlotHint(null);

      const derivedDate = deriveOperatingDateFromStart(trimmedStart, {
        openTime: availabilityState.data?.open_time,
        isOvernight: availabilityState.data?.is_overnight,
      });
      if (derivedDate && derivedDate !== selectedDate) {
        userPickedDateRef.current = true;
        setSelectedDate(derivedDate);
      }

      setStartTime(trimmedStart);
      setEndTime(trimmedEnd);
      setQuoteRetryTick((v) => v + 1);
    },
    [availabilityState.data?.is_overnight, availabilityState.data?.open_time, selectedDate],
  );

  const handleRefreshScheduleAndQuote = useCallback(() => {
    if (submittingRef.current) return;
    setNowMs(Date.now());
    setSubmitError(null);
    setAvailabilityTick((v) => v + 1);
    if (startTime && endTime) {
      setQuoteRetryTick((v) => v + 1);
    }
  }, [startTime, endTime]);

  // 7. Xác nhận gửi đơn (POST /bookings) kèm expected_rent và khóa chống bấm lặp
  const court = contextState.data?.court ?? null;
  const facility = contextState.data?.facility ?? null;
  const effectiveCourtStatus = availabilityState.data?.status ?? court?.status ?? 'Available';
  const isCourtBookable = effectiveCourtStatus === 'Available';
  const requiresApproval = toBooleanFlag(
    availabilityState.data?.requires_approval ?? court?.requires_approval,
  );
  const cancelBeforeMinutes =
    availabilityState.data?.cancel_before_minutes ?? facility?.cancel_before_minutes ?? null;
  const sportLabel = getSportLabelVi(court?.sport_type, contextState.data?.sports);

  const quoteReadyForSelection =
    quoteState.status === 'ready' && quoteState.key === currentSelectionKey ? quoteState : null;

  const canConfirmBooking =
    Boolean(court) &&
    isCourtBookable &&
    quoteReadyForSelection !== null &&
    !submitting;

  const handleConfirmBooking = useCallback(async () => {
    if (submittingRef.current) return;
    if (!court || !isCourtBookable || !quoteReadyForSelection) return;

    const validation = validateBookingSlotInput(startTime, endTime, Date.now());
    if (!validation.ok) {
      setQuoteState({ status: 'invalid', message: validation.error });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const created = await submitCreateBooking({
        court_id: courtIdNum,
        start_time: startTime.trim(),
        end_time: endTime.trim(),
        expected_rent: quoteReadyForSelection.amountNumber,
      });

      const verifiedId = parsePositiveId(created.booking_id);
      if (verifiedId === null) {
        throw new ApiError(502, 'Máy chủ không trả về mã đơn đặt sân hợp lệ.');
      }

      // Xóa lựa chọn & quote, làm mới lịch trống và chuyển sang /booking/result chỉ với bookingId theo đúng app-contract.md
      clearSelection();
      setAvailabilityTick((v) => v + 1);

      router.replace({
        pathname: '/booking/result',
        params: { bookingId: String(verifiedId) },
      });
    } catch (err) {
      const classified = classifyBookingError(err, 'submit');
      setSubmitError(classified);

      if (classified.status === 409) {
        setAvailabilityTick((v) => v + 1);
        setQuoteRetryTick((v) => v + 1);
      } else if (classified.status === 404) {
        setContextReloadTick((v) => v + 1);
        setAvailabilityTick((v) => v + 1);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [
    clearSelection,
    court,
    courtIdNum,
    endTime,
    isCourtBookable,
    quoteReadyForSelection,
    startTime,
  ]);

  if (contextState.loading && !contextState.data) {
    return (
      <Screen title="Chọn giờ & đặt sân">
        <LoadingCard message="Đang tải thông tin sân từ máy chủ Sportdi..." />
      </Screen>
    );
  }

  if (contextState.error || !court) {
    return (
      <Screen title="Chọn giờ & đặt sân">
        {contextState.error ? (
          <ErrorBanner
            info={contextState.error}
            onRetry={
              contextState.error.canRetry
                ? () => setContextReloadTick((v) => v + 1)
                : undefined
            }
          />
        ) : null}
        <OutlineButton
          label="Quay lại cụm sân"
          onPress={() =>
            router.replace({
              pathname: '/courts/[facilityId]',
              params: { facilityId: String(facilityIdNum) },
            })
          }
          tone="neutral"
        />
        <Action label="Về trang chủ" onPress={() => router.replace('/home')} />
      </Screen>
    );
  }

  const cancelPolicyText = formatCancelPolicyVi(cancelBeforeMinutes);

  return (
    <Screen title="Chọn giờ & đặt sân">
      <View style={uiStyles.heroCard}>
        <CourtBannerPhoto
          imageUrl={availabilityState.data?.image_url ?? court.image_url ?? facility?.image_url}
          sportType={court.sport_type}
        />
        <View style={uiStyles.heroBody}>
          <View style={bStyles.badgeRow}>
            <ApprovalPolicyBadge requiresApproval={requiresApproval} />
            <View style={bStyles.sportChip}>
              <Text style={bStyles.sportChipText}>{sportLabel}</Text>
            </View>
          </View>

          <Text style={uiStyles.courtTitle}>{court.court_name}</Text>
          <Text style={uiStyles.facilitySubtitle}>
            {facility ? facility.facility_name : `Cụm sân #${facilityIdNum}`}
          </Text>
          {facility ? (
            <Text style={uiStyles.mutedText}>
              {facility.address} · {facility.district}
            </Text>
          ) : null}

          <View style={uiStyles.divider} />

          <InfoRow
            label="Giá niêm yết cơ sở"
            value={`${formatMoneyVnd(availabilityState.data?.price_per_hour ?? court.price_per_hour)} / giờ`}
          />
          {availabilityState.data ? (
            <InfoRow label="Giờ mở cửa" value={schedule.operatingWindowLabel} />
          ) : null}
          {cancelPolicyText ? (
            <InfoRow label="Chính sách hủy" value={cancelPolicyText} />
          ) : null}
        </View>
      </View>

      {!isCourtBookable ? (
        <View style={[uiStyles.alertBox, uiStyles.alertDanger]}>
          <Text style={[uiStyles.alertTitle, { color: bookingPalette.dangerAlertTitle }]}>
            Sân hiện không nhận đặt mới
          </Text>
          <Text style={[uiStyles.alertBody, { color: bookingPalette.dangerAlertBody }]}>
            Trạng thái sân từ hệ thống:{' '}
            {effectiveCourtStatus === 'Maintenance' ? 'Đang bảo trì' : 'Tạm ngưng hoạt động'}. Vui
            lòng chọn sân con khác trong cụm sân.
          </Text>
          <OutlineButton
            label="Chọn sân khác trong cụm sân"
            onPress={() =>
              router.replace({
                pathname: '/courts/[facilityId]',
                params: { facilityId: String(facilityIdNum) },
              })
            }
            tone="danger"
          />
        </View>
      ) : null}

      <DateSelectorCard
        selectedDate={selectedDate}
        dateChips={dateChips}
        minAllowedDate={minAllowedDate}
        hasActiveOvernightShift={overnightState.hasActiveOvernightShift}
        disabled={submitting}
        onSelectDate={handleSelectDate}
      />

      <SlotGridCard
        selectedDate={selectedDate}
        loading={availabilityState.loading}
        error={availabilityState.error}
        slots={schedule.slots}
        parsedOccupied={schedule.parsedOccupied}
        selectedStartMs={selectedStartMs}
        selectedEndMs={selectedEndMs}
        startTime={startTime}
        endTime={endTime}
        activeStartSlotIndex={activeStartSlotIndex}
        quickDurations={quickDurations}
        slotHint={slotHint}
        staleNotice={staleNotice}
        isCourtBookable={isCourtBookable}
        submitting={submitting}
        onRefresh={handleRefreshScheduleAndQuote}
        onTapSlot={handleTapSlot}
        onSelectQuickDuration={handleSelectQuickDuration}
        onClearSelection={() => {
          setStaleNotice(null);
          setSubmitError(null);
          clearSelection();
        }}
        onApplyManualRange={handleApplyManualRange}
        onJumpToDate={handleSelectDate}
      />

      <QuoteConfirmCard
        startTime={startTime}
        endTime={endTime}
        currentSelectionKey={currentSelectionKey}
        quoteState={quoteState}
        requiresApproval={requiresApproval}
        canConfirmBooking={canConfirmBooking}
        submitting={submitting}
        submitError={submitError}
        onRetryQuote={() => setQuoteRetryTick((v) => v + 1)}
        onConfirmBooking={handleConfirmBooking}
        onRefreshScheduleAndQuote={handleRefreshScheduleAndQuote}
        onOpenHistory={() => router.push('/history')}
        onBackToFacility={() =>
          router.replace({
            pathname: '/courts/[facilityId]',
            params: {
              facilityId: String(facilityIdNum),
              courtId: String(courtIdNum),
            },
          })
        }
      />
    </Screen>
  );
}

export default function Booking() {
  const params = useLocalSearchParams<{
    facilityId?: string;
    courtId?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
  }>();

  const facilityIdNum =
    typeof params.facilityId === 'string' ? parsePositiveId(params.facilityId) : null;
  const courtIdNum =
    typeof params.courtId === 'string' ? parsePositiveId(params.courtId) : null;

  if (facilityIdNum === null || courtIdNum === null) {
    return (
      <Screen title="Đặt sân">
        <View style={uiStyles.card}>
          <Text style={uiStyles.sectionTitle}>Thiếu hoặc sai mã điều hướng</Text>
          <Text style={uiStyles.bodyText}>
            Không thể mở màn hình đặt sân vì mã cụm sân hoặc mã sân con không hợp lệ. Vui lòng chọn
            lại sân từ danh sách cụm sân.
          </Text>
          <Action label="Về trang chủ" onPress={() => router.replace('/home')} />
        </View>
      </Screen>
    );
  }

  const initialDate = resolveInitialDate(params.date, params.startTime);
  const hasExplicitInitialDateOrTime = Boolean(
    (typeof params.date === 'string' && isValidDateString(params.date.trim())) ||
      (typeof params.startTime === 'string' && deriveOperatingDateFromStart(params.startTime.trim())),
  );

  return (
    <BookingWorkspace
      key={`${facilityIdNum}-${courtIdNum}`}
      facilityIdNum={facilityIdNum}
      courtIdNum={courtIdNum}
      initialDate={initialDate}
      hasExplicitInitialDateOrTime={hasExplicitInitialDateOrTime}
      initialStartParam={params.startTime}
      initialEndParam={params.endTime}
    />
  );
}

const bStyles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  sportChip: {
    backgroundColor: bookingPalette.chipBlueBg,
    borderColor: bookingPalette.chipBlueBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sportChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: bookingPalette.primary,
  },
});
