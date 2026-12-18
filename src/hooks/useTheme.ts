import { useThemeStore } from '../store/theme.store';

export const useTheme = () => {
  const preference = useThemeStore((state) => state.preference);
  const theme = useThemeStore((state) => state.theme);
  const setPreference = useThemeStore((state) => state.setPreference);
  const cyclePreference = useThemeStore((state) => state.cyclePreference);
  return { preference, theme, setPreference, cyclePreference };
};
