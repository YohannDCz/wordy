# Wordy — Functionalities

> Status as of commit `4c77264` (v0.1.0 release + Vercel config).
> A word-morphology explorer built with React Native + Expo SDK 55, shipping to iOS, Android, and Web.

This document describes what's **actually shipped** in the codebase — derived from the commit history and the source under `src/`. For the longer-term product spec (the synonyms/antonyms/homonyms tabs, dictionary picker, syllable filters), see `CLAUDE.md`; those are not yet built.

---

## Shipping history

| Version | Commit | What landed |
|---------|--------|-------------|
| `0.1.0` | `864b09b` | Initial release — three-tab app, dual API sources, word-family discovery, favorites, responsive layout |
| — | `4c77264` | `vercel.json` added for Expo Web deployment |

The `CHANGELOG.md` also records a `0.2.0` entry (Word of the Day card removed, Home hero re-centered) that lives in the working tree.

---

## Navigation

The app uses `expo-router` (file-based, typed routes) with a root Stack wrapping a bottom-tab navigator and a shared detail page.

```
src/app/
  _layout.tsx          Root Stack (tabs + details)
  details.tsx          Shared detail screen for every tab
  (tabs)/
    _layout.tsx        Bottom-tab navigator
    index.tsx          Redirect → home
    home.tsx           Hero + suggestions
    search.tsx         Search bar + infinite scroll
    favorites.tsx      Saved words
```

Three tabs — **Home**, **Search**, **Favorites** — each route into the same `ResultsView` detail screen, so word data renders identically no matter where you came from.

**Swipe-back** is handled natively on iOS via the Stack gesture, and on Web via a touch-event handler. If there's no navigation history, back gracefully falls back to Home.

---

## Core features

### 1. Word-family discovery

The heart of the app (`discoverWordFamily` in `src/data/api.ts`). For any word it:

- fetches the word from both APIs in parallel;
- finds the **root** by testing shorter candidates against the dictionary (shortest valid root wins, falling back to the word itself);
- generates and validates three families of related words against the dictionary:
  - **derived** — affix candidates (prefixes + suffixes),
  - **compound** — compound-word candidates,
  - **phrasal** — phrasal-verb candidates;
- deduplicates across all three groups so a word never appears twice.

This maps directly to the "nature of words" tags in the product spec: *derivated*, *compound words*, *phrasal verbs*.

### 2. Dual API sources, ranked

Two data sources, merged into one ranked list:

- **Free Dictionary API** (`api.dictionaryapi.dev`) — standard definitions, phonetics, and audio. Ranked by entry order (first meaning = most common).
- **Urban Dictionary API** (`api.urbandictionary.com`) — slang. Ranked by thumbs-up ratio, weighted by raw upvote count.

A word with no dictionary entry but Urban results is flagged as `slang`; everything else is `standard`. Definitions from both sources sort into a single popularity-descending list.

### 3. Detail view (`ResultsView.tsx`)

The shared word screen shows:

- word heading with **POS tag**, **favorite toggle**, and **audio pronunciation** button (when an audio URL exists — plays via the Web `Audio` API);
- **ranked definitions** with per-source examples;
- **POS filter tabs** over the definitions (noun / verb / adjective / adverb / slang), with an empty state when a filter has no matches;
- a **root-word box** (shown only when the root differs from the query) that's tappable to navigate to the root;
- the **word family** section: a count of related words, **type tabs** (all / derived / compound / phrasal) and **POS subtabs**, collapsed to 3 items with an expand toggle, each member tappable to navigate.

### 4. Morphology breakdown

Family members render a visual **prefix + root + suffix** decomposition — the affix segments are highlighted so you can see how each related word is built off the shared root.

### 5. Home tab

Centered hero with branding, a search shortcut, and **random word suggestions** drawn from a curated 50-word pool (`getRandomWords`). A deterministic `getWordOfTheDay` helper exists; per the changelog the Word-of-the-Day *card* was removed in 0.2.0 to keep the hero focused.

### 6. Search tab

A search bar (`"Look up a word..."`) over an **infinite-scroll** `FlatList` (`PAGE_SIZE = 6`, loads more at 30% from the end). Each suggestion card surfaces up to **3 diverse parts of speech**, plus definition and family counts, so you get a sense of a word before tapping in.

### 7. Favorites

Persistent local storage via `AsyncStorage` (`src/data/favorites.ts`), keyed under `wordy_favorites`, with an in-memory `Set` cache. Words are stored lowercased; `toggleFavorite` returns the new state. The Favorites tab lists saved words, and the detail view reflects favorite status for both the main word and family members.

---

## Design system

Centralized tokens in `src/constants/tokens.ts`, mirroring the Figma design system (`wordy-design-system.md`):

- a playful, warm palette (orange primary, blue accent, plus green/purple/rose/teal/neutral ramps) on a `#FFFBF5` background;
- shared **radii** and **spacing** scales;
- **POS color coding** — consistent color-coded chips for noun, verb, adjective, adverb, and slang.

**Responsive layout** adapts across mobile, tablet, and desktop using `maxWidth` content constraints.

---

## Tech stack

| Concern | Choice |
|---------|--------|
| Framework | React Native `0.83` + Expo SDK `55` |
| Routing | `expo-router` (file-based, typed routes) |
| State / storage | React state + `AsyncStorage` |
| Audio | `expo-av` / Web `Audio` API |
| Icons | Ionicons |
| Data | Free Dictionary API + Urban Dictionary API |
| Deployment | Expo Web → Vercel (`vercel.json`) |

---

## Run it

```bash
npm install
npx expo start --web      # Web
npx expo start --ios      # iOS (Xcode)
npx expo start --android  # Android (Android Studio)
npx expo start            # Expo Go (scan QR)
```

---

## Known gaps & next up

- `BACKLOG.md` flags an **API reliability issue** — endpoints intermittently failing; suggested action is a Postman test of the endpoints to isolate whether the error is on fetch or render.
- Spec'd but **not yet shipped** (see `CLAUDE.md`): the synonyms / antonyms / homonyms tabs, the level tags (elevated / informal / slang), the dictionary picker (lexemes, phonemes, acronyms, medical abbreviations, French/English), and the letter-count / syllable-count filters.
