/**
 * The word page parts from the design that go beyond definitions and family:
 * nature / level tags, root & morphology, abbreviation / pronunciation /
 * length, the Synonyms · Antonyms · Homonyms tabs with their letter and
 * syllable filters, and the etymology. Fed by `WordFamilyResult.details`,
 * which only the offline dictionary provides.
 */
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { WordyColors, WordyRadii, familyColor, registerColor } from '@/constants/tokens';
import type { RelatedWord, WordDetails } from '@/data/api';

const NATURE_LABELS: Record<string, string> = {
  derived: 'Derived',
  compound: 'Compound word',
  phrasal: 'Phrasal verb',
};

const isAffix = (part: string) => /^-|-$|-\s|\s-/.test(part);
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function Chip({ label, color }: { label: string; color: { bg: string; text: string; border: string } }) {
  return (
    <View style={[styles.chip, { backgroundColor: color.bg, borderColor: color.border }]}>
      <Text style={[styles.chipText, { color: color.text }]}>{label}</Text>
    </View>
  );
}

/** Nature and level chips, under the word heading. */
export function WordTags({ details }: { details: WordDetails }) {
  if (!details.nature && details.levels.length === 0) return null;
  return (
    <View style={styles.tagRow}>
      {details.nature && <Chip label={NATURE_LABELS[details.nature]} color={familyColor(details.nature)} />}
      {details.levels.map((level) => (
        <Chip key={level} label={capitalize(level)} color={registerColor(level)} />
      ))}
    </View>
  );
}

/** "un · break · a · ble", from Wiktionary's hyphenation. */
export function formatHyphenation(details?: WordDetails): string | undefined {
  return details?.hyphenation?.split('-').filter(Boolean).join(' · ');
}

/** Root & morphology card plus the abbreviation / pronunciation / length facts. */
export function MorphologyCard({
  details,
  query,
  root,
  onGoToWord,
}: {
  details: WordDetails;
  query: string;
  root: string;
  onGoToWord: (word: string) => void;
}) {
  const parts = details.morphology ?? [];
  const showRoot = root.toLowerCase() !== query.toLowerCase();
  const pronunciation = details.respelling ?? details.enpr;
  const length = [
    plural(details.letters, 'letter'),
    details.syllables ? plural(details.syllables, 'syllable') : undefined,
  ].filter(Boolean).join(' · ');

  return (
    <View style={styles.card}>
      {(parts.length > 1 || showRoot) && (
        <View style={styles.morphBox}>
          <View style={styles.rowBetween}>
            <Text style={styles.label}>ROOT & MORPHOLOGY</Text>
            {showRoot && (
              <Pressable onPress={() => onGoToWord(root)} hitSlop={8} accessibilityRole="link">
                <Text style={styles.link}>Go to root: {root} →</Text>
              </Pressable>
            )}
          </View>
          {parts.length > 1 && (
            <View style={styles.morphRow}>
              {parts.map((part, i) => {
                const text = part.replace(/^-+|-+$/g, '').trim();
                const isRoot = text.toLowerCase() === root.toLowerCase();
                const affix = isAffix(part);
                const tone = isRoot ? styles.partRoot : affix ? styles.partAffix : styles.partWord;
                const toneText = isRoot ? styles.partRootText : affix ? styles.partAffixText : styles.partWordText;
                return (
                  <React.Fragment key={`${part}-${i}`}>
                    {i > 0 && <Text style={styles.plus}>+</Text>}
                    <Pressable
                      disabled={affix}
                      onPress={() => onGoToWord(text)}
                      accessibilityRole={affix ? 'text' : 'link'}
                      accessibilityLabel={affix ? `${part.startsWith('-') ? 'suffix' : 'prefix'} ${text}` : text}
                      style={[styles.part, tone]}>
                      <Text style={[styles.partText, toneText]}>{text}</Text>
                    </Pressable>
                  </React.Fragment>
                );
              })}
            </View>
          )}
        </View>
      )}

      <View style={styles.facts}>
        <View style={styles.fact}>
          <Text style={styles.label}>ABBREVIATION</Text>
          <Text style={[styles.factValue, details.abbreviations.length === 0 && styles.factMuted]}>
            {details.abbreviations.length > 0 ? details.abbreviations.join(', ') : 'None recorded'}
          </Text>
        </View>
        <View style={styles.fact}>
          <Text style={styles.label}>PRONUNCIATION</Text>
          <Text style={[styles.factValue, !pronunciation && styles.factMuted]}>{pronunciation ?? 'Not recorded'}</Text>
        </View>
        <View style={styles.fact}>
          <Text style={styles.label}>LENGTH</Text>
          <Text style={styles.factValue}>{length}</Text>
        </View>
      </View>
    </View>
  );
}

type RelatedTab = 'synonyms' | 'antonyms' | 'homonyms';
type FilterMode = 'any' | 'letters' | 'syllables';
const SYLLABLE_CHOICES = ['1', '2', '3', '4', '5+'];
const MAX_LETTER_DIFF = 8;
const COLLAPSED_COUNT = 12;

function relatedMeta(word: RelatedWord, baseLetters: number): string {
  const diff = word.letters - baseLetters;
  const signed = diff > 0 ? `+${diff}` : diff < 0 ? `−${-diff}` : '±0';
  const syllables = word.syllables ? ` · ${word.syllables} syl.` : '';
  return `${plural(word.letters, 'letter')} (${signed})${syllables}`;
}

/** Synonyms / Antonyms / Homonyms tabs, filtered by letter difference or syllables. */
export function RelatedWordsCard({
  details,
  query,
  onGoToWord,
}: {
  details: WordDetails;
  query: string;
  onGoToWord: (word: string) => void;
}) {
  const lists: Record<RelatedTab, RelatedWord[]> = {
    synonyms: details.synonyms,
    antonyms: details.antonyms,
    homonyms: details.homonyms,
  };
  const firstWithWords = (Object.keys(lists) as RelatedTab[]).find((t) => lists[t].length > 0);
  const [tab, setTab] = useState<RelatedTab>(firstWithWords ?? 'synonyms');
  const [mode, setMode] = useState<FilterMode>('any');
  const [letterDiff, setLetterDiff] = useState(2);
  const [syllables, setSyllables] = useState('2');
  const [expanded, setExpanded] = useState(false);

  if (!firstWithWords) return null;

  const filterable = tab !== 'homonyms';
  const matching = lists[tab].filter((w) => {
    if (!filterable || mode === 'any') return true;
    if (mode === 'letters') return Math.abs(w.letters - details.letters) <= letterDiff;
    if (!w.syllables) return false;
    return syllables === '5+' ? w.syllables >= 5 : w.syllables === Number(syllables);
  });
  const words = expanded ? matching : matching.slice(0, COLLAPSED_COUNT);

  return (
    <View style={styles.card}>
      <View style={styles.tabRow} accessibilityRole="tablist">
        {(Object.keys(lists) as RelatedTab[]).map((t) => {
          const active = t === tab;
          return (
            <Pressable
              key={t}
              onPress={() => { setTab(t); setExpanded(false); }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.tab, active && styles.tabActive]}>
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {capitalize(t)} · {lists[t].length}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {filterable && lists[tab].length > 0 && (
        <View style={styles.filters}>
          <View style={styles.segment}>
            {(['any', 'letters', 'syllables'] as FilterMode[]).map((m) => (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                accessibilityRole="button"
                accessibilityState={{ selected: m === mode }}
                style={[styles.segmentItem, m === mode && styles.segmentItemActive]}>
                <Text style={[styles.segmentText, m === mode && styles.segmentTextActive]}>
                  {m === 'any' ? 'All' : capitalize(m)}
                </Text>
              </Pressable>
            ))}
          </View>
          {mode === 'letters' && (
            <View style={styles.stepper}>
              <Text style={styles.filterLabel}>Difference in letters</Text>
              <Pressable
                onPress={() => setLetterDiff((n) => Math.max(0, n - 1))}
                accessibilityRole="button"
                accessibilityLabel="Fewer letters of difference"
                style={styles.stepButton}>
                <Text style={styles.stepText}>−</Text>
              </Pressable>
              <Text style={styles.stepValue}>± {letterDiff}</Text>
              <Pressable
                onPress={() => setLetterDiff((n) => Math.min(MAX_LETTER_DIFF, n + 1))}
                accessibilityRole="button"
                accessibilityLabel="More letters of difference"
                style={styles.stepButton}>
                <Text style={styles.stepText}>+</Text>
              </Pressable>
            </View>
          )}
          {mode === 'syllables' && (
            <View style={styles.stepper}>
              <Text style={styles.filterLabel}>Syllables</Text>
              {SYLLABLE_CHOICES.map((s) => (
                <Pressable
                  key={s}
                  onPress={() => setSyllables(s)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: s === syllables }}
                  style={[styles.sylButton, s === syllables && styles.sylButtonActive]}>
                  <Text style={[styles.sylText, s === syllables && styles.sylTextActive]}>{s}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}

      {tab === 'homonyms' && details.homonymsOf && (
        <Text style={styles.note}>
          No homonyms recorded for {query}, so these are homonyms of its root, {details.homonymsOf}.
        </Text>
      )}

      {tab === 'homonyms' ? (
        <View style={styles.homonymList}>
          {words.map((w, i) => (
            <Pressable key={`${w.word}-${i}`} onPress={() => onGoToWord(w.word)} style={styles.homonym}>
              <Text style={styles.relatedWord}>
                {w.word}
                {w.pos ? <Text style={styles.homonymPos}>  {w.pos}</Text> : null}
              </Text>
              {w.gloss && (
                <Text style={styles.homonymGloss} numberOfLines={2}>
                  {w.gloss}
                </Text>
              )}
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={styles.relatedWrap}>
          {words.map((w) => (
            <Pressable key={w.word} onPress={() => onGoToWord(w.word)} style={styles.related}>
              <Text style={styles.relatedWord}>{w.word}</Text>
              <Text style={styles.relatedMeta}>{relatedMeta(w, details.letters)}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {matching.length > COLLAPSED_COUNT && (
        <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>{expanded ? 'Show fewer' : `Show all ${matching.length}`}</Text>
        </Pressable>
      )}
      {matching.length === 0 && <Text style={styles.empty}>No {tab} match this filter.</Text>}
    </View>
  );
}

/** Wiktionary etymology, folded after a few lines. */
export function EtymologyCard({ etymology }: { etymology?: string }) {
  const [open, setOpen] = useState(false);
  if (!etymology) return null;
  const long = etymology.length > 280;
  return (
    <View style={styles.card}>
      <Text style={styles.label}>ETYMOLOGY</Text>
      <Text style={styles.body} numberOfLines={open || !long ? undefined : 4}>
        {etymology}
      </Text>
      {long && (
        <Pressable onPress={() => setOpen((v) => !v)} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>{open ? 'Show less' : 'Show more'}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: WordyColors.white,
    borderRadius: WordyRadii.lg,
    borderWidth: 1,
    borderColor: WordyColors.neutral[200],
    padding: 18,
    gap: 14,
    marginBottom: 20,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    color: WordyColors.neutral[500],
  },
  link: { fontSize: 14, fontWeight: '600', color: WordyColors.accent[600] },
  body: { fontSize: 15, lineHeight: 22, color: WordyColors.neutral[700] },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },

  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: WordyRadii.full, borderWidth: 1.5 },
  chipText: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },

  morphBox: {
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: WordyColors.accent[50],
  },
  morphRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  plus: { fontWeight: '700', color: WordyColors.neutral[400] },
  part: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: WordyRadii.sm },
  partText: { fontSize: 15, fontWeight: '700' },
  partRoot: { backgroundColor: WordyColors.primary[50] },
  partRootText: { color: WordyColors.primary[700] },
  partAffix: { backgroundColor: WordyColors.purple[100] },
  partAffixText: { color: '#7E22CE' },
  partWord: { backgroundColor: WordyColors.teal[50] },
  partWordText: { color: '#0F766E' },

  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  fact: { flexGrow: 1, flexBasis: 150, gap: 6 },
  factValue: { fontSize: 14, color: WordyColors.neutral[900] },
  factMuted: { color: WordyColors.neutral[500] },

  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tab: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: WordyRadii.full,
    borderWidth: 1.5,
    borderColor: WordyColors.neutral[200],
    backgroundColor: WordyColors.white,
  },
  tabActive: { borderColor: WordyColors.primary[400], backgroundColor: WordyColors.primary[50] },
  tabText: { fontSize: 14, fontWeight: '500', color: WordyColors.neutral[700] },
  tabTextActive: { fontWeight: '600', color: WordyColors.primary[700] },

  filters: { gap: 10 },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: WordyRadii.md,
    backgroundColor: WordyColors.neutral[100],
    alignSelf: 'flex-start',
  },
  segmentItem: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10 },
  segmentItemActive: { backgroundColor: WordyColors.white },
  segmentText: { fontSize: 13, color: WordyColors.neutral[500] },
  segmentTextActive: { fontWeight: '600', color: WordyColors.neutral[900] },
  stepper: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  filterLabel: { fontSize: 13, color: WordyColors.neutral[700], marginRight: 4 },
  stepButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: WordyRadii.md,
    borderWidth: 1.5,
    borderColor: WordyColors.neutral[200],
    backgroundColor: WordyColors.white,
  },
  stepText: { fontSize: 18, fontWeight: '600', color: WordyColors.neutral[700] },
  stepValue: { minWidth: 40, textAlign: 'center', fontSize: 14, fontWeight: '700', color: WordyColors.neutral[900] },
  sylButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: WordyRadii.md,
    borderWidth: 1.5,
    borderColor: WordyColors.neutral[200],
    backgroundColor: WordyColors.white,
  },
  sylButtonActive: { borderColor: WordyColors.primary[400], backgroundColor: WordyColors.primary[50] },
  sylText: { fontSize: 14, color: WordyColors.neutral[700] },
  sylTextActive: { fontWeight: '700', color: WordyColors.primary[700] },

  note: { fontSize: 13, color: WordyColors.neutral[500] },
  relatedWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  related: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: WordyRadii.full,
    borderWidth: 1,
    borderColor: WordyColors.neutral[200],
    backgroundColor: WordyColors.neutral[100],
  },
  relatedWord: { fontSize: 15, fontWeight: '600', color: WordyColors.neutral[900] },
  relatedMeta: { fontSize: 12, color: WordyColors.neutral[600] },
  homonymList: { gap: 2 },
  homonym: {
    gap: 2,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: WordyColors.neutral[100],
  },
  homonymPos: { fontSize: 12, fontWeight: '500', fontStyle: 'italic', color: WordyColors.neutral[500] },
  homonymGloss: { fontSize: 13, lineHeight: 19, color: WordyColors.neutral[600] },
  empty: { fontSize: 14, color: WordyColors.neutral[500], textAlign: 'center', paddingVertical: 12 },
});
