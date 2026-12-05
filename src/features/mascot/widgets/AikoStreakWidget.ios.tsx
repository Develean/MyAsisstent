import React from 'react';
import { requireOptionalNativeModule } from 'expo';
import { HStack, Text, VStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  padding,
} from '@expo/ui/swift-ui/modifiers';
import type { Widget } from 'expo-widgets';
import {
  AIKO_STREAK_WIDGET_NAME,
  AikoStreakWidgetProps,
  AikoWidgetDriver,
} from './AikoStreakWidget.types';

const DEFAULT_WIDGET_PROPS: AikoStreakWidgetProps = {
  streakDays: 1,
  streakCaption: 'hari beruntun',
  encouragement: 'Aiko menyemangatimu!',
  tasksBadge: 'Tetap konsisten hari ini',
};

const AikoStreakIosLayout = (props: AikoStreakWidgetProps) => {
  'widget';
  return (
    <VStack
      alignment="leading"
      spacing={6}
      modifiers={[padding({ all: 12 }), containerBackground('#14223B', 'widget')]}
    >
      <HStack alignment="center" spacing={6}>
        <Text
          modifiers={[
            font({ size: 28, weight: 'black', design: 'rounded' }),
            foregroundStyle('#F59E0B'),
          ]}
        >
          {`🔥 ${props.streakDays}`}
        </Text>
      </HStack>
      <Text
        modifiers={[
          font({ size: 13, weight: 'bold' }),
          foregroundStyle('#BAE6FD'),
        ]}
      >
        {props.streakCaption}
      </Text>
      <Text
        modifiers={[
          font({ size: 12, weight: 'semibold' }),
          foregroundStyle('#FFFFFF'),
        ]}
      >
        {props.encouragement}
      </Text>
      <Text
        modifiers={[
          font({ size: 11, weight: 'medium' }),
          foregroundStyle('#94A3B8'),
        ]}
      >
        {props.tasksBadge}
      </Text>
    </VStack>
  );
};

let widgetInstance: Widget<AikoStreakWidgetProps> | null = null;

function hasNativeWidgetsModule(): boolean {
  try {
    return requireOptionalNativeModule('ExpoWidgets') != null;
  } catch {
    return false;
  }
}

function getWidgetInstance(): Widget<AikoStreakWidgetProps> | null {
  if (!hasNativeWidgetsModule()) return null;
  if (!widgetInstance) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { createWidget } = require('expo-widgets') as typeof import('expo-widgets');
      widgetInstance = createWidget(
        AIKO_STREAK_WIDGET_NAME,
        AikoStreakIosLayout,
        DEFAULT_WIDGET_PROPS
      );
    } catch {
      widgetInstance = null;
    }
  }
  return widgetInstance;
}

export const aikoWidgetDriver: AikoWidgetDriver = {
  get isNativeSupported() {
    return hasNativeWidgetsModule();
  },
  updateSnapshot(props: AikoStreakWidgetProps): boolean {
    const instance = getWidgetInstance();
    if (!instance) return false;
    try {
      instance.updateSnapshot(props);
      return true;
    } catch {
      return false;
    }
  },
  reload() {
    const instance = getWidgetInstance();
    if (!instance) return;
    try {
      instance.reload();
    } catch {}
  },
};
