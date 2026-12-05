export const AIKO_STREAK_WIDGET_NAME = 'AikoStreakWidget';

export interface AikoStreakWidgetProps {
  streakDays: number;
  streakCaption: string;
  encouragement: string;
  tasksBadge: string;
}

export interface AikoWidgetDriver {
  isNativeSupported: boolean;
  updateSnapshot: (props: AikoStreakWidgetProps) => boolean;
  reload: () => void;
}

