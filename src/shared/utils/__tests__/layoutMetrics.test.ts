import { describe, expect, it } from 'bun:test';
import { computeScreenLayoutMetrics } from '../layoutMetricsCore';

describe('computeScreenLayoutMetrics', () => {
  it('matches web mobile mode spacing and frame constraints', () => {
    const web = computeScreenLayoutMetrics({
      insets: { top: 0, bottom: 0 },
      width: 390,
      height: 844,
      platformOS: 'web',
    });
    expect(web.safeTop).toBe(20);
    expect(web.getTopPadding(10)).toBe(30);
    expect(web.getHeaderTopPadding(10)).toBe(30);
    expect(web.uiScale).toBe(1);
    expect(web.s(20)).toBe(20);
    expect(web.fs(18.5)).toBe(18.5);
    expect(web.tabBarHeight).toBe(62);
    expect(web.tabBarBottomInset).toBe(8);
    expect(web.bottomScrollPadding).toBe(104);
    expect(web.horizontalPadding).toBe(20);
    expect(web.isCompactWidth).toBe(false);
    expect(web.isCompactHeight).toBe(false);
    expect(web.contentFrameStyle.maxWidth).toBe(480);
  });

  it('prevents double top padding on edge-to-edge Android while scaling wide-dp Android proportionally to Web mobile', () => {
    const edgeToEdge = computeScreenLayoutMetrics({
      insets: { top: 38, bottom: 24 },
      width: 412,
      height: 915,
      platformOS: 'android',
      statusBarHeight: 38,
    });
    expect(edgeToEdge.safeTop).toBe(38);
    expect(edgeToEdge.hasSystemTopInset).toBe(true);
    expect(edgeToEdge.getTopPadding(8)).toBe(46);
    expect(edgeToEdge.uiScale).toBe(1.06);
    expect(edgeToEdge.tabBarBottomInset).toBe(24);
    expect(edgeToEdge.bottomScrollPadding).toBe(24 + Math.round(96 * 1.06));
    expect(edgeToEdge.contentFrameStyle.maxWidth).toBe(600);

    const wideAndroid = computeScreenLayoutMetrics({
      insets: { top: 28, bottom: 16 },
      width: 510,
      height: 1100,
      platformOS: 'android',
      statusBarHeight: 28,
    });
    expect(wideAndroid.uiScale).toBe(1.31);
    expect(wideAndroid.horizontalPadding).toBe(Math.round(20 * 1.31));
    expect(wideAndroid.tabBarHeight).toBe(Math.round(62 * 1.31));
    expect(wideAndroid.getHeaderTopPadding(10)).toBe(28 + Math.round(24 * 1.31));

    const fallback = computeScreenLayoutMetrics({
      insets: { top: 0, bottom: 0 },
      width: 340,
      height: 660,
      platformOS: 'android',
      statusBarHeight: 32,
    });
    expect(fallback.safeTop).toBe(32);
    expect(fallback.uiScale).toBe(1);
    expect(fallback.isCompactWidth).toBe(true);
    expect(fallback.isCompactHeight).toBe(true);
    expect(fallback.horizontalPadding).toBe(16);
  });
});
