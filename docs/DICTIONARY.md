# Offline dictionaries

Wordy looks words up in SQLite dictionaries instead of calling the
dictionary APIs. `scripts/build-dictionary.py` builds the English one from two
open sources, and `scripts/build-dictionary-fr.py` the French one from the
French Wiktionary (see [French](#french)). iOS and Android bundle the database with the app. A 95 MB database is
too heavy to ship to every browser, so on the web the same lookups run on the
server, in the `api/lookup.ts` Vercel function.

| Source | What it gives | Licence |
|---|---|---|
| [Wiktionary](https://en.wiktionary.org), extracted by [wiktextract](https://github.com/tatuylonen/wiktextract) and published at [kaikki.org](https://kaikki.org/dictionary/English/) | Definitions, examples, part of speech, register tags, IPA, audio, etymology, word formation, synonyms, antonyms, homophones, derived words, abbreviations, hyphenation | CC BY-SA 4.0 |
| [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) | Phonemes, syllable counts, and extra homophones for ~135,000 words | BSD-style |

**Attribution required:** the home screen credits Wiktionary, Wiktionnaire,
Urban Dictionary and the CMU dictionary. If the database is redistributed, it stays under
CC BY-SA 4.0.

## The six dictionaries

The sidebar (desktop) and a row of chips on the Search tab (phones) pick the
dictionary. The choice is remembered (`wordy_dictionary` in AsyncStorage,
`src/data/selected-dictionary.tsx`) and travels in the URL as `d=`
(`/search?q=ran&d=lexemes`); a word without `d` is English.

| Dictionary | Database | What a search shows | Code |
|---|---|---|---|
| **English** | English | The word page: definitions, related words, family, tag rows | `lookupWordFamily` |
| **French** | French | The same word page, in French (`maisons` → `maison`) | `lookupWordFamily(…, { language: 'fr' })` |
| **Lexemes** | English | The lemma and its forms (`ran` → run, runs, running, ran), alternative spellings, the other lemmas the word is a form of | `lookupLexeme` |
| **Phonemes** | English | The CMU phonemes with the stressed one marked, IPA, respelling, syllables, homophones (same phonemes) and rhymes | `lookupPhonemes` |
| **Acronyms** | English | What an acronym stands for, or the acronyms of a phrase (`blood pressure` → BP), and acronyms starting the same way | `lookupAbbreviation` |
| **Abbreviations** (medical) | English | The same, limited to medical abbreviations | `lookupAbbreviation(…, true)` |

The last four are in `src/data/dictionaries-db.ts`, their result types in
`src/data/dictionaries.ts`, and their pages in
`src/components/DictionaryEntryArticle.tsx`.

## In the app

| Piece | Role |
|---|---|
| `data/dictionary/wordy-en-compact.sqlite.br`, `wordy-fr-compact.sqlite.br` | The compact databases, compressed with Brotli (22 MB and 30 MB) and committed |
| `scripts/prepare-dictionary.js` | Runs on `npm install` (postinstall). Decompresses each `.br` to `assets/dictionary/wordy-en.db` / `wordy-fr.db`, which git ignores. Skips the work when a `.sha256` stamp shows it is up to date |
| `metro.config.js` | Adds `db` to Metro's asset extensions, so the database is bundled with the native app |
| `src/data/word-source.native.tsx` | Wraps the app in expo-sqlite's `SQLiteProvider`. On first launch the bundled English database is copied to the device, then `useDiscoverWordFamily()` returns the offline lookup. If the database can't be opened, the app falls back to the online API. The French database is copied the first time a French word is looked up. `useDictionaryLookup()` looks a word up in any of the six dictionaries |
| `src/data/word-source.tsx` | Web version: asks `/api/lookup` and caches the last 100 answers. If the endpoint isn't there (it answers with something other than JSON, as `expo start` does) or the request fails, it falls back to the online API (`discoverWordFamily` in `src/data/api.ts`) |
| `api/lookup.ts` | Vercel function: `GET /api/lookup?q=word&d=french` looks a word up in a dictionary (`d` is one of `english`, the default, `french`, `lexemes`, `phonemes`, `acronyms`, `medical`). For English it runs `lookupWordFamily` on the database with Node's built-in `node:sqlite` (Node 22.13+, hence `engines` in `package.json`) and returns the JSON. `GET /api/lookup?browse=1&nature=derived&category=adjective&affixes=un-,-able` runs `browseWords` for the Search tab's tag rows. Answers are cached on the CDN for a day |
| `vercel.json` | Builds the static web export, ships the database with the function (`includeFiles`), and sends every other path to the app |
| `src/data/dictionary-db.ts` | `lookupWordFamily(db, word)`: definitions, root, word family and `details`, in the same `WordFamilyResult` shape as the online API. Urban Dictionary slang is still added when the network allows it, with a 3-second limit. `browseWords(db, tags, affixes)`: up to 40 words with the given nature / part of speech / level, those sharing an affix with the searched word first, then the most common (ranked by how many synonyms, antonyms and homophones they have) |
| `src/data/respell.ts` | Turns CMU phonemes into a plain respelling: `AH0 N B R EY1 K AH0 B AH0 L` → `un-BRAY-kuh-bul` |
| `src/components/WordDetailsPanel.tsx` | Shows `details` on the word page: root & morphology, facts, related-word tabs with filters, and etymology |

A lookup takes 15–45 ms on a laptop. Inflected forms resolve to their lemma
(`ran` → `run`), and so does a case-different spelling (`Run` → `run`).

**When you rebuild a database**, also change `ENGLISH_DATABASE` or
`FRENCH_DATABASE` in `src/data/word-source.native.tsx`. Devices copy the bundled database once per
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

The French database answers the same features from the French Wiktionary's
own labels; see [French](#french).

## French

`scripts/build-dictionary-fr.py` builds the French dictionary from the
[Wiktionnaire](https://fr.wiktionary.org) extract published by kaikki.org,
under the same licence (CC BY-SA 4.0), into the same schema as the English
one, so the app reads it with the same code. iOS and Android bundle it (it
works offline); the web asks `/api/lookup?d=french`.

```bash
curl -L -o dictionary-src/kaikki-fr.jsonl.gz https://kaikki.org/frwiktionary/Fran%C3%A7ais/kaikki.org-dictionary-Fran%C3%A7ais.jsonl.gz
python3 scripts/build-dictionary-fr.py dictionary-src/kaikki-fr.jsonl.gz wordy-fr-compact.sqlite --compact
node scripts/prepare-dictionary.js --compress fr wordy-fr-compact.sqlite
```

The download is about 390 MB; a build takes under two minutes.

| | Compact (shipped) |
|---|---|
| Entries | 155,991 (98,913 with a recording, 145,305 with IPA) |
| Definitions | 233,800, in French, at most 4 current senses per entry and one example each |
| Relations | 96,267 synonyms, 14,613 antonyms, 14,446 homophones, 140,090 derived words (at most 15 of each kind) |
| Forms | 443,036 inflections leading to their lemma (`cassons` → `casser`, `belles` → `beau`) |
| Nature | 41,386 derived, 45,372 compound, 2,395 locutions verbales (shown as phrasal verbs) |
| Level | 683 elevated (`soutenu`, `littéraire`, `poétique`), 5,983 informal (`familier`, `très familier`, `enfantin`), 1,922 slang (`argot`, `vulgaire`), from the senses shown |
| Size | 121 MB, 30 MB as `.br` |

The compact build keeps the words with a translation, or with two or more
current senses and a recording, drops proper nouns, and keeps conjugations
only for the verbs it keeps. Syllables are counted from the IPA. French words
have no CMU phonemes, so the Phonemes dictionary stays English.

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
