# Wordy

A word morphology explorer built with React Native and Expo SDK 58. Discover word families, roots, definitions, and patterns.

## Features

- **Word Families** — explore derived forms, compound words, and phrasal verbs for any word
- **Offline dictionaries** — 84,618 English entries from Wiktionary and the CMU Pronouncing Dictionary, and 155,991 French entries from Wiktionnaire, in SQLite: bundled with the iOS and Android apps, served to the web by a Vercel function; see [docs/DICTIONARY.md](docs/DICTIONARY.md)
- **Six dictionaries** — English, French, Lexemes (a word's forms), Phonemes (sounds, homophones, rhymes), Acronyms and medical Abbreviations, picked in the sidebar or on the Search tab
- **Online fallback** — Free Dictionary API and Urban Dictionary when the offline dictionary isn't available, and Urban Dictionary slang everywhere
- **Responsive web** — from 1024 px, the desktop layout: a sidebar, Nature / Category / Level tag rows, and a results list beside the word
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
api/
  lookup.ts              # Vercel function: offline-dictionary lookups for the web
src/
  app/
    _layout.tsx          # Root Stack (tabs + details)
    details.tsx          # Shared detail page for all tabs
    (tabs)/
      _layout.tsx        # Tab navigator (Home, Search, Favorites); a sidebar on wide web windows
      home.tsx           # Hero, search shortcut, word suggestions, data credits
      search.tsx         # Search bar, tag rows, suggestions; the desktop word page on wide web windows
      favorites.tsx      # Saved words list
  components/
    ResultsView.tsx      # Shared word detail view with definitions & family
    WordDetailsPanel.tsx # Morphology, facts, related-word tabs, etymology
    DesktopWordPage.tsx  # Desktop web: search, tag rows, results list + word article
    Sidebar.tsx          # Desktop web: navigation, dictionaries, related-word filters
    TagFilters.tsx       # Nature / Category / Level tag rows
    DictionaryEntryArticle.tsx # Lexemes, Phonemes, Acronyms and Abbreviations pages
  hooks/
    use-wide-layout.ts   # true on web windows 1024 px and wider
  constants/
    tokens.ts            # Design tokens (colors, radii, spacing, POS colors)
  data/
    api.ts               # Dictionary + Urban Dictionary APIs, word family discovery
    dictionary-db.ts     # Lookups in the offline SQLite dictionaries (English, French)
    dictionaries*.ts     # The six dictionaries; Lexemes, Phonemes and Abbreviations lookups
    selected-dictionary.tsx # The selected dictionary, remembered between visits
    word-source*.tsx     # Offline dictionary on native, /api/lookup (or the online API) on web
    related-filters.tsx  # Shared letters / syllables filter for related words
    respell.ts           # CMU phonemes -> "un-BRAY-kuh-bul"
    favorites.ts         # AsyncStorage-based favorites persistence
```

## Getting Started

### Prerequisites

- Node.js 22.13+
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

### Deploy the web app

Vercel builds the static web export and the `api/lookup` function from
`vercel.json`. Without the function, as with `npx expo start --web`, the web
app uses the online APIs; see [docs/DICTIONARY.md](docs/DICTIONARY.md#on-the-web).

## Tech Stack

- **React Native** 0.88 + **Expo SDK 58**
- **expo-router** — file-based routing with typed routes
- **Ionicons** — icon library
- **AsyncStorage** — local favorites persistence
- **expo-sqlite** + **Wiktionary** / **CMU Pronouncing Dictionary** — offline word data (native; `node:sqlite` in the web function)
- **Free Dictionary API** + **Urban Dictionary API** — online fallback, and slang everywhere

## License

Private project.
