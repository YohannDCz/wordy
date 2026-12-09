/**
 * The design's three tag rows: Nature (Derived / Compound words / Phrasal
 * verbs), Category (Noun / Adjective / Verb / Adverb) and Level (Elevated /
 * Informal / Slang). One tag per row at most; tapping the selected tag clears it.
 */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { WordyColors, WordyRadii } from '@/constants/tokens';
import type { FamilyType, WordFamilyResult, WordLevel } from '@/data/api';

export type WordCategoryTag = 'noun' | 'adjective' | 'verb' | 'adverb';

export interface TagSelection {
  nature?: FamilyType;
  category?: WordCategoryTag;
  level?: WordLevel;
}

/** What a word must carry to be filtered by tags. */
export interface Taggable {
  nature?: FamilyType;
  /** Part(s) of speech: a looked-up word can be a noun and a verb. */
  pos?: string | string[];
  levels?: WordLevel[];
}

/** The tags of a looked-up word: its nature, every part of speech it has, its levels. */
export function taggableOf(data: WordFamilyResult): Taggable {
  return {
    nature: data.details?.nature,
    pos: [...new Set(data.definitions.map((d) => d.partOfSpeech.toLowerCase()))],
    levels: data.details?.levels ?? (data.category === 'slang' ? ['slang'] : []),
  };
}

type RowKey = keyof TagSelection;

// Colours from the design (tokens.ts taxonomy hues, text darkened for 4.5:1).
const TAGS: Record<RowKey, { value: string; label: string; bg: string; border: string; text: string; dot: string }[]> = {
  nature: [
    { value: 'derived', label: 'Derived', bg: '#FFF7ED', border: '#FDBA74', text: '#C2410C', dot: '#F97316' },
    { value: 'compound', label: 'Compound words', bg: '#F0FDFA', border: '#5EEAD4', text: '#0F766E', dot: '#14B8A6' },
    { value: 'phrasal', label: 'Phrasal verbs', bg: '#FFFBEB', border: '#FCD34D', text: '#B45309', dot: '#F59E0B' },
  ],
  category: [
    { value: 'noun', label: 'Noun', bg: '#DBEAFE', border: '#93C5FD', text: '#1D4ED8', dot: '#3B82F6' },
    { value: 'adjective', label: 'Adjective', bg: '#FAF5FF', border: '#D8B4FE', text: '#9333EA', dot: '#A855F7' },
    { value: 'verb', label: 'Verb', bg: '#F0FDF4', border: '#86EFAC', text: '#15803D', dot: '#22C55E' },
    { value: 'adverb', label: 'Adverb', bg: '#FFF1F2', border: '#FDA4AF', text: '#BE123C', dot: '#F43F5E' },
  ],
  level: [
    { value: 'elevated', label: 'Elevated', bg: '#FAF5FF', border: '#D8B4FE', text: '#9333EA', dot: '#A855F7' },
    { value: 'informal', label: 'Informal', bg: '#EFF6FF', border: '#93C5FD', text: '#2563EB', dot: '#3B82F6' },
    { value: 'slang', label: 'Slang', bg: '#FFF7ED', border: '#FDBA74', text: '#C2410C', dot: '#F97316' },
  ],
};

const ROWS: { key: RowKey; label: string }[] = [
  { key: 'nature', label: 'Nature' },
  { key: 'category', label: 'Category' },
  { key: 'level', label: 'Level' },
];

export function matchesTags(item: Taggable, selection: TagSelection): boolean {
  if (selection.nature && item.nature !== selection.nature) return false;
  if (selection.category) {
    const poses = Array.isArray(item.pos) ? item.pos : item.pos ? [item.pos] : [];
    if (!poses.some((p) => p.toLowerCase() === selection.category)) return false;
  }
  if (selection.level && !item.levels?.includes(selection.level)) return false;
  return true;
}

export const hasTags = (selection: TagSelection) =>
  Boolean(selection.nature || selection.category || selection.level);

/** "derived · adjective", or "all tags". */
export function describeTags(selection: TagSelection): string {
  const labels = ROWS.flatMap(({ key }) => {
    const tag = TAGS[key].find((t) => t.value === selection[key]);
    return tag ? [tag.label.toLowerCase()] : [];
  });
  return labels.length > 0 ? labels.join(' · ') : 'all tags';
}

export function TagFilters({
  value,
  onChange,
  wide,
}: {
  value: TagSelection;
  onChange: (next: TagSelection) => void;
  /** Desktop: rows wrap under a fixed label column. Narrow: each row scrolls sideways. */
  wide: boolean;
}) {
  return (
    <View style={styles.rows}>
      {ROWS.map(({ key, label }) => {
        const chips = TAGS[key].map((tag) => {
          const selected = value[key] === tag.value;
          return (
            <Pressable
              key={tag.value}
              onPress={() => onChange({ ...value, [key]: selected ? undefined : tag.value })}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${label}: ${tag.label}`}
              style={[
                styles.chip,
                selected
                  ? { backgroundColor: tag.bg, borderColor: tag.border }
                  : { backgroundColor: WordyColors.white, borderColor: WordyColors.neutral[200] },
              ]}>
              {selected ? (
                <Ionicons name="checkmark" size={14} color={tag.text} />
              ) : (
                <View style={[styles.dot, { backgroundColor: tag.dot }]} />
              )}
              <Text style={[styles.chipText, selected ? { color: tag.text, fontWeight: '600' } : null]}>
                {tag.label}
              </Text>
            </Pressable>
          );
        });
        return wide ? (
          <View key={key} style={styles.rowWide}>
            <Text style={styles.rowLabel}>{label.toUpperCase()}</Text>
            {chips}
          </View>
        ) : (
          <ScrollView
            key={key}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.rowNarrow}>
            <Text style={styles.rowLabel}>{label.toUpperCase()}</Text>
            {chips}
          </ScrollView>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 12 },
  rowWide: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  rowNarrow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowLabel: {
    width: 84,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 1,
    color: WordyColors.neutral[500],
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: WordyRadii.full,
    borderWidth: 1.5,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: 13, fontWeight: '500', color: WordyColors.neutral[700] },
});
