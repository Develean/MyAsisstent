import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { LocalDataRepository } from '../../db/repository';
import { addExp, recordDailyActivity } from '../../features/user/userSlice';
import { claimSessionReward } from '../../features/focus/focusSlice';
import { calculateFocusExp } from '../../features/focus/focusExp';
import { recordFocusMinutesForDate } from '../../features/settings/settingsSlice';
import { getDateOnlyString } from '../../shared/utils/dateUtils';

/**
 * Single global owner for claiming Focus session completion rewards
 * (duration-scaled EXP, daily streak, and weekly study chart log).
 */
export function useFocusRewardClaimer(): void {
  const dispatch = useAppDispatch();
  const sessionCompletedPendingReward = useAppSelector(
    (state) => state.focus.sessionCompletedPendingReward
  );
  const completedDurationMinutes = useAppSelector(
    (state) => state.focus.completedDurationMinutes
  );
  const durationMinutes = useAppSelector((state) => state.focus.durationMinutes);

  useEffect(() => {
    if (sessionCompletedPendingReward) {
      const mins = completedDurationMinutes ?? durationMinutes ?? 25;
      const reward = calculateFocusExp(mins);
      dispatch(claimSessionReward());
      dispatch(addExp(reward.totalExp));
      dispatch(recordDailyActivity({ deferReveal: true }));
      dispatch(recordFocusMinutesForDate({ dateISO: getDateOnlyString(), minutes: mins }));
      LocalDataRepository.recordExpAndActivity(reward.totalExp);
    }
  }, [sessionCompletedPendingReward, completedDurationMinutes, durationMinutes, dispatch]);
}
