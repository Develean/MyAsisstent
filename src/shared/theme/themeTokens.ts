export interface AppTheme {
  dark: boolean;
  statusBarStyle: 'light' | 'dark';
  canvas: string;
  surface: string;
  surfaceAlt: string;
  surfaceSoft: string;
  border: string;
  borderStrong: string;
  borderActive: string;
  text: string;
  textSub: string;
  textMuted: string;
  accent: string;
  accentSolid: string;
  accentSoft: string;
  accentSoftText: string;
  cyan: string;
  cyanSoft: string;
  doneBg: string;
  doneText: string;
  nextBg: string;
  nextText: string;
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  warnBg: string;
  warnText: string;
  waveStart: string;
  waveEnd: string;
  rangeTrack: string;
  barMuted: string;
  barPeak: string;
  tabBarBg: string;
  tabBarBorder: string;
  tabActive: string;
  tabInactive: string;
  badgeBg: string;
  badgeText: string;
  inputBg: string;
  ctaBg: string;
  ctaText: string;
  ctaPauseBg: string;
  ctaPauseText: string;
  flameColor: string;
  chevColor: string;
  overlayBg: string;
  shadowColor: string;
}

export const LIGHT_THEME: AppTheme = {
  dark: false,
  statusBarStyle: 'dark',
  canvas: '#F4F7FB',
  surface: '#FFFFFF',
  surfaceAlt: '#F2F6FB',
  surfaceSoft: '#E6EEF8',
  border: 'rgba(14, 27, 51, 0.07)',
  borderStrong: 'rgba(14, 27, 51, 0.11)',
  borderActive: 'rgba(36, 116, 235, 0.34)',
  text: '#0E1B33',
  textSub: '#4B5C78',
  textMuted: '#7D8DA8',
  accent: '#2474EB',
  accentSolid: '#2474EB',
  accentSoft: '#EAF3FF',
  accentSoftText: '#1D5FD6',
  cyan: '#0284C7',
  cyanSoft: '#ECFEFF',
  doneBg: '#ECFDF5',
  doneText: '#15803D',
  nextBg: '#F1F5F9',
  nextText: '#64748B',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
  dangerText: '#DC2626',
  warnBg: '#FEF3C7',
  warnText: '#B45309',
  waveStart: '#2474EB',
  waveEnd: '#1B60D1',
  rangeTrack: '#DCE8F8',
  barMuted: '#C5D9FA',
  barPeak: '#2463EB',
  tabBarBg: '#FFFFFF',
  tabBarBorder: 'rgba(14, 27, 51, 0.08)',
  tabActive: '#2474EB',
  tabInactive: '#8595B0',
  badgeBg: '#EEF3FA',
  badgeText: '#4B5C78',
  inputBg: '#F4F7FB',
  ctaBg: '#2474EB',
  ctaText: '#FFFFFF',
  ctaPauseBg: '#0E1B33',
  ctaPauseText: '#FFFFFF',
  flameColor: '#D97706',
  chevColor: '#94A3B8',
  overlayBg: 'rgba(14, 27, 51, 0.45)',
  shadowColor: '#0E1B33',
};

export const DARK_THEME: AppTheme = {
  dark: true,
  statusBarStyle: 'light',
  canvas: '#0D1628',
  surface: '#152238',
  surfaceAlt: '#1B2B46',
  surfaceSoft: '#132035',
  border: 'rgba(226, 242, 255, 0.09)',
  borderStrong: 'rgba(226, 242, 255, 0.14)',
  borderActive: 'rgba(86, 196, 255, 0.36)',
  text: '#EEF4FF',
  textSub: '#A6B9D8',
  textMuted: '#7F94B5',
  accent: '#56C4FF',
  accentSolid: '#2474EB',
  accentSoft: '#1B3152',
  accentSoftText: '#7DD3FC',
  cyan: '#38BDF8',
  cyanSoft: '#13314A',
  doneBg: 'rgba(34, 197, 94, 0.15)',
  doneText: '#4ADE80',
  nextBg: '#1D2D48',
  nextText: '#94A3B8',
  dangerBg: 'rgba(220, 38, 38, 0.14)',
  dangerBorder: 'rgba(248, 113, 113, 0.32)',
  dangerText: '#F87171',
  warnBg: 'rgba(245, 158, 11, 0.16)',
  warnText: '#FBBF24',
  waveStart: '#1F67DC',
  waveEnd: '#1547A8',
  rangeTrack: '#243656',
  barMuted: '#2A4570',
  barPeak: '#38BDF8',
  tabBarBg: '#131D30',
  tabBarBorder: 'rgba(226, 242, 255, 0.08)',
  tabActive: '#56C4FF',
  tabInactive: '#7587A6',
  badgeBg: '#1F304D',
  badgeText: '#A6B9D8',
  inputBg: '#0F1A2E',
  ctaBg: '#EEF4FF',
  ctaText: '#0D1628',
  ctaPauseBg: '#2474EB',
  ctaPauseText: '#FFFFFF',
  flameColor: '#F59E0B',
  chevColor: '#64799B',
  overlayBg: 'rgba(5, 10, 20, 0.65)',
  shadowColor: '#000000',
};

export function getAppTheme(darkMode: boolean): AppTheme {
  return darkMode ? DARK_THEME : LIGHT_THEME;
}

