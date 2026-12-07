# Wordy English dictionary data

`wordy-en-compact.sqlite.xz` is the compact offline English dictionary built by
`scripts/build-dictionary.py --compact` (68,837 entries, 180,900 definitions,
77 MB once decompressed). Decompress it with:

```bash
xz -dk data/dictionary/wordy-en-compact.sqlite.xz
```

The full version (657,062 entries, about 350 MB) is too large for the
repository; rebuild it with the steps in `docs/DICTIONARY.md`.

## Licences

- Definitions, examples, etymologies, pronunciations and word relations come
  from [Wiktionary](https://en.wiktionary.org) (via [kaikki.org](https://kaikki.org))
  and are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
  This database is therefore also distributed under CC BY-SA 4.0, and the app
  must credit Wiktionary.
- Phonemes and syllable counts come from the CMU Pronouncing Dictionary,
  Copyright (C) 1993-2015 Carnegie Mellon University; see `LICENSE-cmudict`.
