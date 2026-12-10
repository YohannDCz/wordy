/**
 * Controls for "Filter related words": Letters / Syllables, then a
 * letter-difference range (at most N letters to change, add or remove; the
 * last value lets every word through) or syllable buttons. The `sidebar` variant follows
 * the desktop design (full-width segments, a range slider on web); the
 * `inline` variant sits inside the word page's related-words card.
 */
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { WordyColors, WordyRadii } from '@/constants/tokens';
import {
  MAX_LETTER_DIFF,
  SYLLABLE_CHOICES,
  type FilterMode,
  useRelatedFilters,
} from '@/data/related-filters';

const MODES: { mode: FilterMode; label: string }[] = [
  { mode: 'letters', label: 'Letters' },
  { mode: 'syllables', label: 'Syllables' },
];

/** "≤ 4", or "any" at the slider's end. */
const diffLabel = (n: number) => (n >= MAX_LETTER_DIFF ? 'any' : `≤ ${n}`);
const diffA11y = (n: number) =>
  n >= MAX_LETTER_DIFF ? 'any number of letters' : `at most ${n} letter${n === 1 ? '' : 's'}`;

function LetterRange({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  // A real <input type="range"> on web, as in the design.
  return React.createElement('input', {
    type: 'range',
    min: 0,
    max: MAX_LETTER_DIFF,
    value,
    'aria-label': 'Letters of difference',
    'aria-valuetext': diffA11y(value),
    onChange: (e: { target: { value: string } }) => onChange(Number(e.target.value)),
    style: { width: '100%', margin: 0, accentColor: WordyColors.primary[600], cursor: 'pointer' },
  });
}

function LetterStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <View style={styles.stepper}>
      <Pressable
        onPress={() => onChange(value - 1)}
        accessibilityRole="button"
        accessibilityLabel="Fewer letters of difference"
        style={styles.square}>
        <Text style={styles.stepText}>−</Text>
      </Pressable>
      <Text style={styles.stepValue} accessibilityLabel={diffA11y(value)}>
        {diffLabel(value)}
      </Text>
      <Pressable
        onPress={() => onChange(value + 1)}
        accessibilityRole="button"
        accessibilityLabel="More letters of difference"
        style={styles.square}>
        <Text style={styles.stepText}>+</Text>
      </Pressable>
    </View>
  );
}

export function RelatedFilterControls({ variant }: { variant: 'sidebar' | 'inline' }) {
  const { mode, letterDiff, syllables, setMode, setLetterDiff, setSyllables } = useRelatedFilters();
  const sidebar = variant === 'sidebar';

  return (
    <View style={styles.container}>
      <View style={[styles.segment, sidebar && styles.segmentFull]} accessibilityRole="radiogroup">
        {MODES.map(({ mode: m, label }) => {
          const active = m === mode;
          return (
            <Pressable
              key={m}
              onPress={() => setMode(m)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              style={[styles.segmentItem, sidebar && styles.segmentItemFull, active && styles.segmentItemActive]}>
              <Text style={[styles.segmentText, sidebar && styles.segmentTextFull, active && styles.segmentTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {mode === 'letters' &&
        (sidebar && Platform.OS === 'web' ? (
          <View style={styles.rangeBlock}>
            <View style={styles.rangeLabelRow}>
              <Text style={styles.label}>Letters of difference</Text>
              <Text style={styles.rangeValue}>{diffLabel(letterDiff)}</Text>
            </View>
            <LetterRange value={letterDiff} onChange={setLetterDiff} />
            <Text style={styles.hint}>Letters to change, add or remove (accents ignored).</Text>
          </View>
        ) : (
          <View style={styles.row}>
            <Text style={styles.label}>Letters of difference</Text>
            <LetterStepper value={letterDiff} onChange={setLetterDiff} />
          </View>
        ))}

      {mode === 'syllables' && (
        <View style={sidebar ? styles.rangeBlock : styles.row}>
          <Text style={styles.label}>{sidebar ? 'Number of syllables' : 'Syllables'}</Text>
          <View style={styles.sylRow}>
            {SYLLABLE_CHOICES.map((s) => {
              const active = s === syllables;
              return (
                <Pressable
                  key={s}
                  onPress={() => setSyllables(s)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={s === '1' ? '1 syllable' : `${s} syllables`}
                  style={[styles.square, active && styles.squareActive]}>
                  <Text style={[styles.sylText, active && styles.sylTextActive]}>{s}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  hint: { fontSize: 12, lineHeight: 16, color: WordyColors.neutral[500] },
  segment: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    padding: 4,
    borderRadius: WordyRadii.md,
    backgroundColor: WordyColors.neutral[100],
  },
  segmentFull: { alignSelf: 'stretch' },
  segmentItem: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10 },
  segmentItemFull: { flex: 1, minHeight: 40, alignItems: 'center', paddingHorizontal: 4 },
  segmentItemActive: {
    backgroundColor: WordyColors.white,
    shadowColor: WordyColors.black,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  segmentText: { fontSize: 13, color: WordyColors.neutral[500] },
  segmentTextFull: { fontSize: 14 },
  segmentTextActive: { fontWeight: '600', color: WordyColors.neutral[900] },

  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  label: { fontSize: 13, color: WordyColors.neutral[700] },
  rangeBlock: { gap: 8 },
  rangeLabelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  rangeValue: { fontSize: 13, fontWeight: '700', color: WordyColors.neutral[900] },

  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepText: { fontSize: 18, fontWeight: '600', color: WordyColors.neutral[700] },
  stepValue: { minWidth: 40, textAlign: 'center', fontSize: 14, fontWeight: '700', color: WordyColors.neutral[900] },

  sylRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  square: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: WordyRadii.md,
    borderWidth: 1.5,
    borderColor: WordyColors.neutral[200],
    backgroundColor: WordyColors.white,
  },
  squareActive: { borderColor: WordyColors.primary[400], backgroundColor: WordyColors.primary[50] },
  sylText: { fontSize: 14, color: WordyColors.neutral[700] },
  sylTextActive: { fontWeight: '700', color: WordyColors.primary[700] },
});
