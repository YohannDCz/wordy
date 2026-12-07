# Changelog

## [Unreleased]

### Added
- **Offline English dictionary** for iOS and Android: an SQLite database built from Wiktionary (CC BY-SA 4.0) and the CMU Pronouncing Dictionary (84,618 entries, 203,444 definitions), read with `expo-sqlite`. Lookups take a few tens of milliseconds and no longer depend on the dictionary API; Urban Dictionary slang is still added when online. If the database can't be opened, the app falls back to the online API. Web keeps using the online API. See `docs/DICTIONARY.md`.
- Phrasal verbs (5,174), slang (19,011 words), abbreviations and acronyms (30,577, including 2,667 medical ones) and homophones in the dictionary.
- **Word page details** from the design, on iOS and Android: nature and level tags (Derived / Compound word / Phrasal verb, Elevated / Informal / Slang), hyphenation, a Root & morphology card (`un + break + able`, "Go to root"), abbreviation, plain respelling (`un-BRAY-kuh-bul`), length in letters and syllables, Synonyms / Antonyms / Homonyms tabs filtered by letter difference or syllable count, and the etymology.
- Data credits (Wiktionary, Urban Dictionary, CMU) at the bottom of the Home tab.
- `scripts/build-dictionary.py` (builds the database) and `scripts/prepare-dictionary.js` (unpacks it on `npm install`).

### Changed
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
