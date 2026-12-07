import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { AiVoiceToolCall } from './services/voiceCommandParser';
import type { NavigateTabParams } from './services/aiCommandExecutor';

export type AiChatSource = 'chat' | 'voice_ptt' | 'voice_modal';

export interface AiChatNavAction {
  tab: string;
  params?: NavigateTabParams;
  label: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: AiChatSource;
  badges?: string[];
  engineLabel?: string;
  pendingConfirmation?: AiVoiceToolCall[];
  confirmationKind?: 'danger' | 'clarify';
  confirmationResolved?: 'confirmed' | 'cancelled';
  navAction?: AiChatNavAction;
  createdAt?: string;
}

interface AiChatState {
  messages: AiChatMessage[];
}

const MAX_CHAT_HISTORY = 80;

const initialState: AiChatState = {
  messages: [],
};

const aiChatSlice = createSlice({
  name: 'aiChat',
  initialState,
  reducers: {
    appendAiChatMessage: (state, action: PayloadAction<AiChatMessage>) => {
      state.messages.push({
        createdAt: new Date().toISOString(),
        ...action.payload,
      });
      if (state.messages.length > MAX_CHAT_HISTORY) {
        state.messages = state.messages.slice(-MAX_CHAT_HISTORY);
      }
    },
    appendAiChatMessages: (state, action: PayloadAction<AiChatMessage[]>) => {
      const now = new Date().toISOString();
      for (const msg of action.payload) {
        state.messages.push({
          createdAt: now,
          ...msg,
        });
      }
      if (state.messages.length > MAX_CHAT_HISTORY) {
        state.messages = state.messages.slice(-MAX_CHAT_HISTORY);
      }
    },
    resolveAiChatConfirmation: (
      state,
      action: PayloadAction<{ id: string; status: 'confirmed' | 'cancelled' }>
    ) => {
      const target = state.messages.find((m) => m.id === action.payload.id);
      if (target) {
        target.confirmationResolved = action.payload.status;
      }
    },
    clearAiChatHistory: (state) => {
      state.messages = [];
    },
  },
});

export const {
  appendAiChatMessage,
  appendAiChatMessages,
  resolveAiChatConfirmation,
  clearAiChatHistory,
} = aiChatSlice.actions;

export default aiChatSlice.reducer;

