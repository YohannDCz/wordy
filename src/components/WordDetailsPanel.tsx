/**
 * The word page parts from the design that go beyond definitions and family:
 * root & morphology, abbreviation / pronunciation / length, the Synonyms ·
 * Antonyms · Homonyms tabs (filtered by the shared related-word filters), and
 * the etymology. Fed by `WordFamilyResult.details`, which only the offline
 * dictionary provides.
 */
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { WordyColors, WordyRadii } from '@/constants/tokens';
import type { RelatedWord, WordDetails } from '@/data/api';
import { byLetterDifference, letterDifference, matchesRelatedFilters, useRelatedFilters } from '@/data/related-filters';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { RelatedFilterControls } from './RelatedFilterControls';
import { describeMorphology } from '@/data/morphology-gloss';
import { Card, useFlatCards } from './Card';

export const NATURE_LABELS: Record<string, string> = {
  derived: 'Derived',
  compound: 'Compound word',
  phrasal: 'Phrasal verb',
};

const isAffix = (part: string) => /^-|-$|-\s|\s-/.test(part);
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function Chip({ label, color }: { label: string; color: { bg: string; text: string; border: string } }) {
  return (
    <View style={[styles.chip, { backgroundColor: color.bg, borderColor: color.border }]}>
      <Text style={[styles.chipText, { color: color.text }]}>{label}</Text>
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
  const flat = useFlatCards();
  const parts = details.morphology ?? [];
  const gloss = describeMorphology(parts, details.nature);
  const showRoot = root.toLowerCase() !== query.toLowerCase();
  const pronunciation = details.respelling ?? details.enpr;
  const length = [
    plural(details.letters, 'letter'),
    details.syllables ? plural(details.syllables, 'syllable') : undefined,
  ].filter(Boolean).join(' · ');

  return (
    <Card style={flat && styles.morphologyFlat}>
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
          {gloss.length > 0 && (
            <Text style={styles.gloss}>
              {gloss.map((run, i) => (
                <Text key={i} style={run.strong && styles.glossStrong}>
                  {run.text}
                </Text>
              ))}
            </Text>
          )}
        </View>
      )}

      <View style={[styles.facts, flat && styles.factsFlat]}>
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
    </Card>
  );
}

type RelatedTab = 'synonyms' | 'antonyms' | 'homonyms';
const COLLAPSED_COUNT = 12;

/** "6 letters (4 diff.) · 2 syl.": the length, and how many letters differ from the looked-up word. */
export function relatedMeta(word: RelatedWord, baseWord: string): string {
  const diff = letterDifference(word.word, baseWord);
  const syllables = word.syllables ? ` · ${word.syllables} syl.` : '';
  return `${plural(word.letters, 'letter')} (${diff} diff.)${syllables}`;
}

/** "4/15" when the filter hides some words, else "15". */
const countLabel = (shown: number, total: number) => (shown < total ? `${shown}/${total}` : `${total}`);

const SHORT_GLOSS_WORDS = 6;

/**
 * A homonym's first definition cut to a few words, like the design's
 * "a device for slowing": lowercase, up to the first comma or bracket.
 */
export function shortGloss(gloss: string): string {
  const clause = gloss.split(/[,;:(.]/)[0].trim();
  const words = clause.split(/\s+/).filter(Boolean);
  const short = words.slice(0, SHORT_GLOSS_WORDS).join(' ') + (words.length > SHORT_GLOSS_WORDS ? '…' : '');
  // "A device…" → "a device…", but keep acronyms such as "DNA".
  return /^[A-Z](?![A-Z])/.test(short) ? short.charAt(0).toLowerCase() + short.slice(1) : short;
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
  const filters = useRelatedFilters();
  const wide = useWideLayout(); // the desktop sidebar holds the filter controls
  const [expanded, setExpanded] = useState(false);

  if (!firstWithWords) return null;

  // Synonyms and antonyms follow the letters / syllables filter; homonyms are all shown.
  const matchingOf = (t: RelatedTab) =>
    t === 'homonyms'
      ? lists[t]
      : byLetterDifference(lists[t].filter((w) => matchesRelatedFilters(w, query, filters)), query);
  const filterable = tab !== 'homonyms';
  const matching = matchingOf(tab);
  const words = expanded ? matching : matching.slice(0, COLLAPSED_COUNT);

  return (
    <Card>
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
                {capitalize(t)} · {countLabel(matchingOf(t).length, lists[t].length)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {filterable && !wide && lists[tab].length > 0 && <RelatedFilterControls variant="inline" />}

      {tab === 'homonyms' && details.homonymsOf && (
        <Text style={styles.note}>
          No homonyms recorded for {query}, so these are homonyms of its root, {details.homonymsOf}.
        </Text>
      )}

      <View style={styles.relatedWrap}>
        {tab === 'homonyms'
          ? words.map((w, n) => (
              <Pressable
                key={`${w.word}-${n}`}
                onPress={() => onGoToWord(w.word)}
                accessibilityLabel={[w.word, w.pos, w.gloss].filter(Boolean).join(', ')}
                style={styles.related}>
                <Text style={styles.relatedWord}>
                  {w.word}
                  {w.pos ? ` (${w.pos.toLowerCase()})` : ''}
                </Text>
                {w.gloss ? <Text style={styles.relatedMeta}>{shortGloss(w.gloss)}</Text> : null}
              </Pressable>
            ))
          : words.map((w) => (
              <Pressable key={w.word} onPress={() => onGoToWord(w.word)} style={styles.related}>
                <Text style={styles.relatedWord}>{w.word}</Text>
                <Text style={styles.relatedMeta}>{relatedMeta(w, query)}</Text>
              </Pressable>
            ))}
      </View>
      {matching.length > COLLAPSED_COUNT && (
        <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>{expanded ? 'Show fewer' : `Show all ${matching.length}`}</Text>
        </Pressable>
      )}
      {matching.length === 0 && (
        <Text style={styles.empty}>
          No {tab} match {wide ? 'the related-word filter in the sidebar' : 'this filter'}.
        </Text>
      )}
    </Card>
  );
}

/** Wiktionary etymology, folded after a few lines. */
export function EtymologyCard({ etymology }: { etymology?: string }) {
  const [open, setOpen] = useState(false);
  if (!etymology) return null;
  const long = etymology.length > 280;
  return (
    <Card>
      <Text style={styles.label}>ETYMOLOGY</Text>
      <Text style={styles.body} numberOfLines={open || !long ? undefined : 4}>
        {etymology}
      </Text>
      {long && (
        <Pressable onPress={() => setOpen((v) => !v)} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>{open ? 'Show less' : 'Show more'}</Text>
        </Pressable>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    color: WordyColors.neutral[500],
  },
  link: { fontSize: 14, fontWeight: '600', color: WordyColors.accent[600] },
  body: { fontSize: 15, lineHeight: 22, color: WordyColors.neutral[700] },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },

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

  gloss: { fontSize: 14, lineHeight: 20, color: WordyColors.neutral[700] },
  glossStrong: { fontWeight: '700' },
  morphologyFlat: { gap: 20 },

  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  factsFlat: { paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: WordyColors.neutral[100] },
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

  note: { fontSize: 13, color: WordyColors.neutral[500] },
  relatedWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  related: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    maxWidth: '100%',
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
  empty: { fontSize: 14, color: WordyColors.neutral[500], textAlign: 'center', paddingVertical: 12 },
});
