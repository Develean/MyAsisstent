import { useAppSelector } from '../../store/store';
import { AppTheme, DARK_THEME, LIGHT_THEME } from './themeTokens';

export { DARK_THEME, LIGHT_THEME, getAppTheme, type AppTheme } from './themeTokens';

export function useAppTheme(): AppTheme {
  const darkMode = useAppSelector((state) => state.settings.darkMode);
  return darkMode ? DARK_THEME : LIGHT_THEME;
}
