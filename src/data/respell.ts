/**
 * Plain-English respelling ("un-BRAY-kuh-bul") from CMU dictionary phonemes
 * ("AH0 N B R EY1 K AH0 B AH0 L"), as the word page design shows it.
 *
 * Phonemes are split into syllables by the maximal-onset rule (each vowel
 * takes as many preceding consonants as can start an English syllable), a
 * stressed short vowel keeps one consonant ("SIT-ee", not "SI-tee"), and the
 * syllable with primary stress is written in capitals.
 */

const CONSONANTS: Record<string, string> = {
  B: 'b', CH: 'ch', D: 'd', DH: 'th', F: 'f', G: 'g', HH: 'h', JH: 'j', K: 'k', L: 'l',
  M: 'm', N: 'n', NG: 'ng', P: 'p', R: 'r', S: 's', SH: 'sh', T: 't', TH: 'th', V: 'v',
  W: 'w', Y: 'y', Z: 'z', ZH: 'zh',
};

// Spelling of each vowel in an open syllable (ends in the vowel) and a closed one.
const VOWELS: Record<string, [open: string, closed: string]> = {
  AA: ['ah', 'ah'], AE: ['a', 'a'], AH: ['uh', 'u'], AO: ['aw', 'aw'], AW: ['ow', 'ow'],
  AY: ['y', 'y'], EH: ['eh', 'e'], ER: ['ur', 'ur'], EY: ['ay', 'ay'], IH: ['ih', 'i'],
  IY: ['ee', 'ee'], OW: ['oh', 'oh'], OY: ['oy', 'oy'], UH: ['uu', 'uu'], UW: ['oo', 'oo'],
};

const SHORT_VOWELS = new Set(['AE', 'EH', 'IH', 'UH', 'AH']);

const ONSETS = new Set([
  'P R', 'P L', 'B R', 'B L', 'T R', 'D R', 'K R', 'K L', 'G R', 'G L', 'F R', 'F L',
  'TH R', 'SH R', 'S P', 'S T', 'S K', 'S M', 'S N', 'S L', 'S W', 'S F', 'T W', 'D W',
  'K W', 'G W', 'TH W', 'P Y', 'B Y', 'F Y', 'K Y', 'M Y', 'HH Y', 'V Y',
  'S P R', 'S P L', 'S T R', 'S K R', 'S K W', 'S K L', 'S P Y', 'S K Y',
]);

const isLegalOnset = (cluster: string[]) =>
  cluster.length === 0 ||
  (cluster.length === 1 ? cluster[0] !== 'NG' : ONSETS.has(cluster.join(' ')));

interface Syllable {
  onset: string[];
  vowel: string;
  stress: number;
  coda: string[];
}

export function respell(phonemes: string | null | undefined): string | undefined {
  if (!phonemes) return undefined;
  const tokens = phonemes.trim().split(/\s+/);
  const syllables: Syllable[] = [];
  let pending: string[] = []; // consonants since the last vowel

  for (const token of tokens) {
    const match = /^([A-Z]+)([012])$/.exec(token);
    if (!match) {
      if (!(token in CONSONANTS)) return undefined; // not CMU phonemes
      pending.push(token);
      continue;
    }
    const [, vowel, stress] = match;
    if (!(vowel in VOWELS)) return undefined;
    const previous = syllables[syllables.length - 1];
    let split = 0; // pending[0..split) closes the previous syllable, the rest opens this one
    if (previous) {
      split = pending.length;
      while (split > 0 && isLegalOnset(pending.slice(split - 1))) split--;
      if (split === 0 && pending.length > 0 && previous.stress === 1 && SHORT_VOWELS.has(previous.vowel)) {
        split = 1;
      }
      previous.coda.push(...pending.slice(0, split));
    }
    syllables.push({ onset: pending.slice(split), vowel, stress: Number(stress), coda: [] });
    pending = [];
  }
  if (syllables.length === 0) return undefined;
  syllables[syllables.length - 1].coda.push(...pending);

  return syllables
    .map(({ onset, vowel, stress, coda }) => {
      const [open, closed] = VOWELS[vowel];
      let nucleus = coda.length > 0 ? closed : open;
      if (vowel === 'AY' && onset.length === 0) nucleus = 'eye';
      const text = [...onset.map((c) => CONSONANTS[c]), nucleus, ...coda.map((c) => CONSONANTS[c])].join('');
      return stress === 1 ? text.toUpperCase() : text;
    })
    .join('-');
}
