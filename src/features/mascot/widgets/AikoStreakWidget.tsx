import { AikoWidgetDriver } from './AikoStreakWidget.types';

export const aikoWidgetDriver: AikoWidgetDriver = {
  isNativeSupported: false,
  updateSnapshot() {
    return false;
  },
  reload() {},
};

