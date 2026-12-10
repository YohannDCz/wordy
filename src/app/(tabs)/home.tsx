import React, { useMemo } from 'react';
import {
  Linking,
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
import { getRandomWords } from '@/data/api';
import { dictionaryInfo } from '@/data/dictionaries';
import { useSelectedDictionary } from '@/data/selected-dictionary';
import { useOpenWord } from '@/hooks/use-wide-layout';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const maxChips = Math.min(8, Math.max(3, Math.floor((Math.min(width, 680) - 48) / 100)));
  const { dictionary } = useSelectedDictionary();
  const info = dictionaryInfo(dictionary);
  // English suggests random words; the other dictionaries, words they have.
  const randomWords = useMemo(
    () => (dictionary === 'english' ? getRandomWords(maxChips) : info.examples.slice(0, maxChips)),
    [maxChips, dictionary, info],
  );

  const handleSearch = useOpenWord();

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
          <Text style={styles.searchPlaceholder}>
            {dictionary === 'english' ? 'Type a word to explore...' : info.placeholder}
          </Text>
        </Pressable>

        <Text style={styles.suggestLabel}>
          {dictionary === 'english' ? 'Try these words' : `Try these · ${info.label}`}
        </Text>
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

      {/* Data sources: Wiktionary's CC BY-SA licence requires this credit. */}
      <View style={styles.credits}>
        <Text style={styles.creditsText}>
          Definitions from{' '}
          <Text
            accessibilityRole="link"
            style={styles.creditsLink}
            onPress={() => Linking.openURL('https://en.wiktionary.org')}>
            Wiktionary
          </Text>{' '}
          and{' '}
          <Text
            accessibilityRole="link"
            style={styles.creditsLink}
            onPress={() => Linking.openURL('https://fr.wiktionary.org')}>
            Wiktionnaire
          </Text>{' '}
          (
          <Text
            accessibilityRole="link"
            style={styles.creditsLink}
            onPress={() => Linking.openURL('https://creativecommons.org/licenses/by-sa/4.0/')}>
            CC BY-SA 4.0
          </Text>
          ), and{' '}
          <Text
            accessibilityRole="link"
            style={styles.creditsLink}
            onPress={() => Linking.openURL('https://www.urbandictionary.com')}>
            Urban Dictionary
          </Text>
          . Syllables from the{' '}
          <Text
            accessibilityRole="link"
            style={styles.creditsLink}
            onPress={() => Linking.openURL('https://github.com/cmusphinx/cmudict')}>
            CMU Pronouncing Dictionary
          </Text>
          .
        </Text>
      </View>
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
  suggestLabel: { fontSize: 14, fontWeight: '600', color: WordyColors.neutral[500] },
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
  credits: { marginTop: 'auto', paddingTop: 32, alignItems: 'center' },
  creditsText: {
    maxWidth: 400,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    color: WordyColors.neutral[500],
  },
  creditsLink: { color: WordyColors.neutral[700], textDecorationLine: 'underline' },
});
