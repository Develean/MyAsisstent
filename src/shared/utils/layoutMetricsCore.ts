export interface LayoutEdgeInsets {
  top: number;
  bottom: number;
}

export interface ScreenLayoutMetrics {
  width: number;
  height: number;
  isCompactWidth: boolean;
  isCompactHeight: boolean;
  /** Proportional UI scale matching Web mobile (390px) density on wide-dp Android/iOS screens. Always 1 on Web. */
  uiScale: number;
  /** Scale spacing/dimension values proportionally with uiScale (exact passthrough when uiScale === 1). */
  s: (value: number) => number;
  /** Scale font sizes proportionally with uiScale (0.1 precision, exact passthrough when uiScale === 1). */
  fs: (value: number) => number;
  horizontalPadding: number;
  safeTop: number;
  hasSystemTopInset: boolean;
  safeBottom: number;
  tabBarBottomInset: number;
  tabBarHeight: number;
  bottomScrollPadding: number;
  getTopPadding: (extra?: number) => number;
  /**
   * Computes header top padding so Native screens (where safeTop is occupied by the system status bar)
   * have the same airy visual breathing room below the status bar as Web mobile preview.
   */
  getHeaderTopPadding: (extra?: number) => number;
  contentFrameStyle: {
    width: '100%';
    maxWidth: number;
    alignSelf: 'center';
  };
}

const WEB_MOBILE_REFERENCE_WIDTH = 390;

/**
 * Pure layout metric computation ensuring Android/iOS phones match Web mobile mode
 * proportions, visual density, safe-area breathing room, and bottom-bar clearance consistently.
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

  // Keep Web 100% pixel-identical (uiScale = 1).
  // On native phones wider than 390dp (e.g. 412dp–520dp Android devices), scale UI up smoothly
  // so relative proportions match the 390px Web mobile layout instead of looking tiny.
  const uiScale =
    platformOS === 'web' || width <= WEB_MOBILE_REFERENCE_WIDTH
      ? 1
      : Math.round(Math.min(1.35, width / WEB_MOBILE_REFERENCE_WIDTH) * 100) / 100;

  const s = (value: number) => (uiScale === 1 ? value : Math.round(value * uiScale));
  const fs = (value: number) => (uiScale === 1 ? value : Math.round(value * uiScale * 10) / 10);

  const horizontalPadding = s(isCompactWidth ? 16 : 20);

  // On edge-to-edge Android (and iOS), insets.top already reflects the status bar.
  // Fall back to StatusBar.currentHeight ONLY when Android reports insets.top === 0.
  const nativeTopInset =
    insets.top > 0
      ? insets.top
      : platformOS === 'android'
        ? statusBarHeight
        : 0;

  const hasSystemTopInset = nativeTopInset > 0;
  const safeTop = Math.max(nativeTopInset, 20);
  const safeBottom = Math.max(insets.bottom, 0);
  const tabBarBottomInset = Math.max(
    safeBottom,
    platformOS === 'ios' ? 18 : 8
  );
  const tabBarHeight = s(62);
  // Scaled bar height + tabBarBottomInset + elevated center button headroom + breathing room
  const bottomScrollPadding = tabBarBottomInset + s(96);

  return {
    width,
    height,
    isCompactWidth,
    isCompactHeight,
    uiScale,
    s,
    fs,
    horizontalPadding,
    safeTop,
    hasSystemTopInset,
    safeBottom,
    tabBarBottomInset,
    tabBarHeight,
    bottomScrollPadding,
    getTopPadding: (extra = 8) => safeTop + extra,
    getHeaderTopPadding: (extra = 10) =>
      hasSystemTopInset ? nativeTopInset + s(extra + 14) : s(20 + extra),
    contentFrameStyle: {
      width: '100%',
      maxWidth: platformOS === 'web' ? 480 : 600,
      alignSelf: 'center',
    },
  };
}

