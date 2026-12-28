/**
 * Desktop sidebar from the design, used as the tab bar on wide web windows:
 * logo, Home / Search / Favorites, the dictionaries, and the related-word filters.
 */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';

import { WordyColors, WordyRadii } from '@/constants/tokens';
import { DICTIONARIES, type DictionaryId } from '@/data/dictionaries';
import { useSelectedDictionary, wordParams } from '@/data/selected-dictionary';
import { hoverStyle } from '@/lib/hover-style';
import { RelatedFilterControls } from './RelatedFilterControls';

const NAV = [
  { href: '/home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { href: '/search', label: 'Search', icon: 'search-outline', activeIcon: 'search' },
  { href: '/favorites', label: 'Favorites', icon: 'heart-outline', activeIcon: 'heart' },
] as const;

const SectionLabel = ({ children }: { children: string }) => (
  <Text style={styles.sectionLabel} accessibilityRole="header">
    {children.toUpperCase()}
  </Text>
);

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { q } = useGlobalSearchParams<{ q?: string }>();
  const { dictionary, setDictionary } = useSelectedDictionary();

  // Picking a dictionary looks the searched word up in it, or opens the Search tab.
  const pickDictionary = (id: DictionaryId) => {
    setDictionary(id);
    const word = pathname === '/search' && typeof q === 'string' ? q : '';
    if (word) router.replace({ pathname: '/search', params: wordParams(word, id) });
    else router.navigate('/search');
  };

  return (
    <ScrollView style={styles.sidebar} contentContainerStyle={styles.content}>
      <View style={styles.brand}>
        <View style={styles.logo}>
          <Text style={styles.logoLetter}>W</Text>
        </View>
        <Text style={styles.brandName}>Wordy</Text>
      </View>

      <View style={styles.group} accessibilityRole="menu" aria-label="Main">
        {NAV.map((item) => {
          const active = pathname === item.href || (item.href === '/home' && pathname === '/');
          return (
            <Pressable
              key={item.href}
              onPress={() => router.navigate(item.href)}
              accessibilityRole="link"
              accessibilityState={{ selected: active }}
              style={hoverStyle((hovered) => [
                styles.navItem,
                active ? styles.navItemActive : hovered && styles.navItemHover,
              ])}>
              <Ionicons
                name={active ? item.activeIcon : item.icon}
                size={20}
                color={active ? WordyColors.primary[700] : WordyColors.neutral[700]}
              />
              <Text style={[styles.navText, active && styles.navTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.group}>
        <View style={styles.sectionPad}>
          <SectionLabel>Dictionaries</SectionLabel>
        </View>
        {DICTIONARIES.map((d) => {
          const active = d.id === dictionary;
          return (
            <Pressable
              key={d.id}
              onPress={() => pickDictionary(d.id)}
              accessibilityRole="button"
              accessibilityLabel={`${d.label} dictionary${d.hint ? `, ${d.hint}` : ''}`}
              accessibilityState={{ selected: active }}
              style={hoverStyle((hovered) => [
                styles.navItem,
                styles.dictItem,
                active ? styles.navItemActive : hovered && styles.navItemHover,
              ])}>
              <Text numberOfLines={1} style={[styles.navText, styles.dictLabel, active && styles.navTextActive]}>
                {d.label}
              </Text>
              <Text numberOfLines={1} style={[styles.dictHint, active && styles.dictHintActive]}>
                {d.hint}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.group, styles.sectionPad, styles.filters]}>
        <SectionLabel>Filter related words</SectionLabel>
        <RelatedFilterControls variant="sidebar" />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 240,
    flexGrow: 0,
    backgroundColor: WordyColors.white,
    borderRightWidth: 1,
    borderRightColor: WordyColors.neutral[200],
  },
  content: { paddingVertical: 24, paddingHorizontal: 16, gap: 24 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8 },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: WordyColors.primary[500],
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: WordyColors.primary[500],
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  logoLetter: { fontSize: 22, fontWeight: '700', color: WordyColors.white },
  brandName: { fontSize: 22, lineHeight: 28, fontWeight: '700', color: WordyColors.neutral[900] },

  group: { gap: 2 },
  sectionPad: { paddingHorizontal: 12 },
  sectionLabel: {
    paddingBottom: 8,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 1,
    color: WordyColors.neutral[500],
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: WordyRadii.md,
  },
  navItemActive: { backgroundColor: WordyColors.primary[50] },
  navItemHover: { backgroundColor: WordyColors.neutral[50] },
  navText: { fontSize: 14, fontWeight: '500', color: WordyColors.neutral[700] },
  navTextActive: { fontWeight: '600', color: WordyColors.primary[700] },
  dictItem: { justifyContent: 'space-between', gap: 8 },
  dictLabel: { flexShrink: 1 },
  dictHint: { flexShrink: 0, fontSize: 12, color: WordyColors.neutral[500] },
  dictHintActive: { fontWeight: '500', color: WordyColors.primary[700] },
  filters: { gap: 12 },
});
