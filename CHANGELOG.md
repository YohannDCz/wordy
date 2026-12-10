# Changelog

## [Unreleased]

### Added
- **Six dictionaries**, picked in the sidebar (desktop) or with chips on the Search tab (phones), remembered between visits and carried in links (`/search?q=ran&d=lexemes`):
  - **French**: the word page in French (definitions, examples, synonyms, antonyms, homonyms, etymology, IPA and recordings, word family, tag rows), from the French Wiktionary (Wiktionnaire, CC BY-SA 4.0). 155,991 entries; inflected forms lead to their lemma (`cassons` → `casser`). Bundled in the iOS and Android apps, so it works offline; served by `/api/lookup?d=french` on the web. Built by `scripts/build-dictionary-fr.py`.
  - **Lexemes**: a word's lemma and all its forms (`ran` → run, runs, running, ran), alternative spellings, and the other lemmas a form belongs to.
  - **Phonemes**: a word's CMU phonemes with the stress, IPA, respelling, syllables, homophones and rhymes.
  - **Acronyms** and **Abbreviations (medical)**: what an abbreviation stands for, the abbreviations of a phrase (`blood pressure` → BP), and those starting the same way.
- **Offline English dictionary** for iOS and Android: an SQLite database built from Wiktionary (CC BY-SA 4.0) and the CMU Pronouncing Dictionary (84,618 entries, 203,444 definitions), read with `expo-sqlite`. Lookups take a few tens of milliseconds and no longer depend on the dictionary API; Urban Dictionary slang is still added when online. If the database can't be opened, the app falls back to the online API. See `docs/DICTIONARY.md`.
- Phrasal verbs (5,174), slang (19,011 words), abbreviations and acronyms (30,577, including 2,667 medical ones) and homophones in the dictionary.
- **Offline dictionary on the web**: `api/lookup.ts`, a Vercel function, runs the same lookups on the database with Node's `node:sqlite`, so the web word page gets the same data as the apps. `vercel.json` builds the web export and ships the database with the function. Without the function (e.g. `expo start`), the web falls back to the online API. `EXPO_PUBLIC_DICTIONARY_API` overrides the endpoint.
- **Desktop web layout** from the design, for windows 1024 px and wider: a sidebar (Home / Search / Favorites, the dictionaries, the related-word filters), a search bar with Nature / Category / Level tag rows, and a results list (the word and its family, with letters and syllables) beside the word article. Narrower windows and phones keep the bottom tabs and the stacked word page, and a desktop link (`/search?q=…`) opens the word there.
- Nature / Category / Level tag rows on the Search tab.
- **Word page details** from the design: nature and level tags (Derived / Compound word / Phrasal verb, Elevated / Informal / Slang), hyphenation, a Root & morphology card (`un + break + able`, "Go to root"), abbreviation, plain respelling (`un-BRAY-kuh-bul`), length in letters and syllables, Synonyms / Antonyms / Homonyms tabs filtered by letter difference or syllable count, and the etymology.
- Data credits (Wiktionary, Urban Dictionary, CMU) at the bottom of the Home tab.
- `scripts/build-dictionary.py` (builds the database) and `scripts/prepare-dictionary.js` (unpacks it on `npm install`).

### Changed
- **Letters of difference** now counts the letters that differ between a related word and the looked-up word: the letters to change, add or remove to turn one into the other (edit distance), on letters only and ignoring accents (night → light = 1, beau → joli = 4). It used to compare lengths only, so "joli" counted as 0 letters from "beau". The filter keeps words at most N letters away; the slider goes from 0 to 12, 6 by default, and its last value ("any") lets every word through. Related words are listed closest first and show "6 letters (4 diff.)", and the Synonyms / Antonyms tabs show how many words pass the filter ("4/15").
- The sidebar's dictionaries are selectable (they were labels only); the Home tab suggests words from the selected dictionary.
- Desktop word page: the results list beside the article is the searched word, then its synonyms, antonyms and homonyms (the words of the article's tabs), grouped, filtered by the tag rows and by the sidebar's letter / syllable filter. The article puts the etymology before "Definitions & examples", which lists every definition with its example; the word family stays at the bottom.
- Search tab: with a tag selected, the suggestions are dictionary words carrying it (e.g. phrasal verbs), instead of random words that rarely matched and left the list empty.
- Homonyms show as chips with a short definition ("brake (noun) a device used to slow or…"), like synonyms and antonyms.
- Desktop word page closer to the design: the related-word filter is Letters or Syllables (no "All"), the sidebar lists the dictionaries without "soon", the article's sections are spaced without rules, and Root & morphology explains the affixes in a sentence ("The prefix un- reverses the meaning; the suffix -able turns the verb into an adjective").
- The related-word filters (letters or syllables) now apply to every word, not just the word on screen.
- The play button shows on the web only, where pronunciation audio plays; it did nothing on iOS and Android.
- "Try these words" on the Home tab is darker, so it is easier to read.
- **Upgraded to Expo SDK 58** (from 55): React Native 0.83 → 0.88, React 19.2 → 19.3, Expo Router 55 → 58, and every Expo package aligned to its SDK 58 version. `npm audit` drops from 22 warnings (6 high) to 3 moderate (`minimatch`, build tooling only), including the `decode-uri-component` advisory that shipped in the web bundle through Expo Router 55.
- Theme imports (`DarkTheme`, `DefaultTheme`, `ThemeProvider`) now come from `expo-router`; the direct `@react-navigation/*` dependencies were removed, as SDK 56+ requires.
- Component refs use React Native 0.88's `TextInputInstance` / `ScrollViewInstance` types.

### Removed
- `expo-av` (deprecated and unused; pronunciation plays through the web `Audio` API).

### Fixed
- **Related-words API reliability / empty Search cards** — `discoverWordFamily` probed ~237 candidate words per lookup, and the Search tab fired ~1,400 simultaneous requests at the dictionary API, triggering rate-limiting (HTTP 429). Requests failed silently, so the first Search cards rendered empty or with a wrong "related" count. The fetch layer now caps app-wide concurrency (6), retries transient failures with exponential backoff, and caches/de-duplicates lookups by word — so cards populate reliably and the "related" count stays consistent between the Search card and the detail page.

## [0.2.0] - 2026-04-12

### Removed
- Word of the Day card from the Home tab — simplified to hero with search bar and word suggestions

### Changed
- Home tab now centers the hero content with a cleaner, focused layout

---

## [0.1.0] - 2026-04-12

### Added
- **Home tab** with centered hero, search bar, random word suggestions, and Word of the Day card
- **Search tab** with infinite scroll pagination, suggestion cards showing 3 diverse POS definitions, definition count and family count
- **Favorites tab** with persistent local storage via AsyncStorage
- **Detail page** with full word data: ranked definitions, POS filter tabs, word family with type/POS subtabs, morphology breakdown, audio pronunciation, and favorites toggle
- **Dual API integration** — Free Dictionary API for standard definitions and Urban Dictionary for slang, ranked by popularity
- **Word family discovery** — generates and validates derived forms (prefixes/suffixes), compound words, and phrasal verbs
- **Swipe-back navigation** on iOS (native gesture) and web (touch event handler)
- **POS color system** — consistent color-coded chips for noun, verb, adjective, adverb, and slang
- **Shared layout tokens** — centralized design system with colors, radii, spacing, and content width constraints
- **Responsive layout** — adapts to mobile, tablet, and desktop widths with maxWidth constraints

### Fixed
- Dictionary definitions without examples no longer filtered out (e.g. "enigma")
- Back navigation gracefully falls back to home when no history exists
- Removed AnimatedSplashOverlay dependency on react-native-worklets for Expo Go compatibility

### Removed
- Deleted 18 unused template files (theme.ts, animated-icon, themed components, legacy hooks, wordy components, words.ts, global.css)
