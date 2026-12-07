import { useCallback } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';

/** From this width, the web app uses the desktop design: sidebar, results list beside the word. */
export const WIDE_BREAKPOINT = 1024;

/** True on web windows at least WIDE_BREAKPOINT wide. Phones and tablets keep the bottom tabs. */
export function useWideLayout(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= WIDE_BREAKPOINT;
}

/**
 * Opens a word page: in the desktop layout it is the Search tab's results +
 * article view, elsewhere the stacked details screen.
 */
export function useOpenWord(): (word: string) => void {
  const router = useRouter();
  const wide = useWideLayout();
  return useCallback(
    (word: string) => {
      const q = word.trim();
      if (!q) return;
      if (wide) router.push({ pathname: '/search', params: { q } });
      else router.push({ pathname: '/details', params: { q } });
    },
    [router, wide],
  );
}
