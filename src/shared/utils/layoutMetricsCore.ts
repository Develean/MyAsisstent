export interface LayoutEdgeInsets {
  top: number;
  bottom: number;
}

export interface ScreenLayoutMetrics {
  width: number;
  height: number;
  isCompactWidth: boolean;
  isCompactHeight: boolean;
  horizontalPadding: number;
  safeTop: number;
  safeBottom: number;
  tabBarBottomInset: number;
  bottomScrollPadding: number;
  getTopPadding: (extra?: number) => number;
  contentFrameStyle: {
    width: '100%';
    maxWidth: number;
    alignSelf: 'center';
  };
}

/**
 * Pure layout metric computation ensuring Android/iOS phones match Web mobile mode
 * proportions, safe-area breathing room, and bottom-bar clearance consistently.
 */
export function computeScreenLayoutMetrics(params: {
  insets: LayoutEdgeInsets;
  width: number;
  height: number;
  platformOS: string;
  statusBarHeight?: number;
}): ScreenLayoutMetrics {
  const { insets, width, height, platformOS, statusBarHeight = 0 } = params;
  const isCompactWidth = width > 0 && width < 360;
  const isCompactHeight = height > 0 && height < 700;
  const horizontalPadding = isCompactWidth ? 16 : 20;

  // On edge-to-edge Android (and iOS), insets.top already reflects the status bar.
  // Fall back to StatusBar.currentHeight ONLY when Android reports insets.top === 0.
  const nativeTopInset =
    insets.top > 0
      ? insets.top
      : platformOS === 'android'
        ? statusBarHeight
        : 0;

  const safeTop = Math.max(nativeTopInset, 20);
  const safeBottom = Math.max(insets.bottom, 0);
  const tabBarBottomInset = Math.max(
    safeBottom,
    platformOS === 'ios' ? 18 : 8
  );
  // 60px bar + tabBarBottomInset + 22px elevated center button headroom + 18px breathing room
  const bottomScrollPadding = tabBarBottomInset + 96;

  return {
    width,
    height,
    isCompactWidth,
    isCompactHeight,
    horizontalPadding,
    safeTop,
    safeBottom,
    tabBarBottomInset,
    bottomScrollPadding,
    getTopPadding: (extra = 8) => safeTop + extra,
    contentFrameStyle: {
      width: '100%',
      maxWidth: 480,
      alignSelf: 'center',
    },
  };
}

