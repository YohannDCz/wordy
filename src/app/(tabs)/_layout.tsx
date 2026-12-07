import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';

import { Sidebar } from '@/components/Sidebar';
import { WordyColors } from '@/constants/tokens';
import { useWideLayout } from '@/hooks/use-wide-layout';

export default function TabLayout() {
  // Wide web windows get the design's sidebar in place of the bottom tab bar.
  const wide = useWideLayout();
  return (
    <Tabs
      tabBar={wide ? () => <Sidebar /> : undefined}
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarActiveTintColor: WordyColors.primary[500],
        tabBarInactiveTintColor: WordyColors.neutral[300],
        tabBarStyle: {
          backgroundColor: WordyColors.white,
          borderTopColor: WordyColors.neutral[200],
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="search-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="favorites"
        options={{
          title: 'Favorites',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="heart-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{ href: null }}
      />
    </Tabs>
  );
}
