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
    expect(web.tabBarBottomInset).toBe(8);
    expect(web.bottomScrollPadding).toBe(104);
    expect(web.horizontalPadding).toBe(20);
    expect(web.isCompactWidth).toBe(false);
    expect(web.isCompactHeight).toBe(false);
    expect(web.contentFrameStyle.maxWidth).toBe(480);
  });

  it('prevents double top padding on edge-to-edge Android while keeping fallback when insets.top is 0', () => {
    const edgeToEdge = computeScreenLayoutMetrics({
      insets: { top: 38, bottom: 24 },
      width: 412,
      height: 915,
      platformOS: 'android',
      statusBarHeight: 38,
    });
    expect(edgeToEdge.safeTop).toBe(38);
    expect(edgeToEdge.getTopPadding(8)).toBe(46);
    expect(edgeToEdge.tabBarBottomInset).toBe(24);
    expect(edgeToEdge.bottomScrollPadding).toBe(120);

    const fallback = computeScreenLayoutMetrics({
      insets: { top: 0, bottom: 0 },
      width: 340,
      height: 660,
      platformOS: 'android',
      statusBarHeight: 32,
    });
    expect(fallback.safeTop).toBe(32);
    expect(fallback.isCompactWidth).toBe(true);
    expect(fallback.isCompactHeight).toBe(true);
    expect(fallback.horizontalPadding).toBe(16);
  });
});
