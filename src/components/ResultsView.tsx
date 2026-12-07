import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { WordyColors, WordyRadii, posColor, contentContainerStyle } from '@/constants/tokens';
import type { FamilyMember, FamilyType, RankedDefinition, WordFamilyResult } from '@/data/api';
import { isFavorite, toggleFavorite } from '@/data/favorites';
import { useDiscoverWordFamily } from '@/data/word-source';
import {
  EtymologyCard,
  MorphologyCard,
  RelatedWordsCard,
  WordTags,
  formatHyphenation,
} from './WordDetailsPanel';

// ─── Category Tag ────────────────────────────────

function CategoryTag({ category }: { category: 'standard' | 'slang' }) {
  const isSlang = category === 'slang';
  return (
    <View
      style={[
        tagStyles.container,
        {
          backgroundColor: isSlang ? WordyColors.primary[50] : WordyColors.accent[50],
          borderColor: isSlang ? WordyColors.primary[300] : WordyColors.accent[300],
        },
      ]}>
      <Text
        style={[
          tagStyles.text,
          { color: isSlang ? WordyColors.primary[600] : WordyColors.accent[600] },
        ]}>
        {isSlang ? 'Slang' : 'Standard'}
      </Text>
    </View>
  );
}

const tagStyles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: WordyRadii.full,
    borderWidth: 1.5,
  },
  text: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },
});

// ─── Definition Row ──────────────────────────────

function DefinitionRow({ item, index, isLast }: { item: RankedDefinition; index: number; isLast?: boolean }) {
  const colors = posColor(item.partOfSpeech);
  return (
    <View style={[defRowStyles.container, isLast && { borderBottomWidth: 0 }]}>
      <View style={defRowStyles.header}>
        <Text style={defRowStyles.index}>{index + 1}</Text>
        <View style={[defRowStyles.posChip, { backgroundColor: colors.bg }]}>
          <Text style={[defRowStyles.posText, { color: colors.text }]}>{item.partOfSpeech}</Text>
        </View>
        {item.usage && (
          <View style={defRowStyles.usageChip}>
            <Text style={defRowStyles.usageText}>{item.usage}</Text>
          </View>
        )}
      </View>
      <Text style={defRowStyles.definition}>{item.definition}</Text>
      {item.example ? (
        <View style={defRowStyles.exampleBox}>
          <Text style={defRowStyles.example}>{item.example}</Text>
        </View>
      ) : null}
    </View>
  );
}

const defRowStyles = StyleSheet.create({
  container: {
    gap: 8,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: WordyColors.neutral[100],
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  index: { fontSize: 14, fontWeight: '700', color: WordyColors.neutral[300], minWidth: 18 },
  posChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: WordyRadii.full,
  },
  posText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  usageChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: WordyRadii.full,
    backgroundColor: WordyColors.teal[50],
  },
  usageText: {
    fontSize: 10,
    fontWeight: '600',
    color: WordyColors.teal[600],
    fontStyle: 'italic',
  },
  definition: { fontSize: 15, lineHeight: 22, color: WordyColors.neutral[700] },
  exampleBox: {
    backgroundColor: WordyColors.neutral[50],
    borderRadius: WordyRadii.sm + 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  example: {
    fontSize: 13,
    fontStyle: 'italic',
    lineHeight: 19,
    color: WordyColors.neutral[500],
  },
});

// ─── Family Member Row ───────────────────────────

function FamilyRow({
  member,
  onPress,
  isFav,
  onToggleFav,
  isLast,
}: {
  member: FamilyMember;
  onPress: () => void;
  isFav: boolean;
  onToggleFav: () => void;
  isLast?: boolean;
}) {
  const colors = posColor(member.partOfSpeech);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [fStyles.container, isLast && { borderBottomWidth: 0 }, pressed && fStyles.pressed]}>
      <View style={fStyles.header}>
        <Text style={fStyles.word}>{member.word}</Text>
        <View style={[fStyles.posChip, { backgroundColor: colors.bg }]}>
          <Text style={[fStyles.posText, { color: colors.text }]}>{member.partOfSpeech}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <Pressable onPress={(e) => { e.stopPropagation(); onToggleFav(); }} hitSlop={6}>
          <Ionicons
            name={isFav ? 'heart' : 'heart-outline'}
            size={18}
            color={isFav ? WordyColors.rose[600] : WordyColors.neutral[300]}
          />
        </Pressable>
      </View>

      <View style={fStyles.partsRow}>
        {member.breakdown.split(' + ').map((part, i) => {
          const isPrefix = i === 0 && member.prefix !== '';
          const parts = member.breakdown.split(' + ');
          const isSuffix = i === parts.length - 1 && member.suffix !== '';
          const isRoot = !isPrefix && !isSuffix;
          const chipBg = isRoot ? WordyColors.primary[50] : colors.bg;
          const chipColor = isRoot ? WordyColors.primary[600] : colors.text;
          return (
            <React.Fragment key={i}>
              {i > 0 && <Text style={fStyles.plus}>+</Text>}
              <View style={[fStyles.partChip, { backgroundColor: chipBg }]}>
                <Text style={[fStyles.partText, { color: chipColor }]}>
                  {part}
                </Text>
              </View>
            </React.Fragment>
          );
        })}
      </View>

      <Text style={fStyles.definition} numberOfLines={2}>
        {member.definition}
      </Text>
    </Pressable>
  );
}

const fStyles = StyleSheet.create({
  container: {
    gap: 8,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: WordyColors.neutral[100],
  },
  pressed: { opacity: 0.7 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { fontSize: 16, fontWeight: '700', color: WordyColors.neutral[900] },
  posChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: WordyRadii.full,
  },
  posText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  partsRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  partChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  partText: { fontSize: 12, fontWeight: '700' },
  plus: { fontSize: 12, fontWeight: '700', color: WordyColors.neutral[300] },
  definition: { fontSize: 13, lineHeight: 19, color: WordyColors.neutral[700] },
});

// ─── Audio ───────────────────────────────────────

function playAudio(url: string) {
  if (Platform.OS === 'web') {
    const audio = new Audio(url);
    audio.play().catch(() => {});
  }
}

// ─── Results View (shared across tabs) ───────────

export interface ResultsViewProps {
  query: string;
  /** Base path for navigating to another word within the same tab stack */
  resultsPath: '/details';
  /** Show inline search bar in the nav header */
  showSearch?: boolean;
}

export default function ResultsView({ query, resultsPath, showSearch = false }: ResultsViewProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState(query);

  // Swipe-from-left-edge to go back (web)
  const handleTouchStart = useCallback((e: any) => {
    const touch = e.nativeEvent?.touches?.[0] ?? e.nativeEvent;
    if (touch && touch.pageX < 30) {
      touchStart.current = { x: touch.pageX, y: touch.pageY };
    } else {
      touchStart.current = null;
    }
  }, []);

  const handleTouchEnd = useCallback((e: any) => {
    if (!touchStart.current) return;
    const touch = e.nativeEvent?.changedTouches?.[0] ?? e.nativeEvent;
    if (!touch) return;
    const dx = touch.pageX - touchStart.current.x;
    const dy = Math.abs(touch.pageY - touchStart.current.y);
    if (dx > 80 && dy < 100) {
      router.canGoBack() ? router.back() : router.replace('/home');
    }
    touchStart.current = null;
  }, [router]);
  const discoverWordFamily = useDiscoverWordFamily();
  const [data, setData] = useState<WordFamilyResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [defsExpanded, setDefsExpanded] = useState(false);
  const [familyExpanded, setFamilyExpanded] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | FamilyType>('all');
  const [posFilter, setPosFilter] = useState<string>('all');
  const [defPosFilter, setDefPosFilter] = useState<string>('all');
  const [isFav, setIsFav] = useState(false);
  const [familyFavs, setFamilyFavs] = useState<Set<string>>(new Set());

  // Fetch data
  useEffect(() => {
    setSearchQuery(query);
    setLoading(true);
    setData(null);
    setDefsExpanded(false);
    setFamilyExpanded(false);
    setTypeFilter('all');
    setPosFilter('all');
    setDefPosFilter('all');
    let cancelled = false; // ignore a slow answer for a word the user already left
    discoverWordFamily(query).then((result) => {
      if (cancelled) return;
      setData(result);
      setLoading(false);
    });
    isFavorite(query).then(setIsFav);
    return () => {
      cancelled = true;
    };
  }, [query, discoverWordFamily]);

  // Load family favorites when data arrives
  useEffect(() => {
    if (!data?.family) return;
    Promise.all(data.family.map((m) => isFavorite(m.word).then((fav) => ({ word: m.word, fav }))))
      .then((results) => {
        setFamilyFavs(new Set(results.filter((r) => r.fav).map((r) => r.word)));
      });
  }, [data]);

  const handleToggleFav = async () => {
    const result = await toggleFavorite(query);
    setIsFav(result);
  };

  const handleToggleFamilyFav = async (word: string) => {
    const result = await toggleFavorite(word);
    setFamilyFavs((prev) => {
      const next = new Set(prev);
      if (result) next.add(word); else next.delete(word);
      return next;
    });
  };

  const navigateToWord = (word: string) => {
    router.push(`${resultsPath}?q=${encodeURIComponent(word)}`);
  };

  const handleSearch = () => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length > 0) navigateToWord(q);
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={rStyles.scroll}
      contentContainerStyle={[
        rStyles.content,
        { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40 },
      ]}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}>
      {/* Nav */}
      <View style={rStyles.nav}>
        <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/home')} hitSlop={12}>
          <Text style={rStyles.backBtn}>{'\u2190'}</Text>
        </Pressable>
        {showSearch && (
          <View style={rStyles.searchBarSmall}>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
              placeholder="Search another word..."
              placeholderTextColor={WordyColors.neutral[300]}
              style={rStyles.searchInput}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            <Pressable onPress={handleSearch}>
              <Text style={rStyles.searchGo}>{'🔍'}</Text>
            </Pressable>
          </View>
        )}
      </View>

      {loading && (
        <View style={skelStyles.container}>
          {/* Word heading skeleton */}
          <View style={skelStyles.headingRow}>
            <View style={[skelStyles.bone, { width: 180, height: 32 }]} />
            <View style={[skelStyles.bone, { width: 60, height: 22, borderRadius: 11 }]} />
          </View>
          <View style={[skelStyles.bone, { width: 100, height: 16, marginTop: 4 }]} />

          {/* Definitions card skeleton */}
          <View style={skelStyles.card}>
            <View style={[skelStyles.bone, { width: 120, height: 12 }]} />
            <View style={skelStyles.defRow}>
              <View style={[skelStyles.bone, { width: 18, height: 14 }]} />
              <View style={[skelStyles.bone, { width: 50, height: 18, borderRadius: 9 }]} />
            </View>
            <View style={[skelStyles.bone, { width: '100%', height: 14 }]} />
            <View style={[skelStyles.bone, { width: '80%', height: 14 }]} />
            <View style={[skelStyles.bone, { width: '90%', height: 44, borderRadius: 8, marginTop: 4 }]} />
          </View>

          {/* Family card skeleton */}
          <View style={skelStyles.card}>
            <View style={[skelStyles.bone, { width: 140, height: 12 }]} />
            {[0, 1, 2].map((i) => (
              <View key={i} style={skelStyles.familyRow}>
                <View style={skelStyles.defRow}>
                  <View style={[skelStyles.bone, { width: 100, height: 16 }]} />
                  <View style={[skelStyles.bone, { width: 50, height: 18, borderRadius: 9 }]} />
                </View>
                <View style={[skelStyles.bone, { width: '70%', height: 14 }]} />
              </View>
            ))}
          </View>
        </View>
      )}

      {!loading && data && (
        <>
          {/* Word heading + POS tag + favorite + audio */}
          <View style={rStyles.headingRow}>
            <Text style={rStyles.wordHeading}>{data.query}</Text>
            {data.definitions?.[0] && (() => {
              const c = posColor(data.definitions[0].partOfSpeech);
              return (
                <View style={[rStyles.headingPosChip, { backgroundColor: c.bg }]}>
                  <Text style={[rStyles.headingPosText, { color: c.text }]}>
                    {data.definitions[0].partOfSpeech}
                  </Text>
                </View>
              );
            })()}
            {data.family.length === 0 && (
              <View style={rStyles.noFamilyChip}>
                <Text style={rStyles.noFamilyText}>No related words</Text>
              </View>
            )}
            <View style={{ flex: 1 }} />
            <Pressable onPress={handleToggleFav} hitSlop={8}>
              <Ionicons
                name={isFav ? 'heart' : 'heart-outline'}
                size={24}
                color={isFav ? WordyColors.rose[600] : WordyColors.neutral[300]}
              />
            </Pressable>
          </View>

          <View style={rStyles.phoneticRow}>
            {data.phonetic && <Text style={rStyles.phonetic}>{data.phonetic}</Text>}
            {data.audioUrl && (
              <Pressable onPress={() => playAudio(data.audioUrl!)} hitSlop={8}>
                <Ionicons name="volume-medium-outline" size={20} color={WordyColors.primary[500]} />
              </Pressable>
            )}
            {formatHyphenation(data.details) && (
              <Text style={rStyles.hyphenation}>{formatHyphenation(data.details)}</Text>
            )}
          </View>

          {data.details && <WordTags details={data.details} />}

          {/* Root & morphology, abbreviation, pronunciation, length (offline dictionary) */}
          {data.details && (
            <MorphologyCard
              details={data.details}
              query={data.query}
              root={data.root}
              onGoToWord={navigateToWord}
            />
          )}

          {/* Definitions card */}
          {data.definitions.length > 0 && (() => {
            let catFiltered = defPosFilter === 'all'
              ? data.definitions
              : data.definitions.filter((d) => d.partOfSpeech === defPosFilter);

            const defPosTags = [...new Set(data.definitions.map((d) => d.partOfSpeech))].filter(Boolean);
            const showAll = data.family.length === 0;
            const visibleDefs = (defsExpanded || showAll) ? catFiltered : catFiltered.slice(0, 1);

            return (
              <View style={rStyles.defCard}>
                <Pressable
                  onPress={() => !showAll && catFiltered.length > 1 && setDefsExpanded((v) => !v)}>
                  <View style={rStyles.defHeader}>
                    <Text style={rStyles.sectionLabel}>
                      DEFINITIONS ({catFiltered.length})
                    </Text>
                    {!showAll && catFiltered.length > 1 && (
                      <Ionicons
                        name={defsExpanded ? 'chevron-up' : 'chevron-down'}
                        size={14}
                        color={WordyColors.primary[500]}
                      />
                    )}
                  </View>
                </Pressable>

                {defPosTags.length > 1 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={rStyles.tabsRow}>
                    <Pressable
                      onPress={() => { setDefPosFilter('all'); setDefsExpanded(false); }}
                      style={[rStyles.tab, defPosFilter === 'all' && rStyles.tabActive]}>
                      <Text style={[rStyles.tabText, defPosFilter === 'all' && rStyles.tabTextActive]}>
                        All
                      </Text>
                    </Pressable>
                    {defPosTags.map((pos) => {
                      const c = posColor(pos);
                      const active = defPosFilter === pos;
                      return (
                        <Pressable
                          key={pos}
                          onPress={() => { setDefPosFilter(pos); setDefsExpanded(false); }}
                          style={[rStyles.tab, active && { backgroundColor: c.text }]}>
                          <Text style={[rStyles.tabText, active ? rStyles.tabTextActive : { color: c.text }]}>
                            {pos.charAt(0).toUpperCase() + pos.slice(1)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}

                {visibleDefs.map((def, i) => (
                  <DefinitionRow
                    key={i}
                    item={def}
                    index={i}
                    isLast={i === visibleDefs.length - 1 && visibleDefs.length === catFiltered.length}
                  />
                ))}
                {catFiltered.length === 0 && (
                  <Text style={rStyles.emptyFilterText}>No matches for this filter.</Text>
                )}
              </View>
            );
          })()}

          {/* Synonyms / antonyms / homonyms, with letter and syllable filters */}
          {data.details && (
            <RelatedWordsCard key={`related-${data.query}`} details={data.details} query={data.query} onGoToWord={navigateToWord} />
          )}

          {/* Root info (online API: no morphology card) */}
          {!data.details && data.root !== data.query && (
            <View style={rStyles.rootInfoBox}>
              <Text style={rStyles.rootInfoLabel}>ROOT WORD</Text>
              <Pressable onPress={() => navigateToWord(data.root)}>
                <Text style={rStyles.rootInfoWord}>{data.root}</Text>
              </Pressable>
            </View>
          )}

          {/* Word family */}
          {data.family.length > 0 && (() => {
            const typeLabels: Record<string, string> = {
              all: 'All',
              derived: 'Derived',
              compound: 'Compound',
              phrasal: 'Phrasal Verbs',
            };
            const availableTypes = ['all', ...([...new Set(data.family.map((m) => m.familyType))] as string[])];

            let filtered = typeFilter === 'all'
              ? data.family
              : data.family.filter((m) => m.familyType === typeFilter);
            if (posFilter !== 'all') {
              filtered = filtered.filter((m) => m.partOfSpeech === posFilter);
            }

            const typeFiltered = typeFilter === 'all'
              ? data.family
              : data.family.filter((m) => m.familyType === typeFilter);
            const posTags = [...new Set(typeFiltered.map((m) => m.partOfSpeech))].filter(Boolean);

            const visibleFamily = familyExpanded ? filtered : filtered.slice(0, 3);

            return (
              <View style={rStyles.defCard}>
                <Pressable
                  onPress={() => filtered.length > 3 && setFamilyExpanded((v) => !v)}>
                  <View style={rStyles.defHeader}>
                    <Text style={rStyles.sectionLabel}>
                      WORD FAMILY ({filtered.length} related)
                    </Text>
                    {filtered.length > 3 && (
                      <Ionicons
                        name={familyExpanded ? 'chevron-up' : 'chevron-down'}
                        size={14}
                        color={WordyColors.primary[500]}
                      />
                    )}
                  </View>
                </Pressable>

                {/* Type tabs + POS subtabs at the top */}
                {availableTypes.length > 2 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={rStyles.tabsRow}>
                    {availableTypes
                      .filter((type) => typeFilter === 'all' || type === typeFilter)
                      .map((type) => {
                      const active = typeFilter === type;
                      const showPos = active && type !== 'all' && posTags.length > 1;
                      return (
                        <React.Fragment key={type}>
                          <Pressable
                            onPress={() => { setTypeFilter(active && type !== 'all' ? 'all' : type as any); setPosFilter('all'); setFamilyExpanded(false); }}
                            style={[rStyles.tab, active && rStyles.tabActive]}>
                            <Text style={[rStyles.tabText, active && rStyles.tabTextActive]}>
                              {typeLabels[type] ?? type}
                            </Text>
                          </Pressable>
                          {showPos && (
                            <>
                              <View style={rStyles.tabDivider} />
                              {posTags.map((pos) => {
                                const c = posColor(pos);
                                const posActive = posFilter === pos;
                                return (
                                  <Pressable
                                    key={pos}
                                    onPress={() => { setPosFilter(posFilter === pos ? 'all' : pos); setFamilyExpanded(false); }}
                                    style={[rStyles.tab, posActive && { backgroundColor: c.text }]}>
                                    <Text style={[rStyles.tabText, posActive ? rStyles.tabTextActive : { color: c.text }]}>
                                      {pos.charAt(0).toUpperCase() + pos.slice(1)}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </ScrollView>
                )}

                {visibleFamily.map((member, i) => (
                  <FamilyRow
                    key={i}
                    member={member}
                    onPress={() => navigateToWord(member.word)}
                    isFav={familyFavs.has(member.word)}
                    onToggleFav={() => handleToggleFamilyFav(member.word)}
                    isLast={i === visibleFamily.length - 1 && visibleFamily.length === filtered.length}
                  />
                ))}
                {filtered.length === 0 && (
                  <Text style={rStyles.emptyFilterText}>No matches for this filter.</Text>
                )}
              </View>
            );
          })()}

          {data.details && <EtymologyCard key={`etymology-${data.query}`} etymology={data.details.etymology} />}
        </>
      )}
    </ScrollView>
  );
}

const rStyles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: WordyColors.bg },
  content: contentContainerStyle,
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },
  backBtn: { fontSize: 20, fontWeight: '700', color: WordyColors.primary[500] },
  searchBarSmall: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WordyColors.white,
    borderRadius: WordyRadii.md,
    borderWidth: 1.5,
    borderColor: WordyColors.neutral[200],
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: WordyColors.neutral[900],
    ...Platform.select({ web: { outlineStyle: 'none' } as any }),
  },
  searchGo: { fontSize: 16 },

  loadingContainer: { alignItems: 'center', gap: 16, marginTop: 60 },
  loadingText: { fontSize: 15, color: WordyColors.neutral[500] },

  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  wordHeading: { fontSize: 32, fontWeight: '700', color: WordyColors.neutral[900] },
  headingPosChip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: WordyRadii.full,
  },
  headingPosText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  noFamilyChip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: WordyRadii.full,
    backgroundColor: WordyColors.rose[50],
  },
  noFamilyText: {
    fontSize: 11,
    fontWeight: '600',
    color: WordyColors.rose[600],
  },
  phoneticRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  phonetic: { fontSize: 16, color: WordyColors.neutral[500] },
  hyphenation: { fontSize: 14, color: WordyColors.neutral[500] },
  defCard: {
    backgroundColor: WordyColors.white,
    borderRadius: WordyRadii.lg,
    borderWidth: 1,
    borderColor: WordyColors.neutral[200],
    padding: 18,
    gap: 12,
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    color: WordyColors.neutral[500],
  },
  defHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rootInfoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: WordyColors.primary[50],
    borderRadius: WordyRadii.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 20,
  },
  rootInfoLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
    color: WordyColors.neutral[500],
  },
  rootInfoWord: {
    fontSize: 16,
    fontWeight: '700',
    color: WordyColors.primary[600],
  },

  tabsRow: { gap: 6 },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: WordyRadii.full,
    backgroundColor: WordyColors.neutral[100],
  },
  tabActive: {
    backgroundColor: WordyColors.primary[500],
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: WordyColors.neutral[500],
  },
  tabTextActive: {
    color: WordyColors.white,
  },
  tabDivider: {
    width: 1,
    height: 20,
    backgroundColor: WordyColors.neutral[200],
    alignSelf: 'center',
    marginHorizontal: 4,
  },

  emptyCard: {
    backgroundColor: WordyColors.white,
    borderRadius: WordyRadii.lg,
    borderWidth: 1,
    borderColor: WordyColors.neutral[200],
    padding: 32,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyText: { fontSize: 15, color: WordyColors.neutral[500] },
  emptyFilterText: {
    fontSize: 14,
    color: WordyColors.neutral[300],
    textAlign: 'center',
    paddingVertical: 20,
  },
});

const skelStyles = StyleSheet.create({
  container: { gap: 16 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bone: {
    backgroundColor: WordyColors.neutral[100],
    borderRadius: 6,
    height: 14,
  },
  card: {
    backgroundColor: WordyColors.white,
    borderRadius: WordyRadii.lg,
    borderWidth: 1,
    borderColor: WordyColors.neutral[200],
    padding: 18,
    gap: 12,
  },
  defRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  familyRow: { gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: WordyColors.neutral[100] },
});
