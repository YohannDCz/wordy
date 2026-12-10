import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { WordyColors, WordyRadii, contentContainerStyle } from '@/constants/tokens';
import { getFavorites, toggleFavorite } from '@/data/favorites';
import { isWordDictionary } from '@/data/dictionaries';
import { useSelectedDictionary } from '@/data/selected-dictionary';
import { useOpenWord } from '@/hooks/use-wide-layout';

export default function FavoritesScreen() {
  const insets = useSafeAreaInsets();
  const openWord = useOpenWord();
  const [favorites, setFavorites] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      getFavorites().then(setFavorites);
    }, []),
  );

  // Favorites are saved from word pages: open them in English or French, whichever is selected.
  const { dictionary } = useSelectedDictionary();
  const handlePress = (word: string) => openWord(word, isWordDictionary(dictionary) ? dictionary : 'english');

  const handleRemove = async (word: string) => {
    await toggleFavorite(word);
    setFavorites((prev) => prev.filter((w) => w !== word));
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 },
      ]}>
      <Text style={styles.title}>Favorites</Text>

      {favorites.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="heart-outline" size={48} color={WordyColors.neutral[300]} />
          <Text style={styles.emptyTitle}>No favorites yet</Text>
          <Text style={styles.emptyText}>
            Save words you love to revisit them later.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {favorites.map((word) => (
            <View key={word} style={styles.row}>
              <Pressable
                onPress={() => handlePress(word)}
                style={({ pressed }) => [styles.wordBtn, pressed && { opacity: 0.7 }]}>
                <Text style={styles.wordText}>{word}</Text>
              </Pressable>
              <Pressable onPress={() => handleRemove(word)} hitSlop={8}>
                <Ionicons name="heart" size={20} color={WordyColors.rose[600]} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: WordyColors.bg },
  content: {
    ...contentContainerStyle,
    gap: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: WordyColors.neutral[900],
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingTop: 100,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: WordyColors.neutral[700],
  },
  emptyText: {
    fontSize: 14,
    color: WordyColors.neutral[500],
    textAlign: 'center',
    maxWidth: 260,
  },
  list: { gap: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: WordyColors.neutral[100],
  },
  wordBtn: { flex: 1 },
  wordText: {
    fontSize: 18,
    fontWeight: '600',
    color: WordyColors.neutral[900],
    textTransform: 'capitalize',
  },
});
