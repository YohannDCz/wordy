import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { WordyColors, WordyRadii, contentContainerStyle } from '@/constants/tokens';
import type { WordFamilyResult } from '@/data/api';
import { discoverWordFamily, getRandomWords, getWordOfTheDay } from '@/data/api';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const maxChips = Math.min(8, Math.max(3, Math.floor((Math.min(width, 680) - 48) / 100)));
  const randomWords = useMemo(() => getRandomWords(maxChips), [maxChips]);
  const wotd = useMemo(() => getWordOfTheDay(), []);
  const [wotdData, setWotdData] = useState<WordFamilyResult | null>(null);
  const [wotdLoading, setWotdLoading] = useState(true);

  useEffect(() => {
    discoverWordFamily(wotd).then((data) => {
      setWotdData(data);
      setWotdLoading(false);
    });
  }, [wotd]);

  const handleSearch = (word: string) => {
    router.push(`/details?q=${encodeURIComponent(word)}`);
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
      showsVerticalScrollIndicator={false}>
      {/* Centered hero — fills the viewport so WOTD is just below the fold */}
      <View style={styles.hero}>
        <View style={styles.logo}>
          <Text style={styles.logoLetter}>W</Text>
        </View>
        <Text style={styles.title}>Wordy</Text>
        <Text style={styles.tagline}>Discover word families, roots & patterns</Text>

        {/* Search bar — navigates to search tab on tap */}
        <Pressable onPress={() => router.navigate('/search')} style={styles.searchBar}>
          <Text style={styles.searchIcon}>{'🔍'}</Text>
          <Text style={styles.searchPlaceholder}>Type a word to explore...</Text>
        </Pressable>

        <Text style={styles.suggestLabel}>Try these words</Text>
        <View style={styles.suggestRow}>
          {randomWords.map((w) => (
            <Pressable
              key={w}
              onPress={() => handleSearch(w)}
              style={({ pressed }) => [
                styles.suggestChip,
                pressed && styles.suggestChipPressed,
              ]}>
              <Text style={styles.suggestText}>{w}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Word of the Day card below suggestions */}
      <Pressable onPress={() => handleSearch(wotd)} style={styles.wotdCard}>
        <View style={styles.wotdGradient} />
        <Text style={styles.wotdLabel}>WORD OF THE DAY</Text>
        {wotdLoading ? (
          <View style={styles.wotdSkelContainer}>
            <View style={styles.wotdSkelRow}>
              <View style={[styles.wotdSkelBone, { width: 140, height: 28 }]} />
              <View style={[styles.wotdSkelBone, { width: 50, height: 20, borderRadius: 10 }]} />
            </View>
            <View style={[styles.wotdSkelBone, { width: 80, height: 14 }]} />
            <View style={[styles.wotdSkelBone, { width: '90%', height: 14 }]} />
            <View style={[styles.wotdSkelBone, { width: '70%', height: 14 }]} />
            <View style={[styles.wotdSkelBone, { width: '60%', height: 14 }]} />
          </View>
        ) : (
          <>
            <View style={styles.wotdTitleRow}>
              <Text style={styles.wotdWord}>{wotd}</Text>
              {wotdData?.definitions?.[0] && (
                <View style={styles.wotdPosChip}>
                  <Text style={styles.wotdPosText}>
                    {wotdData.definitions[0].partOfSpeech}
                  </Text>
                </View>
              )}
            </View>
            {wotdData?.phonetic && (
              <Text style={styles.wotdPhonetic}>{wotdData.phonetic}</Text>
            )}
            {wotdData?.definitions?.slice(0, 3).map((def, i) => (
              <View key={i} style={styles.wotdDefRow}>
                <View style={styles.wotdDefPosChip}>
                  <Text style={styles.wotdDefPosText}>{def.partOfSpeech}</Text>
                </View>
                <Text style={styles.wotdDef} numberOfLines={2}>
                  {def.definition}
                </Text>
              </View>
            ))}
            <View style={styles.wotdMeta}>
              <Text style={styles.wotdMetaText}>
                {wotdData?.definitions?.length ?? 0} def{(wotdData?.definitions?.length ?? 0) !== 1 ? 's' : ''}
              </Text>
              <Text style={styles.wotdMetaDot}>·</Text>
              <Text style={styles.wotdMetaText}>
                {wotdData?.family?.length ?? 0} related
              </Text>
            </View>
            <Text style={styles.wotdExplore}>Tap to explore →</Text>
          </>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: WordyColors.bg },
  content: {
    ...contentContainerStyle,
    flexGrow: 1,
  },
  hero: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    minHeight: '75%',
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: WordyRadii.xl,
    backgroundColor: WordyColors.primary[500],
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: WordyColors.primary[500],
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 8,
  },
  logoLetter: { fontSize: 36, fontWeight: '700', color: '#fff' },
  title: { fontSize: 36, fontWeight: '700', color: WordyColors.neutral[900] },
  tagline: { fontSize: 16, color: WordyColors.neutral[500], textAlign: 'center' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 400,
    backgroundColor: WordyColors.white,
    borderRadius: WordyRadii.lg,
    borderWidth: 2,
    borderColor: WordyColors.neutral[200],
    paddingLeft: 20,
    paddingRight: 12,
    paddingVertical: 14,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  searchIcon: { fontSize: 18 },
  searchPlaceholder: { fontSize: 16, color: WordyColors.neutral[300], flex: 1 },
  suggestLabel: { fontSize: 14, fontWeight: '600', color: WordyColors.neutral[300] },
  suggestRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 400,
  },
  suggestChip: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: WordyRadii.full,
    borderWidth: 1.5,
    borderColor: WordyColors.primary[300],
    backgroundColor: WordyColors.white,
  },
  suggestChipPressed: {
    backgroundColor: WordyColors.primary[50],
    transform: [{ scale: 1.05 }],
  },
  suggestText: { fontSize: 15, fontWeight: '500', color: WordyColors.primary[600] },
  wotdCard: {
    backgroundColor: WordyColors.neutral[800],
    borderRadius: WordyRadii.lg,
    padding: 24,
    marginTop: 40,
    overflow: 'hidden',
    position: 'relative',
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  wotdGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 80,
    backgroundColor: WordyColors.neutral[700],
    opacity: 0.3,
  },
  wotdLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.7)',
  },
  wotdTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  wotdWord: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
  },
  wotdPhonetic: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
  },
  wotdPosChip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: WordyRadii.full,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  wotdPosText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
    textTransform: 'capitalize',
  },
  wotdDefRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 8,
  },
  wotdDefPosChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: WordyRadii.full,
    backgroundColor: 'rgba(255,255,255,0.15)',
    marginTop: 2,
  },
  wotdDefPosText: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.8)',
    textTransform: 'capitalize',
  },
  wotdDef: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.9)',
  },
  wotdMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
  },
  wotdMetaText: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.5)',
  },
  wotdMetaDot: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.3)',
  },
  wotdExplore: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.8)',
    marginTop: 12,
  },
  wotdSkelContainer: { gap: 10, marginTop: 8 },
  wotdSkelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wotdSkelBone: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 6,
    height: 14,
  },
});
