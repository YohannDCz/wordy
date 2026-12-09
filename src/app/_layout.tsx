import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import React from 'react';
import { useColorScheme } from 'react-native';

import { RelatedFiltersProvider } from '@/data/related-filters';
import { SelectedDictionaryProvider } from '@/data/selected-dictionary';
import { DictionaryProvider } from '@/data/word-source';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <DictionaryProvider>
        <SelectedDictionaryProvider>
        <RelatedFiltersProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="details"
              options={{
                gestureEnabled: true,
                fullScreenGestureEnabled: true,
                animation: 'slide_from_right',
              }}
            />
          </Stack>
        </RelatedFiltersProvider>
        </SelectedDictionaryProvider>
      </DictionaryProvider>
    </ThemeProvider>
  );
}
