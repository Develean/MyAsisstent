import { combineReducers, configureStore, UnknownAction } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import userReducer from '../features/user/userSlice';
import taskReducer from '../features/tasks/taskSlice';
import scheduleReducer from '../features/schedule/scheduleSlice';
import focusReducer from '../features/focus/focusSlice';
import noteReducer from '../features/notes/noteSlice';
import authReducer, { clearSession } from '../features/auth/authSlice';
import networkReducer from '../features/network/networkSlice';

const appReducer = combineReducers({
  auth: authReducer,
  user: userReducer,
  tasks: taskReducer,
  schedule: scheduleReducer,
  focus: focusReducer,
  notes: noteReducer,
  network: networkReducer,
});

const rootReducer = (state: ReturnType<typeof appReducer> | undefined, action: UnknownAction) => {
  if (action.type === clearSession.type) {
    // Zero Data Retention across sessions: Reset user slices on logout while preserving live network state
    return appReducer(
      state ? ({ network: state.network } as ReturnType<typeof appReducer>) : undefined,
      action
    );
  }
  return appReducer(state, action);
};

export const store = configureStore({
  reducer: rootReducer,
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

