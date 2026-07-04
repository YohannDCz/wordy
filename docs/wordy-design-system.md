# Wordy — Design System

> A playful word-morphology explorer for English compound verbs, prefixed/suffixed adjectives, and more.

---

## Design Tokens

### Color Palette

**Primary (Orange)** — Used for verbs, CTAs, and brand accents.

| Token | Hex | Usage |
|-------|-----|-------|
| primary-50 | `#FFF7ED` | Verb tag bg, root highlight bg |
| primary-100 | `#FFEDD5` | Hover states |
| primary-300 | `#FDBA74` | Tag borders, suggestion chip borders |
| primary-400 | `#FB923C` | Number badge bg (15% opacity) |
| primary-500 | `#F97316` | Logo, Go button, root word highlight |
| primary-600 | `#EA580C` | Tag text, number text |
| primary-700 | `#C2410C` | Active/pressed states |

**Accent (Blue)** — Used for adjective patterns.

| Token | Hex | Usage |
|-------|-----|-------|
| accent-50 | `#EFF6FF` | Adjective tag bg, morphology box |
| accent-100 | `#DBEAFE` | Prefix chip bg |
| accent-300 | `#93C5FD` | Tag borders |
| accent-500 | `#3B82F6` | Section labels |
| accent-600 | `#2563EB` | Tag text, number text (adj context) |

**Green** — Used for suffix highlights.

| Token | Hex | Usage |
|-------|-----|-------|
| green-50 | `#F0FDF4` | Suffix chip bg, prefix tag bg |
| green-300 | `#86EFAC` | Tag borders |
| green-600 | `#16A34A` | Tag text |

**Neutrals**

| Token | Hex | Usage |
|-------|-----|-------|
| white | `#FFFFFF` | Card bg, search bar bg |
| slate-50 | `#F8FAFC` | Example row bg |
| slate-100 | `#F1F5F9` | Dividers, related chip bg |
| slate-200 | `#E2E8F0` | Card borders, search bar border |
| slate-300 | `#CBD5E1` | Placeholder text, plus signs |
| slate-500 | `#64748B` | Secondary text, labels |
| slate-700 | `#334155` | Body text, chip text |
| slate-900 | `#0F172A` | Headings |
| bg | `#FFFBF5` | Page background (warm off-white) |

### Typography

| Name | Size | Weight | Line Height | Usage |
|------|------|--------|-------------|-------|
| Display | 36px | Bold | 44px | App name, word detail heading |
| H1 | 28px | Bold | 36px | — |
| H2 | 22px | Semi Bold | 28px | Screen titles (Results for "do") |
| H3 | 18px | Semi Bold | 24px | Nav titles, section headings |
| Body Large | 16px | Regular | 24px | Search placeholder, tagline |
| Body | 14px | Regular | 20px | Result count, pronunciation |
| Caption | 12px | Medium | 16px | Tag chip text, section labels |
| Micro | 10–11px | Semi Bold | 14px | Uppercase section headers (DEFINITION, EXAMPLES) |

Font family: **Inter** (fallback: system sans-serif).

### Spacing

4 · 8 · 10 · 12 · 14 · 16 · 18 · 20 · 24 · 32 · 40 · 48 · 64

### Border Radii

| Token | Value | Usage |
|-------|-------|-------|
| sm | 6px | Number badges, small roundings |
| md | 12px | Go button, search bar, example rows |
| lg | 16px | Cards, definition box, search bar |
| xl | 20px | WordCard |
| full | 9999px | TagChip, RelatedChip, suggestion chips |

### Shadows

| Token | Value | Usage |
|-------|-------|-------|
| card | `0 4px 16px rgba(0,0,0,0.06)` | WordCard |
| soft | `0 2px 8px rgba(0,0,0,0.04)` | SearchBar |
| logo | `0 8px 24px rgba(249,115,22,0.3)` | Logo on Home screen |

---

## Components

### SearchBar

Main search input where the user types a word to explore.

- **Structure**: icon + text input + Go button
- **States**: empty (placeholder), filled, focused (border → primary-400)
- **Border**: 2px solid slate-200
- **Radius**: lg (16px)
- **Shadow**: soft

### TagChip

Category label showing the morphological relationship type.

| Variant | Background | Border | Text Color |
|---------|-----------|--------|------------|
| Compound Verb | primary-50 | primary-300 | primary-600 |
| Root Adjective | accent-50 | accent-300 | accent-600 |
| Prefix | green-50 | green-300 | green-600 |

- **Radius**: full (pill)
- **Padding**: 4px 12px
- **Font**: 11px Semi Bold

### ExampleItem

Numbered example sentence showing a word used in context.

- **Structure**: number badge (left) + sentence (right)
- **Background**: slate-50
- **Radius**: 10px
- **Number badge**: 22×22px, radius 6px, colored at 15% opacity
- **Accent**: orange (verb context) or blue (adjective context)

### WordCard

Primary result card containing the full word entry.

- **Sections** (top to bottom): header (word + tag), root breakdown, definition, 3 examples
- **Background**: white
- **Border**: 1.5px slate-200
- **Radius**: xl (20px)
- **Shadow**: card
- **Hover**: translateY(-2px), stronger shadow
- **Padding**: 18px
- **Gap**: 12px between sections

### RelatedChip

Tappable pill showing a morphologically related word.

- **Default**: slate-100 bg, slate-200 border, slate-700 text
- **Active**: primary-50 bg, primary-400 border, primary-600 text
- **Radius**: full
- **Padding**: 8px 16px

### RootHighlight / MorphologyBreakdown

Visual decomposition of a word into prefix + root (+ suffix).

- **Background**: primary-50 (verb) or accent-50 (adjective)
- **Radius**: 14px (detail view), 8px (card view)
- **Parts** shown as colored chips with "+" separators
- **Description** line explains the prefix's function

---

## Screens

### 1. Home / Search

Centered layout with logo, app name, tagline, search bar, and suggestion chips. The warm `#FFFBF5` background gives a friendly, inviting feel.

### 2. Results

Scrollable list of WordCards matching the queried root word. Top nav with back button and "Results for [word]" title. Result count displayed below.

### 3. Word Detail

Deep view of a single word: large heading, tag + pronunciation, morphology breakdown box, definition + examples card, and related words chips at the bottom.

---

## Figma File

**[Open in Figma →](https://www.figma.com/design/tt8q6GGveJ0nCtFR3Ut0ZC)**

Pages:
- 🎨 Design Tokens — Color swatches, typography scale, spacing, radii
- 🧩 Components — SearchBar, TagChip (3 variants), ExampleItem, WordCard, RelatedWordsList
- 📱 Screens — Home, Results (with 3 WordCards for "do")

> *Note: The Word Detail screen (Screen 3) is fully represented in the React prototype due to Figma Starter plan limits.*

---

## React Prototype

The file `wordy-app.jsx` is a fully interactive prototype implementing all three screens with the complete word database (do, happy, write, visible, play). It uses the exact design tokens documented above.
