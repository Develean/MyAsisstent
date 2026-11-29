import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  needsCredentials?: boolean;
  authProvider?: 'email' | 'google';
  avatarUrl?: string;
  createdAt?: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
  lockoutSecondsLeft: number;
}

const initialState: AuthState = {
  isAuthenticated: false,
  user: null,
  isLoading: false,
  error: null,
  lockoutSecondsLeft: 0,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthenticatedUser: (state, action: PayloadAction<AuthUser>) => {
      state.isAuthenticated = true;
      state.user = action.payload;
      state.error = null;
      state.isLoading = false;
      state.lockoutSecondsLeft = 0;
    },
    clearSession: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.error = null;
      state.isLoading = false;
      state.lockoutSecondsLeft = 0;
    },
    setAuthLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    setAuthError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
      state.isLoading = false;
    },
    setLockoutTimer: (state, action: PayloadAction<number>) => {
      state.lockoutSecondsLeft = action.payload;
    },
    updateNeedsCredentials: (state, action: PayloadAction<boolean>) => {
      if (state.user) {
        state.user.needsCredentials = action.payload;
      }
    },
  },
});

export const {
  setAuthenticatedUser,
  clearSession,
  setAuthLoading,
  setAuthError,
  setLockoutTimer,
  updateNeedsCredentials,
} = authSlice.actions;

export default authSlice.reducer;
