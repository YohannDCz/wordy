# Wordy English dictionary data

`wordy-en-compact.sqlite.br` is the compact offline English dictionary built by
`scripts/build-dictionary.py --compact`, compressed with Brotli (22 MB). It
holds 84,618 entries, 203,444 definitions, 702,888 word relations and 30,577
abbreviations, and takes 95 MB once decompressed.

`npm install` unpacks it automatically to `assets/dictionary/wordy-en.db`,
which the iOS and Android apps bundle. To unpack it by hand:

```bash
node scripts/prepare-dictionary.js
```

The full version (657,062 entries, about 394 MB) is too large for the
repository; rebuild it with the steps in `docs/DICTIONARY.md`.

## Licences

- Definitions, examples, etymologies, pronunciations, word formation, word
  relations and abbreviations come from [Wiktionary](https://en.wiktionary.org)
  (via [kaikki.org](https://kaikki.org)) and are licensed under
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
  This database is therefore also distributed under CC BY-SA 4.0, and the app
  must credit Wiktionary.
- Phonemes and syllable counts come from the CMU Pronouncing Dictionary,
  Copyright (C) 1993-2015 Carnegie Mellon University; see `LICENSE-cmudict`.
