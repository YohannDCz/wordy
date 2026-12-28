/**
 * The desktop word page from the design (web, wide windows), shown by the
 * Search tab when a word is searched:
 *
 *   search bar + Go, then the Nature / Category / Level tag rows
 *   results list | word article
 *
 * The results list is the searched word, then its synonyms, antonyms and
 * homonyms: the same words as the article's related-word tabs, filtered by the
 * tag rows and, for synonyms and antonyms, by the sidebar's letter / syllable
 * filter. Without those (online APIs only), it is the word and its family.
 *
 * `q` is the searched word, `w` the result shown in the article (defaults to
 * `q`). Both live in the URL, so links and the back button work.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { WordyColors, WordyRadii } from '@/constants/tokens';
import type { RelatedWord, WordFamilyResult } from '@/data/api';
import { dictionaryInfo, isWordDictionary, type DictionaryId } from '@/data/dictionaries';
import { wordParams } from '@/data/selected-dictionary';
import { byLetterDifference, matchesRelatedFilters, useRelatedFilters, type RelatedFilters } from '@/data/related-filters';
import { hoverStyle } from '@/lib/hover-style';
import { FlatCards } from './Card';
import { DictionaryEntryArticle, DictionaryUnavailable, useDictionaryEntry } from './DictionaryEntryArticle';
import { WordArticle, WordSkeleton, useWordResult } from './ResultsView';
import {
  TagFilters,
  describeTags,
  matchesTags,
  taggableOf,
  type TagSelection,
  type Taggable,
} from './TagFilters';
import { relatedMeta } from './WordDetailsPanel';

type ResultGroup = 'synonyms' | 'antonyms' | 'homonyms' | 'family';

interface ResultItem extends Taggable {
  word: string;
  meta: string;
}

interface ResultSection {
  group: ResultGroup;
  items: ResultItem[];
}

const GROUP_LABELS: Record<ResultGroup, string> = {
  synonyms: 'SYNONYMS',
  antonyms: 'ANTONYMS',
  homonyms: 'HOMONYMS',
  family: 'WORD FAMILY',
};

const countLetters = (word: string) => word.replace(/[^\p{L}]/gu, '').length;
const lengthMeta = (letters: number, syllables?: number) =>
  `${letters} letters${syllables ? ` · ${syllables} syl.` : ''}`;

// Words shown per group before "Show N more".
const GROUP_SHOWN = 8;

// From this window width the results column has room for a word and its counts on one line.
const ROOMY_WIDTH = 1280;

const relatedItem = (w: RelatedWord, meta: string): ResultItem => ({
  word: w.word,
  meta,
  nature: w.nature,
  pos: w.poses ?? (w.pos ? [w.pos] : undefined),
  levels: w.levels,
});

/** The searched word, then its related words by group, filtered by the tags and the sidebar filter. */
function resultsOf(
  data: WordFamilyResult,
  tags: TagSelection,
  filters: RelatedFilters,
): { self: ResultItem; sections: ResultSection[] } {
  const details = data.details;
  const self: ResultItem = {
    word: data.query,
    meta: lengthMeta(details?.letters ?? countLetters(data.query), details?.syllables),
    ...taggableOf(data),
  };
  if (!details) {
    const family = data.family
      .map((m) => ({
        word: m.word,
        meta: lengthMeta(m.letters ?? countLetters(m.word), m.syllables),
        nature: m.familyType,
        pos: m.partOfSpeech,
        levels: m.levels,
      }))
      .filter((r) => matchesTags(r, tags));
    return { self, sections: family.length > 0 ? [{ group: 'family', items: family }] : [] };
  }
  const lettersAndSyllables = (list: RelatedWord[]) =>
    byLetterDifference(
      list.filter((w) => matchesRelatedFilters(w, data.query, filters)),
      data.query,
    ).map((w) => relatedItem(w, relatedMeta(w, data.query)));
  const homonyms = details.homonyms.map((w) =>
    relatedItem(w, [w.pos?.toLowerCase(), lengthMeta(w.letters, w.syllables)].filter(Boolean).join(' · ')),
  );
  const sections: ResultSection[] = [
    { group: 'synonyms', items: lettersAndSyllables(details.synonyms) },
    { group: 'antonyms', items: lettersAndSyllables(details.antonyms) },
    { group: 'homonyms', items: homonyms },
  ];
  return {
    self,
    sections: sections
      .map((section) => ({ ...section, items: section.items.filter((r) => matchesTags(r, tags)) }))
      .filter((section) => section.items.length > 0),
  };
}

// Acronyms and abbreviations keep their capitals (BP, not bp).
const keepsCase = (dictionary: DictionaryId) => dictionary === 'acronyms' || dictionary === 'medical';

function SearchBar({
  initial,
  dictionary,
  onSubmit,
}: {
  initial: string;
  dictionary: DictionaryId;
  onSubmit: (word: string) => void;
}) {
  const [text, setText] = useState(initial);
  useEffect(() => setText(initial), [initial]);
  const submit = () => {
    const word = text.trim();
    if (word) onSubmit(keepsCase(dictionary) ? word : word.toLowerCase());
  };
  const { placeholder, label } = dictionaryInfo(dictionary);
  return (
    <View style={styles.searchBar}>
      <Ionicons name="search" size={20} color={WordyColors.neutral[500]} />
      <TextInput
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        placeholder={placeholder}
        placeholderTextColor={WordyColors.neutral[400]}
        accessibilityLabel={`Look up in the ${label} dictionary`}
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

/** The search bar, and the tag rows for the dictionaries with word pages (English, French). */
export function DesktopSearchHeader({
  query,
  dictionary,
  tags,
  onTagsChange,
}: {
  query: string;
  dictionary: DictionaryId;
  tags: TagSelection;
  onTagsChange: (tags: TagSelection) => void;
}) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      <SearchBar
        initial={query}
        dictionary={dictionary}
        onSubmit={(q) => router.push({ pathname: '/search', params: wordParams(q, dictionary) })}
      />
      {isWordDictionary(dictionary) && <TagFilters value={tags} onChange={onTagsChange} wide />}
    </View>
  );
}

/** Lexemes, Phonemes, Acronyms, Abbreviations: the search bar and the entry, full width. */
function DesktopEntryPage({ q, dictionary }: { q: string; dictionary: DictionaryId }) {
  const router = useRouter();
  const entry = useDictionaryEntry(dictionary, q);
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <DesktopSearchHeader query={q} dictionary={dictionary} tags={{}} onTagsChange={() => {}} />
      <View style={[styles.article, styles.entry]}>
        {entry.loading && <WordSkeleton />}
        {!entry.loading && entry.data && (
          <DictionaryEntryArticle
            dictionary={dictionary}
            data={entry.data}
            onOpen={(word, d) => router.push({ pathname: '/search', params: wordParams(word, d) })}
          />
        )}
        {!entry.loading && !entry.data && <DictionaryUnavailable dictionary={dictionary} />}
      </View>
    </ScrollView>
  );
}

export function DesktopWordPage({ q, w, dictionary }: { q: string; w?: string; dictionary: DictionaryId }) {
  if (!isWordDictionary(dictionary)) return <DesktopEntryPage q={q} dictionary={dictionary} />;
  return <DesktopWordResults q={q} w={w} dictionary={dictionary} />;
}

function DesktopWordResults({ q, w, dictionary }: { q: string; w?: string; dictionary: DictionaryId }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const filters = useRelatedFilters();
  const anchor = useWordResult(q, dictionary);
  const selected = w || q;
  const article = useWordResult(selected, dictionary);

  // Tags picked for this search; a new search starts with none.
  const [picked, setPicked] = useState<{ q: string; tags: TagSelection } | null>(null);
  const tags: TagSelection = picked?.q === q ? picked.tags : {};
  const setTags = (next: TagSelection) => setPicked({ q, tags: next });

  const [expanded, setExpanded] = useState<Set<ResultGroup>>(new Set());
  useEffect(() => setExpanded(new Set()), [q]);

  const results = anchor.data ? resultsOf(anchor.data, tags, filters) : null;
  const relatedCount = results?.sections.reduce((n, s) => n + s.items.length, 0) ?? 0;
  const shownWord = (article.data?.query ?? selected).toLowerCase();
  let activeFound = false; // a word listed twice (homonyms "break" noun and verb) is highlighted once

  const renderRow = (r: ResultItem, key: string) => {
    const active = !activeFound && r.word.toLowerCase() === shownWord;
    if (active) activeFound = true;
    return (
      <Pressable
        key={key}
        onPress={() => router.setParams({ w: r.word })}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={hoverStyle((hovered) => [
          styles.result,
          active ? styles.resultActive : hovered && styles.resultHover,
        ])}>
        <Text style={[styles.resultWord, active && styles.resultWordActive]} numberOfLines={1}>
          {r.word}
        </Text>
        <Text style={styles.resultMeta}>{r.meta}</Text>
      </Pressable>
    );
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <DesktopSearchHeader query={q} dictionary={dictionary} tags={tags} onTagsChange={setTags} />

      <View style={styles.columns}>
        <View style={[styles.results, width >= ROOMY_WIDTH && styles.resultsRoomy]} accessibilityLabel="Results">
          <Text style={styles.resultLine}>
            {anchor.loading
              ? 'Looking up…'
              : `${relatedCount} related word${relatedCount === 1 ? '' : 's'} · ${describeTags(tags)} · ${dictionaryInfo(dictionary).label}`}
          </Text>
          {results && renderRow(results.self, 'self')}
          {results?.sections.map(({ group, items }) => {
            const open = expanded.has(group);
            const shown = open ? items : items.slice(0, GROUP_SHOWN);
            return (
              <View key={group} style={styles.group}>
                <Text style={styles.groupLabel} accessibilityRole="header">
                  {GROUP_LABELS[group]} · {items.length}
                </Text>
                {shown.map((r, i) => renderRow(r, `${group}-${r.word}-${i}`))}
                {items.length > shown.length && (
                  <Pressable
                    onPress={() => setExpanded((prev) => new Set(prev).add(group))}
                    accessibilityRole="button"
                    style={styles.moreButton}>
                    <Text style={styles.moreText}>
                      Show {items.length - shown.length} more {group === 'family' ? 'words' : group}
                    </Text>
                  </Pressable>
                )}
              </View>
            );
          })}
          {results && relatedCount === 0 && (
            <Text style={styles.noResults}>
              {describeTags(tags) === 'all tags'
                ? 'No synonyms, antonyms or homonyms match the filter in the sidebar.'
                : 'No related words match these tags.'}
            </Text>
          )}
        </View>

        <View style={styles.article}>
          {article.loading && <WordSkeleton />}
          {!article.loading && !article.data && <DictionaryUnavailable dictionary={dictionary} />}
          {!article.loading && article.data && (
            <FlatCards>
              <WordArticle
                key={article.data.query}
                data={article.data}
                onOpenWord={(word) => router.push({ pathname: '/search', params: wordParams(word, dictionary) })}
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
  group: { gap: 4, marginTop: 12 },
  groupLabel: {
    paddingHorizontal: 14,
    paddingBottom: 2,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    color: WordyColors.neutral[500],
  },
  moreButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 },
  moreText: { fontSize: 14, fontWeight: '600', color: WordyColors.accent[600] },
  noResults: { paddingHorizontal: 12, fontSize: 14, color: WordyColors.neutral[500] },

  entry: { flexBasis: 'auto', maxWidth: 920 },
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
