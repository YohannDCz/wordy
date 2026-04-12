# Changelog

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
