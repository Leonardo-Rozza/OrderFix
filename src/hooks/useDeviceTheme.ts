import { useLayoutEffect } from 'react';
import { useThemeStore } from '../store/theme.store';

/** For pages the workshop's customers open: paint the device theme, not the one chosen in the app. */
export const useDeviceTheme = () => {
  const setFollowsDevice = useThemeStore((state) => state.setFollowsDevice);

  useLayoutEffect(() => {
    setFollowsDevice(true);
    return () => setFollowsDevice(false);
  }, [setFollowsDevice]);
};
