/**
 * The desktop word page from the design (web, wide windows), shown by the
 * Search tab when a word is searched:
 *
 *   search bar + Go, then the Nature / Category / Level tag rows
 *   results list (words carrying the selected tags) | word article
 *
 * The tag rows start on the searched word's own tags (nature and part of
 * speech), so the list shows words of the same kind, the searched word first.
 * Without tags, or when the dictionary can't be browsed (online APIs only),
 * the list is the searched word and its family.
 *
 * `q` is the searched word, `w` the result shown in the article (defaults to
 * `q`). Both live in the URL, so links and the back button work.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { WordyColors, WordyRadii } from '@/constants/tokens';
import type { BrowsedWord, WordFamilyResult } from '@/data/api';
import { useBrowseWords } from '@/data/word-source';
import { FlatCards } from './Card';
import { WordArticle, WordSkeleton, useWordResult } from './ResultsView';
import {
  TagFilters,
  describeTags,
  matchesTags,
  taggableOf,
  type TagSelection,
  type Taggable,
  type WordCategoryTag,
} from './TagFilters';

interface ResultItem extends Taggable {
  word: string;
  letters: number;
  syllables?: number;
}

const countLetters = (word: string) => word.replace(/[^\p{L}]/gu, '').length;

// Results shown before "Show more words", like the design's list of eight.
const RESULTS_SHOWN = 10;

// From this window width the results column has room for a word and its counts on one line.
const ROOMY_WIDTH = 1280;

/** The searched word first, then its family, with what the tag rows filter on. */
function resultsOf(data: WordFamilyResult): ResultItem[] {
  const self: ResultItem = {
    word: data.query,
    letters: data.details?.letters ?? countLetters(data.query),
    syllables: data.details?.syllables,
    ...taggableOf(data),
  };
  const members = data.family.map((m) => ({
    word: m.word,
    letters: m.letters ?? countLetters(m.word),
    syllables: m.syllables,
    nature: m.familyType,
    pos: m.partOfSpeech,
    levels: m.levels,
  }));
  return [self, ...members];
}

const CATEGORY_TAGS: WordCategoryTag[] = ['noun', 'adjective', 'verb', 'adverb'];

/** The searched word's own tags: its nature and main part of speech. */
function defaultTagsOf(data: WordFamilyResult): TagSelection {
  const pos = data.definitions[0]?.partOfSpeech.toLowerCase() as WordCategoryTag | undefined;
  return {
    nature: data.details?.nature,
    category: pos && CATEGORY_TAGS.includes(pos) ? pos : undefined,
  };
}

const hasTags = (tags: TagSelection) => Boolean(tags.nature || tags.category || tags.level);

const toResult = (w: BrowsedWord): ResultItem => ({
  word: w.word,
  letters: w.letters,
  syllables: w.syllables,
  nature: w.nature,
  pos: w.pos,
  levels: w.levels,
});

/**
 * Words carrying `tags` from the dictionary; null while loading, without tags,
 * or when the dictionary can't be browsed.
 */
function useBrowsedWords(tags: TagSelection, affixes: string[]): { words: BrowsedWord[] | null; loading: boolean } {
  const browse = useBrowseWords();
  const key = JSON.stringify([tags.nature, tags.category, tags.level, affixes]);
  const [state, setState] = useState<{ key: string; words: BrowsedWord[] | null }>({ key: '', words: null });
  const active = hasTags(tags);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    browse(tags, affixes).then(
      (words) => !cancelled && setState({ key, words }),
      () => !cancelled && setState({ key, words: null }),
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` covers tags and affixes
  }, [key, active, browse]);
  if (!active) return { words: null, loading: false };
  return { words: state.key === key ? state.words : null, loading: state.key !== key };
}

function SearchBar({ initial, onSubmit }: { initial: string; onSubmit: (word: string) => void }) {
  const [text, setText] = useState(initial);
  useEffect(() => setText(initial), [initial]);
  const submit = () => {
    if (text.trim()) onSubmit(text.trim().toLowerCase());
  };
  return (
    <View style={styles.searchBar}>
      <Ionicons name="search" size={20} color={WordyColors.neutral[500]} />
      <TextInput
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        placeholder="Look up a word..."
        placeholderTextColor={WordyColors.neutral[400]}
        accessibilityLabel="Look up a word"
        style={styles.searchInput}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />
      <Pressable onPress={submit} accessibilityRole="button" style={styles.goButton}>
        <Text style={styles.goText}>Go</Text>
      </Pressable>
    </View>
  );
}

export function DesktopSearchHeader({
  query,
  tags,
  onTagsChange,
}: {
  query: string;
  tags: TagSelection;
  onTagsChange: (tags: TagSelection) => void;
}) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      <SearchBar initial={query} onSubmit={(q) => router.push({ pathname: '/search', params: { q } })} />
      <TagFilters value={tags} onChange={onTagsChange} wide />
    </View>
  );
}

export function DesktopWordPage({ q, w }: { q: string; w?: string }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const anchor = useWordResult(q);
  const selected = w || q;
  const article = useWordResult(selected);

  // Tags the user picked for this search; until then, the searched word's own.
  const [picked, setPicked] = useState<{ q: string; tags: TagSelection } | null>(null);
  const tags: TagSelection =
    picked?.q === q ? picked.tags : anchor.data ? defaultTagsOf(anchor.data) : {};
  const setTags = (next: TagSelection) => setPicked({ q, tags: next });

  const affixes = (anchor.data?.details?.morphology ?? []).filter((p) => /^-|-$/.test(p));
  const browsed = useBrowsedWords(anchor.data ? tags : {}, affixes);

  let results: ResultItem[] = [];
  if (anchor.data) {
    const [self, ...family] = resultsOf(anchor.data);
    if (browsed.words) {
      const others = browsed.words.map(toResult).filter((r) => r.word.toLowerCase() !== self.word.toLowerCase());
      results = matchesTags(self, tags) ? [self, ...others] : others;
    } else if (!browsed.loading) {
      results = [self, ...family].filter((r) => matchesTags(r, tags));
    }
  }
  const loading = anchor.loading || browsed.loading;
  const [moreResults, setMoreResults] = useState(false);
  useEffect(() => setMoreResults(false), [q, tags.nature, tags.category, tags.level]);
  let shownResults = moreResults ? results : results.slice(0, RESULTS_SHOWN);
  // Keep the word in the article visible in the list.
  const current = results.find((r) => r.word.toLowerCase() === selected.toLowerCase());
  if (current && !shownResults.includes(current)) shownResults = [...shownResults, current];
  const shownWord = article.data?.query.toLowerCase();

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <DesktopSearchHeader query={q} tags={tags} onTagsChange={setTags} />

      <View style={styles.columns}>
        <View style={[styles.results, width >= ROOMY_WIDTH && styles.resultsRoomy]} accessibilityLabel="Results">
          <Text style={styles.resultLine}>
            {loading ? 'Looking up…' : `${results.length} word${results.length === 1 ? '' : 's'} · ${describeTags(tags)} · English`}
          </Text>
          {shownResults.map((r) => {
            const active = r.word.toLowerCase() === (shownWord ?? selected.toLowerCase());
            return (
              <Pressable
                key={r.word}
                onPress={() => router.setParams({ w: r.word })}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.result,
                  active ? styles.resultActive : hovered && styles.resultHover,
                ]}>
                <Text style={[styles.resultWord, active && styles.resultWordActive]} numberOfLines={1}>
                  {r.word}
                </Text>
                <Text style={styles.resultMeta}>
                  {r.letters} letters{r.syllables ? ` · ${r.syllables} syl.` : ''}
                </Text>
              </Pressable>
            );
          })}
          {results.length > shownResults.length && (
            <Pressable onPress={() => setMoreResults(true)} accessibilityRole="button" style={styles.moreButton}>
              <Text style={styles.moreText}>Show {results.length - shownResults.length} more words</Text>
            </Pressable>
          )}
          {!loading && results.length === 0 && (
            <Text style={styles.noResults}>No words match these tags.</Text>
          )}
        </View>

        <View style={styles.article}>
          {article.loading && <WordSkeleton />}
          {!article.loading && article.data && (
            <FlatCards>
              <WordArticle
                key={article.data.query}
                data={article.data}
                onOpenWord={(word) => router.push({ pathname: '/search', params: { q: word } })}
              />
            </FlatCards>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: WordyColors.bg },
  content: { paddingTop: 24, paddingHorizontal: 32, paddingBottom: 48, gap: 24 },
  header: { gap: 12 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 680,
    height: 56,
    paddingLeft: 16,
    paddingRight: 6,
    borderRadius: WordyRadii.lg,
    borderWidth: 2,
    borderColor: WordyColors.neutral[200],
    backgroundColor: WordyColors.white,
    shadowColor: WordyColors.black,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    color: WordyColors.neutral[900],
    outlineStyle: 'none',
  } as object,
  goButton: {
    height: 44,
    paddingHorizontal: 20,
    justifyContent: 'center',
    borderRadius: WordyRadii.md,
    backgroundColor: WordyColors.primary[700],
  },
  goText: { fontSize: 15, fontWeight: '600', color: WordyColors.white },

  columns: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 24 },
  results: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: 4 },
  resultsRoomy: { flexBasis: 240 },
  resultLine: { paddingHorizontal: 12, paddingBottom: 6, fontSize: 14, color: WordyColors.neutral[500] },
  // The letter count wraps under the word when the column is too narrow for both.
  result: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 8,
    rowGap: 2,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: WordyRadii.lg,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  resultActive: {
    borderColor: WordyColors.primary[300],
    backgroundColor: WordyColors.white,
    shadowColor: WordyColors.black,
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
  resultHover: { backgroundColor: WordyColors.white },
  resultWord: { flexShrink: 1, fontSize: 16, fontWeight: '600', color: WordyColors.neutral[900] },
  resultWordActive: { fontWeight: '700' },
  resultMeta: { fontSize: 12, color: WordyColors.neutral[500] },
  moreButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 },
  moreText: { fontSize: 14, fontWeight: '600', color: WordyColors.accent[600] },
  noResults: { paddingHorizontal: 12, fontSize: 14, color: WordyColors.neutral[500] },

  article: {
    flexGrow: 999,
    flexShrink: 1,
    flexBasis: 440,
    minWidth: 0,
    paddingVertical: 28,
    paddingHorizontal: 32,
    borderRadius: WordyRadii.xl,
    borderWidth: 1.5,
    borderColor: WordyColors.neutral[200],
    backgroundColor: WordyColors.white,
    shadowColor: WordyColors.black,
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
});
