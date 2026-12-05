import React from 'react';
import { requireOptionalNativeModule } from 'expo';
import { Column, Row, Text } from '@expo/ui/jetpack-compose';
import { background, fillMaxSize, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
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

const AikoStreakAndroidLayout = (props: AikoStreakWidgetProps) => {
  'widget';
  return (
    <Column
      verticalArrangement="center"
      horizontalAlignment="start"
      modifiers={[fillMaxSize(), background('#14223B'), paddingAll(14)]}
    >
      <Row verticalAlignment="center">
        <Text
          color="#F59E0B"
          style={{ fontSize: 28, fontWeight: '900' }}
        >
          {`🔥 ${props.streakDays}`}
        </Text>
      </Row>
      <Text
        color="#BAE6FD"
        style={{ fontSize: 13, fontWeight: '700' }}
      >
        {props.streakCaption}
      </Text>
      <Text
        color="#FFFFFF"
        maxLines={1}
        style={{ fontSize: 12, fontWeight: '600' }}
      >
        {props.encouragement}
      </Text>
      <Text
        color="#94A3B8"
        maxLines={1}
        style={{ fontSize: 11, fontWeight: '500' }}
      >
        {props.tasksBadge}
      </Text>
    </Column>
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
      // Lazy require keeps Expo Go safe when native ExpoWidgets isn't compiled in
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { createWidget } = require('expo-widgets') as typeof import('expo-widgets');
      widgetInstance = createWidget(
        AIKO_STREAK_WIDGET_NAME,
        AikoStreakAndroidLayout,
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

