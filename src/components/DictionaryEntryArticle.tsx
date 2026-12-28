/**
 * The pages of the dictionaries that are not word pages:
 *
 *   Lexemes        the lemma, its parts of speech and its forms
 *   Phonemes       the word's sounds, stress, homophones and rhymes
 *   Acronyms /
 *   Abbreviations  what an abbreviation stands for, or a full form's abbreviations
 *
 * Words in them open in the same dictionary; "Open in English" links lead to
 * the English word page.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { WordyColors, WordyRadii, posColor, registerColor } from '@/constants/tokens';
import type {
  AbbreviationResult,
  DictionaryEntryResult,
  DictionaryId,
  LexemeForm,
  LexemeResult,
  PhonemeResult,
  SoundWord,
} from '@/data/dictionaries';
import { dictionaryInfo, isWordDictionary } from '@/data/dictionaries';
import { useDictionaryLookup } from '@/data/word-source';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { hoverStyle } from '@/lib/hover-style';
import { Chip } from './WordDetailsPanel';

export type OpenWord = (word: string, dictionary: DictionaryId) => void;

/** One lookup in a non-word dictionary; `data` is null when the dictionary can't be reached. */
export function useDictionaryEntry(
  dictionary: DictionaryId,
  word: string,
): { data: DictionaryEntryResult | null; loading: boolean } {
  const lookup = useDictionaryLookup();
  const key = `${dictionary}:${word}`;
  const [state, setState] = useState<{ key: string; data: DictionaryEntryResult | null }>({ key: '', data: null });
  useEffect(() => {
    let cancelled = false;
    if (!word || isWordDictionary(dictionary)) return; // nothing to look up here
    lookup(dictionary, word).then(
      (data) => !cancelled && setState({ key, data: data && 'kind' in data ? data : null }),
      () => !cancelled && setState({ key, data: null }),
    );
    return () => {
      cancelled = true;
    };
  }, [key, dictionary, word, lookup]);
  const loading = !!word && !isWordDictionary(dictionary) && state.key !== key;
  return { data: !loading && state.key === key ? state.data : null, loading };
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function SectionLabel({ children }: { children: string }) {
  return (
    <Text style={styles.label} accessibilityRole="header">
      {children.toUpperCase()}
    </Text>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionLabel>{label}</SectionLabel>
      {children}
    </View>
  );
}

function Heading({ title, subtitle }: { title: string; subtitle?: string }) {
  const wide = useWideLayout();
  return (
    <View style={styles.heading}>
      <Text style={[styles.title, wide && styles.titleWide]} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

/** A word chip that opens the word, with an optional detail after it. */
function WordChip({ word, meta, onPress }: { word: string; meta?: string; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={hoverStyle((hovered) => [styles.chip, hovered && onPress && styles.chipHover])}>
      <Text style={styles.chipWord}>{word}</Text>
      {meta ? <Text style={styles.chipMeta}>{meta}</Text> : null}
    </Pressable>
  );
}

function OpenInEnglish({ word, onOpen }: { word: string; onOpen: OpenWord }) {
  return (
    <Pressable onPress={() => onOpen(word, 'english')} accessibilityRole="link" hitSlop={8}>
      <Text style={styles.link}>
        Open “{word}” in the English dictionary <Ionicons name="arrow-forward" size={14} />
      </Text>
    </Pressable>
  );
}

function NotFound({ query, dictionary }: { query: string; dictionary: DictionaryId }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>No entry for “{query}”</Text>
      <Text style={styles.body}>
        The {dictionaryInfo(dictionary).label} dictionary has nothing under this spelling. Try one of:{' '}
        {dictionaryInfo(dictionary).examples.join(', ')}.
      </Text>
    </View>
  );
}

// ─── Lexemes ──────────────────────────────────────

const formLabel = (form: LexemeForm) => form.tags.join(' ');

function LexemeArticle({ data, onOpen }: { data: LexemeResult; onOpen: OpenWord }) {
  if (!data.found) return <NotFound query={data.query} dictionary="lexemes" />;
  const isForm = data.lemma.toLowerCase() !== data.query.toLowerCase();
  return (
    <View style={styles.article}>
      <Heading
        title={data.lemma}
        subtitle={isForm ? `“${data.query}” is a form of ${data.lemma}` : `Lexeme · ${data.forms.length + 1} forms`}
      />
      <View style={styles.chipsRow}>
        {data.entries.map((e) => (
          <Chip key={e.pos} label={capitalize(e.pos)} color={posColor(e.pos)} />
        ))}
      </View>

      <Section label={`Forms · ${data.forms.length + 1}`}>
        <View style={styles.formsGrid}>
          <View style={[styles.formCell, styles.formCellLemma]}>
            <Text style={styles.formWord}>{data.lemma}</Text>
            <Text style={styles.formTags}>lemma</Text>
          </View>
          {data.forms.map((f) => {
            const current = f.form.toLowerCase() === data.query.toLowerCase();
            return (
              <View key={f.form} style={[styles.formCell, current && styles.formCellCurrent]}>
                <Text style={styles.formWord}>{f.form}</Text>
                <Text style={styles.formTags}>{formLabel(f) || 'form'}</Text>
              </View>
            );
          })}
        </View>
        {data.forms.length === 0 && <Text style={styles.muted}>No inflected forms recorded.</Text>}
      </Section>

      {data.alternatives.length > 0 && (
        <Section label="Alternative spellings">
          <View style={styles.wrap}>
            {data.alternatives.map((f) => (
              <WordChip key={f.form} word={f.form} meta={formLabel(f)} />
            ))}
          </View>
        </Section>
      )}

      {data.formOf.length > 0 && (
        <Section label={`“${data.query}” is also a form of`}>
          <View style={styles.wrap}>
            {data.formOf.map((lemma) => (
              <WordChip key={lemma} word={lemma} onPress={() => onOpen(lemma, 'lexemes')} />
            ))}
          </View>
        </Section>
      )}

      <Section label="Meaning">
        {data.entries.map((e) => (
          <View key={e.pos} style={styles.meaning}>
            <Chip label={e.pos.toLowerCase()} color={posColor(e.pos)} />
            {e.gloss ? <Text style={styles.body}>{e.gloss}</Text> : null}
          </View>
        ))}
        <OpenInEnglish word={data.lemma} onOpen={onOpen} />
      </Section>
    </View>
  );
}

// ─── Phonemes ─────────────────────────────────────

/** "AY1" → stress 1 (primary); vowels carry a digit, consonants none. */
const stressOf = (phoneme: string) => (/[0-2]$/.test(phoneme) ? Number(phoneme.slice(-1)) : null);

const soundMeta = (w: SoundWord) => `${w.letters} letters${w.syllables ? ` · ${w.syllables} syl.` : ''}`;

function PhonemeArticle({ data, onOpen }: { data: PhonemeResult; onOpen: OpenWord }) {
  if (!data.found || !data.phonemes) return <NotFound query={data.query} dictionary="phonemes" />;
  const phonemes = data.phonemes.split(/\s+/);
  const rhymeStart = phonemes.length - (data.rhyme?.split(/\s+/).length ?? 0);
  return (
    <View style={styles.article}>
      <Heading
        title={data.word}
        subtitle={[data.ipa, data.respelling].filter(Boolean).join('  ·  ')}
      />

      <Section label={`Phonemes · ${phonemes.length}`}>
        <View style={styles.wrap} accessibilityLabel={`Phonemes: ${data.phonemes}`}>
          {phonemes.map((p, i) => {
            const stress = stressOf(p);
            return (
              <View
                key={i}
                style={[
                  styles.phoneme,
                  stress === 1 && styles.phonemePrimary,
                  stress === 2 && styles.phonemeSecondary,
                  stress === 0 && styles.phonemeVowel,
                  i >= rhymeStart && styles.phonemeRhyme,
                ]}>
                <Text style={[styles.phonemeText, stress === 1 && styles.phonemeTextPrimary]}>{p.replace(/[0-2]$/, '')}</Text>
                {stress !== null && <Text style={styles.phonemeStress}>{['unstressed', 'stress', '2nd stress'][stress]}</Text>}
              </View>
            );
          })}
        </View>
        <Text style={styles.muted}>CMU Pronouncing Dictionary (ARPAbet). Underlined: the part that rhymes.</Text>
      </Section>

      <View style={styles.facts}>
        <Fact label="Syllables" value={data.syllables ? String(data.syllables) : '—'} />
        <Fact label="Letters" value={String(data.letters)} />
        <Fact label="Sounds" value={String(phonemes.length)} />
      </View>

      <Section label={`Homophones · ${data.homophones.length}`}>
        {data.homophones.length > 0 ? (
          <View style={styles.wrap}>
            {data.homophones.map((w) => (
              <WordChip key={w.word} word={w.word} meta={soundMeta(w)} onPress={() => onOpen(w.word, 'phonemes')} />
            ))}
          </View>
        ) : (
          <Text style={styles.muted}>No other spelling sounds exactly like “{data.word}”.</Text>
        )}
      </Section>

      <Section label={`Rhymes · ${data.rhymes.length}`}>
        {data.rhymes.length > 0 ? (
          <View style={styles.wrap}>
            {data.rhymes.map((w) => (
              <WordChip key={w.word} word={w.word} meta={soundMeta(w)} onPress={() => onOpen(w.word, 'phonemes')} />
            ))}
          </View>
        ) : (
          <Text style={styles.muted}>No rhymes recorded.</Text>
        )}
      </Section>

      <OpenInEnglish word={data.word} onOpen={onOpen} />
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <SectionLabel>{label}</SectionLabel>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

// ─── Acronyms and abbreviations ───────────────────

function AbbreviationArticle({
  data,
  dictionary,
  onOpen,
}: {
  data: AbbreviationResult;
  dictionary: DictionaryId;
  onOpen: OpenWord;
}) {
  if (data.meanings.length === 0) {
    return (
      <View style={styles.article}>
        <NotFound query={data.query} dictionary={dictionary} />
        {data.nearby.length > 0 && <Nearby data={data} dictionary={dictionary} onOpen={onOpen} />}
      </View>
    );
  }
  const title = data.reverse ? data.query : data.meanings[0].abbr;
  const subtitle = data.reverse
    ? `${data.meanings.length} abbreviation${data.meanings.length === 1 ? '' : 's'}`
    : `${data.meanings.length} meaning${data.meanings.length === 1 ? '' : 's'}${data.medicalOnly ? ' in medicine' : ''}`;
  return (
    <View style={styles.article}>
      <Heading title={title} subtitle={subtitle} />
      <Section label={data.reverse ? 'Written as' : 'Stands for'}>
        {data.meanings.map((m, i) => (
          <View key={`${m.abbr}-${i}`} style={styles.meaningRow}>
            <View style={styles.meaningHeader}>
              <Text style={styles.index}>{i + 1}</Text>
              {data.reverse && <Text style={styles.abbr}>{m.abbr}</Text>}
              <Chip label={m.type} color={registerColor('default')} />
              {m.medical && <Chip label="medical" color={registerColor('informal')} />}
            </View>
            <Text style={styles.body}>{m.expansion}</Text>
            {m.target && !data.reverse && (
              <Pressable onPress={() => onOpen(m.target!, 'english')} accessibilityRole="link" hitSlop={6}>
                <Text style={styles.link}>
                  {m.target} <Ionicons name="arrow-forward" size={13} />
                </Text>
              </Pressable>
            )}
          </View>
        ))}
      </Section>
      {data.nearby.length > 0 && <Nearby data={data} dictionary={dictionary} onOpen={onOpen} />}
    </View>
  );
}

function Nearby({ data, dictionary, onOpen }: { data: AbbreviationResult; dictionary: DictionaryId; onOpen: OpenWord }) {
  return (
    <Section label="Starting the same way">
      <View style={styles.wrap}>
        {data.nearby.map((abbr) => (
          <WordChip key={abbr} word={abbr} onPress={() => onOpen(abbr, dictionary)} />
        ))}
      </View>
    </Section>
  );
}

// ─── Entry ────────────────────────────────────────

export function DictionaryEntryArticle({
  dictionary,
  data,
  onOpen,
}: {
  dictionary: DictionaryId;
  data: DictionaryEntryResult;
  onOpen: OpenWord;
}) {
  switch (data.kind) {
    case 'lexemes':
      return <LexemeArticle data={data} onOpen={onOpen} />;
    case 'phonemes':
      return <PhonemeArticle data={data} onOpen={onOpen} />;
    default:
      return <AbbreviationArticle data={data} dictionary={dictionary} onOpen={onOpen} />;
  }
}

/** When a dictionary can't be reached (no offline database, local dev server without the API). */
export function DictionaryUnavailable({ dictionary }: { dictionary: DictionaryId }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>The {dictionaryInfo(dictionary).label} dictionary is unavailable</Text>
      <Text style={styles.body}>
        It reads the offline dictionary, which this version of the app can’t reach right now. Check the connection and try
        again.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  article: { gap: 22 },
  heading: { gap: 6 },
  title: { fontSize: 32, fontWeight: '700', letterSpacing: -0.5, color: WordyColors.neutral[900] },
  titleWide: { fontSize: 36, lineHeight: 44 },
  subtitle: { fontSize: 16, color: WordyColors.neutral[600] },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -8 },
  section: { gap: 10 },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 1, color: WordyColors.neutral[500] },
  body: { fontSize: 15, lineHeight: 22, color: WordyColors.neutral[700] },
  muted: { fontSize: 13, color: WordyColors.neutral[500] },
  link: { fontSize: 14, fontWeight: '600', color: WordyColors.accent[600] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  chip: {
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
  chipHover: { borderColor: WordyColors.primary[300], backgroundColor: WordyColors.white },
  chipWord: { fontSize: 15, fontWeight: '600', color: WordyColors.neutral[900] },
  chipMeta: { fontSize: 12, color: WordyColors.neutral[600] },

  formsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  formCell: {
    flexGrow: 1,
    flexBasis: 150,
    maxWidth: 260,
    gap: 2,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: WordyRadii.md,
    borderWidth: 1,
    borderColor: WordyColors.neutral[200],
    backgroundColor: WordyColors.white,
  },
  formCellLemma: { backgroundColor: WordyColors.accent[50], borderColor: WordyColors.accent[50] },
  formCellCurrent: { borderColor: WordyColors.primary[400], backgroundColor: WordyColors.primary[50] },
  formWord: { fontSize: 16, fontWeight: '700', color: WordyColors.neutral[900] },
  formTags: { fontSize: 12, color: WordyColors.neutral[500] },

  meaning: { gap: 6, alignItems: 'flex-start' },
  meaningRow: {
    gap: 6,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: WordyColors.neutral[100],
  },
  meaningHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  index: { minWidth: 18, fontSize: 14, fontWeight: '700', color: WordyColors.neutral[300] },
  abbr: { fontSize: 16, fontWeight: '700', color: WordyColors.neutral[900] },

  phoneme: {
    alignItems: 'center',
    minWidth: 52,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: WordyRadii.md,
    borderWidth: 1.5,
    borderColor: WordyColors.neutral[200],
    backgroundColor: WordyColors.white,
  },
  phonemeVowel: { backgroundColor: WordyColors.neutral[50] },
  phonemePrimary: { borderColor: WordyColors.primary[400], backgroundColor: WordyColors.primary[50] },
  phonemeSecondary: { borderColor: WordyColors.primary[200], backgroundColor: WordyColors.primary[50] },
  phonemeRhyme: { borderBottomWidth: 4 },
  phonemeText: { fontSize: 18, fontWeight: '700', color: WordyColors.neutral[900] },
  phonemeTextPrimary: { color: WordyColors.primary[700] },
  phonemeStress: { fontSize: 10, color: WordyColors.neutral[500] },

  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: WordyColors.neutral[100],
  },
  fact: { flexGrow: 1, flexBasis: 120, gap: 6 },
  factValue: { fontSize: 16, color: WordyColors.neutral[900] },

  empty: { gap: 8, paddingVertical: 12 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: WordyColors.neutral[900] },
});
