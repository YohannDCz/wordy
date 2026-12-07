# Offline English dictionary

Wordy can work from a local SQLite dictionary instead of calling the
dictionary APIs for every lookup. `scripts/build-dictionary.py` builds it from
two open sources.

| Source | What it gives | Licence |
|---|---|---|
| [Wiktionary](https://en.wiktionary.org), extracted by [wiktextract](https://github.com/tatuylonen/wiktextract) and published at [kaikki.org](https://kaikki.org/dictionary/English/) | Definitions, examples, part of speech, register tags, IPA, audio, etymology, synonyms, antonyms, derived and related words, hyphenation | CC BY-SA 4.0 |
| [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) | Phonemes and syllable counts for ~135,000 words | BSD-style |

**Attribution required:** the app must credit Wiktionary (for example in an
About screen), and the database itself, if redistributed, stays under
CC BY-SA 4.0.

## Build it

```bash
mkdir -p dictionary-src
curl -L -o dictionary-src/kaikki-en.jsonl.gz https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz
curl -L -o dictionary-src/cmudict.dict https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict
python3 scripts/build-dictionary.py dictionary-src/kaikki-en.jsonl.gz dictionary-src/cmudict.dict wordy-en-full.sqlite
python3 scripts/build-dictionary.py dictionary-src/kaikki-en.jsonl.gz dictionary-src/cmudict.dict wordy-en-compact.sqlite --compact
```

The Wiktionary download is about 530 MB. Each build takes a few minutes and
needs only Python 3.

| Version | Entries | Definitions | Size | Contents |
|---|---|---|---|---|
| **full** | 657,062 | 856,481 | ~350 MB | Every English entry except proper nouns |
| **compact** (`--compact`) | 68,837 | 180,900 | ~77 MB (17 MB as `.xz`) | Single words found in the CMU dictionary (a proxy for common English) plus phrasal verbs; at most 40 relations of each kind per entry; no reverse index on `relations.target` |

The compact version is committed, compressed, at
`data/dictionary/wordy-en-compact.sqlite.xz` (see `data/dictionary/README.md`).
The full version is too large for GitHub and has to be rebuilt.

## Schema

| Table | One row per | Main columns |
|---|---|---|
| `entries` | word + part of speech + etymology | `word`, `pos`, `etym_n`, `etymology`, `ipa_us`, `ipa_uk`, `audio_url`, `letters`, `syllables`, `phonemes`, `hyphenation`, `is_abbrev`, `word_count` |
| `senses` | definition | `entry_id`, `n`, `gloss`, `tags`, `topics`, `examples` (JSON array) |
| `relations` | link to another word | `entry_id`, `kind` (`synonym`, `antonym`, `derived`, `related`, `hypernym`, `hyponym`), `target` |
| `forms` | inflected or alternative spelling | `form`, `lemma`, `kind` (`inflection`, `alternative`, `abbreviation`), `tags` |
| `meta` | build fact | `source`, `license`, `variant`, `built_at`, counts |

## How it maps to Wordy's features

| Feature (`CLAUDE.md`) | Where it comes from |
|---|---|
| Derived words, compound words | `relations` with `kind = 'derived'`; one word = derived, several words or a hyphen = compound |
| Phrasal verbs | `entries` with `pos = 'verb'` and `word_count > 1` (e.g. `give up`) |
| Noun, adjective, verb, adverb | `entries.pos` |
| Elevated, informal, slang | `senses.tags` contains `formal`/`literary`, `informal`/`colloquial`, `slang` |
| Synonyms, antonyms | `relations` with `kind = 'synonym'` / `'antonym'` |
| Homonyms | several `entries` rows with the same `word` and a different `etym_n` |
| Root, etymology | `entries.etymology` |
| Abbreviation | `entries.is_abbrev`, and `forms` with `kind = 'abbreviation'` |
| Phonetics, pronunciation | `ipa_us`, `ipa_uk`, `phonemes`, `audio_url` (MP3 on upload.wikimedia.org) |
| Definitions, examples | `senses.gloss`, `senses.examples` |
| Filter by letters / syllables | `entries.letters`, `entries.syllables` (indexed) |

## Example queries

```sql
-- Everything about one word
SELECT * FROM entries WHERE word = 'bold' COLLATE NOCASE;
SELECT gloss, tags, examples FROM senses WHERE entry_id = ? ORDER BY n;

-- Word family: derived words and phrasal verbs
SELECT DISTINCT target FROM relations r JOIN entries e ON e.id = r.entry_id
WHERE e.word = 'give' AND r.kind = 'derived';

-- Slang senses
SELECT e.word, s.gloss FROM senses s JOIN entries e ON e.id = s.entry_id
WHERE ' ' || s.tags || ' ' LIKE '% slang %' LIMIT 20;

-- 5-letter, 2-syllable adjectives
SELECT DISTINCT word FROM entries WHERE letters = 5 AND syllables = 2 AND pos = 'adjective';

-- Find the lemma of an inflected form
SELECT lemma FROM forms WHERE form = 'ran' AND kind = 'inflection';
```
