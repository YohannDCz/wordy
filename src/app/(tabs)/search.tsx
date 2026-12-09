import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';

import { DesktopSearchHeader, DesktopWordPage } from '@/components/DesktopWordPage';
import ResultsView from '@/components/ResultsView';
import { TagFilters, hasTags, matchesTags, taggableOf, type TagSelection } from '@/components/TagFilters';
import { WordyColors, WordyRadii, contentContainerStyle } from '@/constants/tokens';
import type { WordFamilyResult } from '@/data/api';
import { getRandomWords } from '@/data/api';
import { useBrowseWords, useDiscoverWordFamily } from '@/data/word-source';
import { useOpenWord, useWideLayout } from '@/hooks/use-wide-layout';

const PAGE_SIZE = 6;

interface SuggestionCardData {
  word: string;
  data: WordFamilyResult | null;
  loading: boolean;
}

function SuggestionCard({
  item,
  onPress,
}: {
  item: SuggestionCardData;
  onPress: () => void;
}) {
  const firstDef = item.data?.definitions?.[0];
  const defCount = item.data?.definitions?.length ?? 0;
  const familyCount = item.data?.family?.length ?? 0;

  // Pick up to 3 definitions with different POS types
  const defs = (() => {
    const all = item.data?.definitions ?? [];
    if (all.length <= 3) return all;
    const seen = new Set<string>();
    const diverse: typeof all = [];
    for (const d of all) {
      if (!seen.has(d.partOfSpeech)) {
        seen.add(d.partOfSpeech);
        diverse.push(d);
        if (diverse.length === 3) break;
      }
    }
    // Fill remaining slots if fewer than 3 unique POS
    if (diverse.length < 3) {
      for (const d of all) {
        if (!diverse.includes(d)) {
          diverse.push(d);
          if (diverse.length === 3) break;
        }
      }
    }
    return diverse;
  })();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardWord}>{item.word}</Text>
        {firstDef && (
          <View style={styles.cardPosChip}>
            <Text style={styles.cardPosText}>{firstDef.partOfSpeech}</Text>
          </View>
        )}
      </View>
      {item.loading ? (
        <View style={styles.skelContainer}>
          <View style={styles.skelRow}>
            <View style={[styles.skelBone, { width: 50, height: 18, borderRadius: 9 }]} />
            <View style={[styles.skelBone, { width: '70%', height: 14 }]} />
          </View>
          <View style={styles.skelRow}>
            <View style={[styles.skelBone, { width: 50, height: 18, borderRadius: 9 }]} />
            <View style={[styles.skelBone, { width: '60%', height: 14 }]} />
          </View>
          <View style={styles.skelRow}>
            <View style={[styles.skelBone, { width: 50, height: 18, borderRadius: 9 }]} />
            <View style={[styles.skelBone, { width: '50%', height: 14 }]} />
          </View>
          <View style={[styles.skelMetaRow]}>
            <View style={[styles.skelBone, { width: 60, height: 12 }]} />
            <View style={[styles.skelBone, { width: 60, height: 12 }]} />
          </View>
        </View>
      ) : defs.length > 0 ? (
        <>
          {defs.map((def, i) => (
            <View key={i} style={styles.cardDefRow}>
              <View style={styles.cardDefPosChip}>
                <Text style={styles.cardDefPosText}>{def.partOfSpeech}</Text>
              </View>
              <Text style={styles.cardDef} numberOfLines={2}>
                {def.definition}
              </Text>
            </View>
          ))}
          <View style={styles.cardMeta}>
            {item.data?.phonetic && (
              <Text style={styles.cardPhonetic}>{item.data.phonetic}</Text>
            )}
            <View style={styles.cardCounts}>
              <Text style={styles.cardCountText}>{defCount} def{defCount !== 1 ? 's' : ''}</Text>
              <Text style={styles.cardCountDot}>·</Text>
              <Text style={styles.cardCountText}>{familyCount} related</Text>
            </View>
          </View>
        </>
      ) : (
        <Text style={styles.cardDef}>No definition available</Text>
      )}
    </Pressable>
  );
}

export default function SearchScreen() {
  const wide = useWideLayout();
  const { q, w } = useLocalSearchParams<{ q?: string; w?: string }>();
  // Desktop: a searched word opens the design's results + article view in this tab.
  // Narrow windows (a shared link on a phone, a desktop window made narrower)
  // show the selected word as the stacked word page instead.
  if (q && wide) return <DesktopWordPage q={q} w={w} />;
  if (q) return <ResultsView key={w || q} query={w || q} resultsPath="/details" />;
  return <SuggestionsScreen wide={wide} />;
}

function SuggestionsScreen({ wide }: { wide: boolean }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const openWord = useOpenWord();
  const [tags, setTags] = useState<TagSelection>({});
  const inputRef = useRef<TextInputInstance>(null);
  const [query, setQuery] = useState('');
  const [cards, setCards] = useState<SuggestionCardData[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const usedWords = useRef<Set<string>>(new Set());
  const discoverWordFamily = useDiscoverWordFamily();

  // Fetch definitions for a batch of words
  const fetchBatch = useCallback((words: string[]) => {
    const newCards: SuggestionCardData[] = words.map((w) => ({
      word: w,
      data: null,
      loading: true,
    }));

    setCards((prev) => [...prev, ...newCards]);

    words.forEach((word) => {
      discoverWordFamily(word).then((data) => {
        setCards((prev) =>
          prev.map((c) => (c.word === word ? { ...c, data, loading: false } : c)),
        );
      });
    });
  }, [discoverWordFamily]);

  // Load a page of unique random words
  const loadMore = useCallback(() => {
    if (loadingMore) return;
    setLoadingMore(true);

    // Get random words that haven't been used yet
    let attempts = 0;
    const batch: string[] = [];
    while (batch.length < PAGE_SIZE && attempts < 100) {
      const [word] = getRandomWords(1);
      if (!usedWords.current.has(word)) {
        usedWords.current.add(word);
        batch.push(word);
      }
      attempts++;
    }

    if (batch.length > 0) {
      fetchBatch(batch);
    }
    setLoadingMore(false);
  }, [fetchBatch, loadingMore]);

  // Initial load
  useEffect(() => {
    loadMore();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = (word?: string) => {
    const q = (word ?? query).trim().toLowerCase();
    if (q.length > 0) openWord(q);
  };

  // With tags, suggestions are words from the dictionary that carry them: random
  // words are almost never phrasal verbs or slang, so filtering them left the list empty.
  const browse = useBrowseWords();
  const tagKey = JSON.stringify([tags.nature, tags.category, tags.level]);
  const tagged = hasTags(tags);
  const [tagWords, setTagWords] = useState<{ key: string; words: string[] | null }>({ key: '', words: null });
  const [tagShown, setTagShown] = useState(PAGE_SIZE * 2);
  const [tagData, setTagData] = useState<Record<string, WordFamilyResult>>({});
  const requested = useRef<Set<string>>(new Set());
  useEffect(() => {
    setTagShown(PAGE_SIZE * 2);
    if (!tagged) return;
    let cancelled = false;
    browse(tags, []).then(
      (words) => !cancelled && setTagWords({ key: tagKey, words: words ? words.map((w) => w.word) : null }),
      () => !cancelled && setTagWords({ key: tagKey, words: null }),
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tagKey covers tags
  }, [tagKey, tagged, browse]);
  const browsing = tagged && tagWords.key !== tagKey;
  // null: the dictionary can't be browsed (online APIs only), so filter random words.
  const browsedWords = tagged && !browsing ? tagWords.words : null;
  const shownTagWords = browsedWords?.slice(0, tagShown);
  useEffect(() => {
    for (const word of shownTagWords ?? []) {
      if (requested.current.has(word)) continue;
      requested.current.add(word);
      discoverWordFamily(word).then(
        (data) => setTagData((prev) => ({ ...prev, [word]: data })),
        () => requested.current.delete(word),
      );
    }
  }, [shownTagWords?.join('|'), discoverWordFamily]); // eslint-disable-line react-hooks/exhaustive-deps

  let visibleCards: SuggestionCardData[];
  if (shownTagWords) {
    visibleCards = shownTagWords.map((word) => ({ word, data: tagData[word] ?? null, loading: !tagData[word] }));
  } else if (browsing) {
    visibleCards = [];
  } else {
    // Cards still loading stay visible; loaded ones must match the selected tags.
    visibleCards = cards.filter((c) => !c.data || matchesTags(taggableOf(c.data), tags));
  }
  const onEndReached = () => {
    if (browsedWords) setTagShown((n) => Math.min(n + PAGE_SIZE, browsedWords.length));
    else if (!browsing) loadMore();
  };
  const columns = wide ? (width >= 1500 ? 3 : 2) : 1;

  const renderItem = ({ item }: { item: SuggestionCardData }) => (
    <View style={columns > 1 ? styles.gridCell : undefined}>
      <SuggestionCard item={item} onPress={() => handleSearch(item.word)} />
    </View>
  );

  const keyExtractor = useCallback((item: SuggestionCardData) => item.word, []);

  const ListHeader = wide ? (
    <View style={styles.wideHeader}>
      <DesktopSearchHeader query="" tags={tags} onTagsChange={setTags} />
      <Text style={styles.sectionLabel}>SUGGESTIONS</Text>
    </View>
  ) : (
    <View style={styles.header}>
      <Text style={styles.title}>Search</Text>

      <Pressable
        onPress={() => inputRef.current?.focus()}
        style={styles.searchBar}>
        <Text style={styles.searchIcon}>{'🔍'}</Text>
        <TextInput
          ref={inputRef}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => handleSearch()}
          placeholder="Look up a word..."
          placeholderTextColor={WordyColors.neutral[300]}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')}>
            <Text style={styles.clearBtn}>✕</Text>
          </Pressable>
        )}
      </Pressable>

      <TagFilters value={tags} onChange={setTags} wide={false} />

      <Text style={styles.sectionLabel}>SUGGESTIONS</Text>
    </View>
  );

  const ItemSeparator = () => <View style={{ height: 12 }} />;

  const ListFooter = loadingMore || browsing ? (
    <ActivityIndicator
      size="small"
      color={WordyColors.primary[500]}
      style={{ paddingVertical: 20 }}
    />
  ) : undefined;

  return (
    <FlatList
      key={`columns-${columns}`}
      data={visibleCards}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      ListHeaderComponent={ListHeader}
      ListFooterComponent={ListFooter}
      ItemSeparatorComponent={ItemSeparator}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.3}
      style={styles.scroll}
      contentContainerStyle={[
        wide ? styles.contentWide : styles.content,
        { paddingTop: insets.top + (wide ? 24 : 20), paddingBottom: insets.bottom + 40 },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: WordyColors.bg },
  content: contentContainerStyle,
  contentWide: { paddingHorizontal: 32, width: '100%' },
  wideHeader: { gap: 24, marginBottom: 16 },
  gridRow: { gap: 12 },
  gridCell: { flex: 1, minWidth: 0 },
  header: {
    gap: 16,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: WordyColors.neutral[900],
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WordyColors.white,
    borderRadius: WordyRadii.lg,
    borderWidth: 2,
    borderColor: WordyColors.neutral[200],
    paddingLeft: 16,
    paddingRight: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchIcon: { fontSize: 18 },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: WordyColors.neutral[900],
    ...Platform.select({ web: { outlineStyle: 'none' } as any }),
  },
  clearBtn: {
    fontSize: 16,
    color: WordyColors.neutral[300],
    padding: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    color: WordyColors.neutral[500],
  },
  card: {
    backgroundColor: WordyColors.white,
    borderRadius: WordyRadii.lg,
    borderWidth: 1,
    borderColor: WordyColors.neutral[200],
    padding: 16,
    gap: 6,
  },
  cardPressed: {
    backgroundColor: WordyColors.neutral[50],
    transform: [{ scale: 0.98 }],
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardWord: {
    fontSize: 17,
    fontWeight: '700',
    color: WordyColors.neutral[900],
    textTransform: 'capitalize',
  },
  cardPosChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: WordyRadii.full,
    backgroundColor: WordyColors.primary[50],
  },
  cardPosText: {
    fontSize: 10,
    fontWeight: '600',
    color: WordyColors.primary[600],
    textTransform: 'capitalize',
  },
  cardDefRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardDefPosChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: WordyRadii.full,
    backgroundColor: WordyColors.neutral[100],
    marginTop: 2,
  },
  cardDefPosText: {
    fontSize: 10,
    fontWeight: '600',
    color: WordyColors.neutral[500],
    textTransform: 'capitalize',
  },
  cardDef: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: WordyColors.neutral[600],
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  cardPhonetic: {
    fontSize: 12,
    color: WordyColors.neutral[400],
  },
  cardCounts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardCountText: {
    fontSize: 11,
    fontWeight: '500',
    color: WordyColors.neutral[400],
  },
  cardCountDot: {
    fontSize: 11,
    color: WordyColors.neutral[300],
  },
  skelContainer: { gap: 8 },
  skelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  skelMetaRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  skelBone: {
    backgroundColor: WordyColors.neutral[100],
    borderRadius: 6,
    height: 14,
  },
});
