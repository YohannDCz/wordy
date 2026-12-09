# Offline English dictionary

Wordy looks words up in an SQLite dictionary instead of calling the
dictionary APIs. `scripts/build-dictionary.py` builds it from two open
sources. iOS and Android bundle the database with the app. A 95 MB database is
too heavy to ship to every browser, so on the web the same lookups run on the
server, in the `api/lookup.ts` Vercel function.

| Source | What it gives | Licence |
|---|---|---|
| [Wiktionary](https://en.wiktionary.org), extracted by [wiktextract](https://github.com/tatuylonen/wiktextract) and published at [kaikki.org](https://kaikki.org/dictionary/English/) | Definitions, examples, part of speech, register tags, IPA, audio, etymology, word formation, synonyms, antonyms, homophones, derived words, abbreviations, hyphenation | CC BY-SA 4.0 |
| [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) | Phonemes, syllable counts, and extra homophones for ~135,000 words | BSD-style |

**Attribution required:** the home screen credits Wiktionary, Urban Dictionary
and the CMU dictionary. If the database is redistributed, it stays under
CC BY-SA 4.0.

## In the app

| Piece | Role |
|---|---|
| `data/dictionary/wordy-en-compact.sqlite.br` | The compact database, compressed with Brotli (22 MB) and committed |
| `scripts/prepare-dictionary.js` | Runs on `npm install` (postinstall). Decompresses the `.br` to `assets/dictionary/wordy-en.db`, which git ignores. Skips the work when a `.sha256` stamp shows it is up to date |
| `metro.config.js` | Adds `db` to Metro's asset extensions, so the database is bundled with the native app |
| `src/data/word-source.native.tsx` | Wraps the app in expo-sqlite's `SQLiteProvider`. On first launch the bundled database is copied to the device, then `useDiscoverWordFamily()` returns the offline lookup. If the database can't be opened, the app falls back to the online API |
| `src/data/word-source.tsx` | Web version: asks `/api/lookup` and caches the last 100 answers. If the endpoint isn't there (it answers with something other than JSON, as `expo start` does) or the request fails, it falls back to the online API (`discoverWordFamily` in `src/data/api.ts`) |
| `api/lookup.ts` | Vercel function: `GET /api/lookup?q=word` runs `lookupWordFamily` on the database with Node's built-in `node:sqlite` (Node 22.13+, hence `engines` in `package.json`) and returns the JSON. `GET /api/lookup?browse=1&nature=derived&category=adjective&affixes=un-,-able` runs `browseWords` for the Search tab's tag rows. Answers are cached on the CDN for a day |
| `vercel.json` | Builds the static web export, ships the database with the function (`includeFiles`), and sends every other path to the app |
| `src/data/dictionary-db.ts` | `lookupWordFamily(db, word)`: definitions, root, word family and `details`, in the same `WordFamilyResult` shape as the online API. Urban Dictionary slang is still added when the network allows it, with a 3-second limit. `browseWords(db, tags, affixes)`: up to 40 words with the given nature / part of speech / level, those sharing an affix with the searched word first, then the most common (ranked by how many synonyms, antonyms and homophones they have) |
| `src/data/respell.ts` | Turns CMU phonemes into a plain respelling: `AH0 N B R EY1 K AH0 B AH0 L` → `un-BRAY-kuh-bul` |
| `src/components/WordDetailsPanel.tsx` | Shows `details` on the word page: root & morphology, facts, related-word tabs with filters, and etymology |

A lookup takes 15–45 ms on a laptop. Inflected forms resolve to their lemma
(`ran` → `run`), and so does a case-different spelling (`Run` → `run`).

**When you rebuild the database**, also change `DICTIONARY_VERSION` in
`src/data/word-source.native.tsx`. Devices copy the bundled database once per
file name, so a new name is what makes them copy the new one.

### On the web

`npx expo start --web` has no `/api/lookup`, so the local web app uses the
online APIs. To try it with the offline data, point it at a deployed function
(the function allows cross-origin requests):

```bash
EXPO_PUBLIC_DICTIONARY_API=https://<your-deployment>/api/lookup npx expo start --web
```

A Vercel deployment (preview or production) builds both the web app and the
function from `vercel.json`.

## Build it

```bash
mkdir -p dictionary-src
curl -L -o dictionary-src/kaikki-en.jsonl.gz https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz
curl -L -o dictionary-src/cmudict.dict https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict
python3 scripts/build-dictionary.py dictionary-src/kaikki-en.jsonl.gz dictionary-src/cmudict.dict wordy-en-compact.sqlite --compact
node scripts/prepare-dictionary.js --compress wordy-en-compact.sqlite   # rewrites data/dictionary/*.br
node scripts/prepare-dictionary.js                                       # unpacks it into assets/
```

The Wiktionary download is about 530 MB. A build takes one to two minutes and
needs only Python 3 (standard library).

| Version | Entries | Definitions | Relations | Size | Contents |
|---|---|---|---|---|---|
| **compact** (`--compact`, shipped) | 84,618 | 203,444 | 702,888 | 95 MB (22 MB as `.br`) | Single words found in the CMU dictionary (a proxy for common English), plus every phrasal verb and every slang entry; at most 40 relations of each kind per entry |
| **full** | 657,062 | 856,481 | 1,721,176 | 394 MB | Every English entry except proper nouns, plus a reverse index on `relations.target` |

The full version is too large for GitHub and has to be rebuilt.

## Schema

| Table | One row per | Main columns |
|---|---|---|
| `entries` | word + part of speech + etymology | `word`, `pos`, `etym_n`, `etymology`, `ipa_us`, `ipa_uk`, `audio_url`, `letters`, `syllables`, `phonemes`, `hyphenation`, `enpr`, `nature`, `root`, `morphology`, `is_abbrev`, `is_phrasal`, `is_slang`, `is_informal`, `is_elevated`, `word_count` |
| `senses` | definition | `entry_id`, `n` (from 1), `gloss`, `tags`, `topics`, `examples` (JSON array) |
| `relations` | link to another word | `entry_id`, `kind` (`synonym`, `antonym`, `homophone`, `derived`, `related`, `hypernym`, `hyponym`), `target` |
| `forms` | inflected or alternative spelling | `form`, `lemma`, `kind` (`inflection`, `alternative`), `tags` |
| `abbreviations` | acronym, initialism or abbreviation | `abbr`, `expansion`, `target` (full form), `type` (`acronym`, `initialism`, `abbreviation`, `clipping`), `topics`, `is_medical` |
| `meta` | build fact | `source`, `license`, `variant`, `built_at`, counts |

Notes:

- `nature`, `root` and `morphology` come from Wiktionary's etymology templates
  (`prefix`, `suffix`, `affix`, `confix`, `compound`…), for example
  `unbreakable` → `derived`, `break`, `["un-", "break", "-able"]`. A part
  starting or ending with a hyphen is an affix. Simple words have `NULL`.
- `syllables` comes from CMU (vowels carrying a stress digit), or else from
  Wiktionary's hyphenation.
- Homophones come from Wiktionary, plus the words that share a CMU
  pronunciation (`break` ↔ `brake`).
- Levels: `is_slang` when a sense is tagged `slang`, `is_informal` for
  `informal` / `colloquial`, and `is_elevated` for `formal` / `literary` / `poetic`.

## How it maps to Wordy's features (`CLAUDE.md`)

| Feature | Where it comes from | Compact counts |
|---|---|---|
| Nature: derived, compound words | `entries.nature`, `root`, `morphology`; family members from `relations.kind = 'derived'` and from entries sharing the `root` | 11,504 derived, 6,880 compound |
| Nature: phrasal verbs | `entries.is_phrasal` (Wiktionary's "phrasal verbs" category, or verb + particle) | 5,174 |
| Category: noun, adjective, verb, adverb | `entries.pos` | |
| Level: elevated, informal, slang | `is_elevated`, `is_informal`, `is_slang`, or `senses.tags` for one sense | 572 / 4,786 / 19,011 words |
| Tabs: synonyms, antonyms | `relations` with `kind = 'synonym'` / `'antonym'` | |
| Tabs: homonyms | `relations.kind = 'homophone'`, plus `entries` with the same `word` and another `etym_n` | 19,255 homophone links |
| Root | `entries.root` (the app's "Go to root") | |
| Abbreviation | `abbreviations` (`target` = this word) and `entries.is_abbrev` | 30,577, of which 2,667 medical |
| Phonetics, pronunciation | `ipa_us`, `ipa_uk`, `audio_url`, `enpr`; respelling from `phonemes` | |
| Etymology, definitions, examples | `entries.etymology`, `senses.gloss`, `senses.examples` | |
| Filters: letters, syllables | `entries.letters`, `entries.syllables` (indexed) | 75,785 entries with syllables |
| Dictionaries: acronyms, abbreviations (medical) | `abbreviations.type`, `abbreviations.is_medical` | |
| Dictionaries: phonemes | `entries.phonemes` (ARPAbet) | |

Not covered yet: the French dictionary (Kaikki publishes one, from the French
Wiktionary, under the same licence, so the same script could be adapted) and a
separate "lexemes" view.

## Example queries

```sql
-- Everything about one word
SELECT * FROM entries WHERE word = 'bold' COLLATE NOCASE;
SELECT gloss, tags, examples FROM senses WHERE entry_id = ? ORDER BY n;

-- Word family of "break": words built on it, and its phrasal verbs
SELECT word, nature, morphology FROM entries WHERE root = 'break' COLLATE NOCASE;
SELECT DISTINCT word FROM entries WHERE is_phrasal AND word LIKE 'break %';

-- Homophones
SELECT target FROM relations r JOIN entries e ON e.id = r.entry_id
WHERE e.word = 'break' AND r.kind = 'homophone';

-- Medical abbreviations
SELECT abbr, expansion FROM abbreviations WHERE is_medical LIMIT 20;

-- 5-letter, 2-syllable adjectives
SELECT DISTINCT word FROM entries WHERE letters = 5 AND syllables = 2 AND pos = 'adjective';

-- Find the lemma of an inflected form
SELECT lemma FROM forms WHERE form = 'ran' AND kind = 'inflection';
```
