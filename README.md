# Wordy

A word morphology explorer built with React Native and Expo SDK 58. Discover word families, roots, definitions, and patterns.

## Features

- **Word Families** — explore derived forms, compound words, and phrasal verbs for any word
- **Offline dictionary** (iOS/Android) — 84,618 English entries from Wiktionary and the CMU Pronouncing Dictionary, in SQLite; see [docs/DICTIONARY.md](docs/DICTIONARY.md)
- **Dual API Sources** — on web, definitions from Free Dictionary API and Urban Dictionary, ranked by relevance
- **Word page details** — nature and level tags, root & morphology, respelling, letters and syllables, Synonyms / Antonyms / Homonyms filtered by letters or syllables, etymology
- **Morphology Breakdown** — visual prefix + root + suffix decomposition for related words
- **Favorites** — save words for quick access with persistent local storage
- **Home Hero** — centered branding with search shortcut and random word suggestions
- **Infinite Scroll** — paginated word suggestions on the Search tab
- **POS Filtering** — filter definitions and family members by part of speech
- **Audio Pronunciation** — listen to word pronunciations when available
- **Cross-Platform** — runs on iOS, Android, and Web

## Architecture

```
src/
  app/
    _layout.tsx          # Root Stack (tabs + details)
    details.tsx          # Shared detail page for all tabs
    (tabs)/
      _layout.tsx        # Tab navigator (Home, Search, Favorites)
      home.tsx           # Hero + Word of the Day
      search.tsx         # Search bar + infinite scroll suggestions
      favorites.tsx      # Saved words list
  components/
    ResultsView.tsx      # Shared word detail view with definitions & family
    WordDetailsPanel.tsx # Morphology, facts, related-word tabs, etymology
  constants/
    tokens.ts            # Design tokens (colors, radii, spacing, POS colors)
  data/
    api.ts               # Dictionary + Urban Dictionary APIs, word family discovery
    dictionary-db.ts     # Lookups in the offline SQLite dictionary
    word-source*.tsx     # Offline dictionary on native, online API on web
    respell.ts           # CMU phonemes -> "un-BRAY-kuh-bul"
    favorites.ts         # AsyncStorage-based favorites persistence
```

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Install

```bash
npm install
```

### Run

```bash
# Web
npx expo start --web

# iOS (requires Xcode)
npx expo start --ios

# Android (requires Android Studio)
npx expo start --android

# Expo Go (scan QR code)
npx expo start
```

## Tech Stack

- **React Native** 0.88 + **Expo SDK 58**
- **expo-router** — file-based routing with typed routes
- **Ionicons** — icon library
- **AsyncStorage** — local favorites persistence
- **expo-sqlite** + **Wiktionary** / **CMU Pronouncing Dictionary** — offline word data (native)
- **Free Dictionary API** + **Urban Dictionary API** — online word data (web, and slang everywhere)

## License

Private project.
