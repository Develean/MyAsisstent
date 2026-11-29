import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface NetworkState {
  isDeviceOnline: boolean;
  manualOfflineMode: boolean;
}

const initialState: NetworkState = {
  isDeviceOnline: true,
  manualOfflineMode: false,
};

export type OfflineReason = 'online' | 'manual' | 'no-internet';

/**
 * Pure helper determining whether the app should operate in Offline / Manual Input mode.
 */
export const computeEffectiveOffline = (
  isDeviceOnline: boolean,
  manualOfflineMode: boolean
): boolean => manualOfflineMode || !isDeviceOnline;

export const computeOfflineReason = (
  isDeviceOnline: boolean,
  manualOfflineMode: boolean
): OfflineReason => {
  if (manualOfflineMode) return 'manual';
  if (!isDeviceOnline) return 'no-internet';
  return 'online';
};

const networkSlice = createSlice({
  name: 'network',
  initialState,
  reducers: {
    setDeviceOnline: (state, action: PayloadAction<boolean>) => {
      state.isDeviceOnline = action.payload;
    },
    setManualOfflineMode: (state, action: PayloadAction<boolean>) => {
      state.manualOfflineMode = action.payload;
    },
  },
});

export const { setDeviceOnline, setManualOfflineMode } = networkSlice.actions;

export const selectIsEffectiveOffline = (state: { network: NetworkState }): boolean =>
  computeEffectiveOffline(state.network.isDeviceOnline, state.network.manualOfflineMode);

export const selectOfflineReason = (state: { network: NetworkState }): OfflineReason =>
  computeOfflineReason(state.network.isDeviceOnline, state.network.manualOfflineMode);

export default networkSlice.reducer;

