import { Platform, StatusBar, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  computeScreenLayoutMetrics,
  ScreenLayoutMetrics,
} from './layoutMetricsCore';

export { computeScreenLayoutMetrics };
export type { ScreenLayoutMetrics };

export function useScreenLayoutMetrics(): ScreenLayoutMetrics {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  return computeScreenLayoutMetrics({
    insets,
    width,
    height,
    platformOS: Platform.OS,
    statusBarHeight: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  });
}
