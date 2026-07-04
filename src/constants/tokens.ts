/**
 * Wordy design tokens — the single source of truth for the app's theme.
 *
 * Identity: a playful, warm word-morphology explorer. Orange leads, blue
 * supports, and a small set of expressive hues (green / purple / rose / teal)
 * tag the linguistic taxonomy (nature, category, register).
 *
 * Layers, from raw to semantic:
 *   1. WordyColors      — the raw palette (Tailwind-derived ramps).
 *   2. WordyTheme       — semantic aliases (text, surface, border, brand…).
 *   3. WordyTypography  — type scale + ready-made text styles.
 *   4. WordyRadii / WordySpacing / WordyShadows — geometry & elevation.
 *   5. Tag color maps   — POS, family (nature), register (level).
 *
 * Prefer the semantic layer (WordyTheme / WordyTypography) in new screens;
 * the raw ramps stay exported for fine-grained control and back-compat.
 */

/* ------------------------------------------------------------------ */
/* 1. Raw palette                                                      */
/* ------------------------------------------------------------------ */

export const WordyColors = {
  // Brand — warm orange
  primary: {
    50: '#FFF7ED',
    100: '#FFEDD5',
    200: '#FED7AA',
    300: '#FDBA74',
    400: '#FB923C',
    500: '#F97316',
    600: '#EA580C',
    700: '#C2410C',
    800: '#9A3412',
  },
  // Support — blue
  accent: {
    50: '#EFF6FF',
    100: '#DBEAFE',
    200: '#BFDBFE',
    300: '#93C5FD',
    400: '#60A5FA',
    500: '#3B82F6',
    600: '#2563EB',
    700: '#1D4ED8',
  },
  // Expressive hues for taxonomy chips
  green: {
    50: '#F0FDF4',
    100: '#DCFCE7',
    300: '#86EFAC',
    500: '#22C55E',
    600: '#16A34A',
  },
  purple: {
    50: '#FAF5FF',
    100: '#F3E8FF',
    300: '#D8B4FE',
    500: '#A855F7',
    600: '#9333EA',
  },
  rose: {
    50: '#FFF1F2',
    100: '#FFE4E6',
    300: '#FDA4AF',
    500: '#F43F5E',
    600: '#E11D48',
  },
  teal: {
    50: '#F0FDFA',
    100: '#CCFBF1',
    300: '#5EEAD4',
    500: '#14B8A6',
    600: '#0D9488',
  },
  amber: {
    50: '#FFFBEB',
    100: '#FEF3C7',
    300: '#FCD34D',
    500: '#F59E0B',
    600: '#D97706',
  },
  // Neutral — full Slate ramp (complete: no undefined steps)
  neutral: {
    50: '#F8FAFC',
    100: '#F1F5F9',
    200: '#E2E8F0',
    300: '#CBD5E1',
    400: '#94A3B8',
    500: '#64748B',
    600: '#475569',
    700: '#334155',
    800: '#1E293B',
    900: '#0F172A',
  },
  bg: '#FFFBF5',
  white: '#FFFFFF',
  black: '#000000',
} as const;

/* ------------------------------------------------------------------ */
/* 2. Semantic theme — what colors *mean*                              */
/* ------------------------------------------------------------------ */

export const WordyTheme = {
  // Surfaces & backgrounds
  background: WordyColors.bg,
  surface: WordyColors.white,
  surfaceMuted: WordyColors.neutral[50],
  surfaceSunken: WordyColors.neutral[100],

  // Text (design aliases: fg1 / fg2 / fg3 / fg4)
  text: WordyColors.neutral[900], // fg1 — headings
  textBody: WordyColors.neutral[700], // fg2 — body, chip text
  textSecondary: WordyColors.neutral[700], // fg2 alias
  textMuted: WordyColors.neutral[500], // fg3 — secondary / labels
  textPlaceholder: WordyColors.neutral[300], // fg4 — placeholder / disabled
  textInverse: WordyColors.white,

  // Borders & dividers
  border: WordyColors.neutral[200], // card-border
  borderStrong: WordyColors.neutral[300],
  divider: WordyColors.neutral[100],

  // Brand
  brand: WordyColors.primary[500],
  brandInk: WordyColors.primary[600], // brand-ink: tag/number text
  brandHover: WordyColors.primary[600],
  brandSoft: WordyColors.primary[50],
  brandOnSoft: WordyColors.primary[600],
  link: WordyColors.accent[600],

  // Feedback
  success: WordyColors.green[600],
  info: WordyColors.accent[600],
  warning: WordyColors.amber[600],
  danger: WordyColors.rose[600],

  // Misc
  favorite: WordyColors.rose[600],
  focusRing: WordyColors.accent[400],
} as const;

/* ------------------------------------------------------------------ */
/* 3. Typography                                                       */
/* ------------------------------------------------------------------ */

/**
 * Inter is Wordy's type choice (variable font, self-hosted from fonts/).
 * Falls back to the platform system sans.
 */
export const WordyFontFamily = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";

export const WordyFontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const WordyFontSize = {
  xs: 10,
  sm: 12,
  base: 14,
  md: 15,
  lg: 16,
  xl: 18,
  '2xl': 20,
  '3xl': 24,
  '4xl': 28,
  '5xl': 32,
  '6xl': 36,
} as const;

export const WordyLineHeight = {
  tight: 1.2,
  normal: 1.4,
  relaxed: 1.6,
} as const;

/**
 * Ready-made text styles — mirror the design system's named styles 1:1.
 * lineHeight is absolute (px) for React Native. Spread into a Text style.
 */
export const WordyTypography = {
  /** App name, word-detail heading. */
  display: {
    fontFamily: WordyFontFamily,
    fontSize: 36,
    lineHeight: 44,
    fontWeight: WordyFontWeight.bold,
    letterSpacing: -0.7, // ~-0.02em
    color: WordyTheme.text,
  },
  h1: {
    fontFamily: WordyFontFamily,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: WordyFontWeight.bold,
    letterSpacing: -0.3, // ~-0.01em
    color: WordyTheme.text,
  },
  /** Screen titles. */
  h2: {
    fontFamily: WordyFontFamily,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: WordyFontWeight.semibold,
    color: WordyTheme.text,
  },
  /** Nav titles, section headings. */
  h3: {
    fontFamily: WordyFontFamily,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: WordyFontWeight.semibold,
    color: WordyTheme.text,
  },
  /** Search placeholder, tagline. */
  bodyLg: {
    fontFamily: WordyFontFamily,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: WordyFontWeight.regular,
    color: WordyTheme.textBody,
  },
  /** Result count, pronunciation, default body. */
  body: {
    fontFamily: WordyFontFamily,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: WordyFontWeight.regular,
    color: WordyTheme.textBody,
  },
  /** Tag-chip text. */
  caption: {
    fontFamily: WordyFontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: WordyFontWeight.medium,
    color: WordyTheme.textMuted,
  },
  /** Uppercase section headers (DEFINITIONS, EXAMPLES). */
  micro: {
    fontFamily: WordyFontFamily,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: WordyFontWeight.semibold,
    letterSpacing: 1, // ~0.09em
    textTransform: 'uppercase' as const,
    color: WordyTheme.textMuted,
  },
} as const;

/* ------------------------------------------------------------------ */
/* 4. Geometry & elevation                                            */
/* ------------------------------------------------------------------ */

export const WordyRadii = {
  sm: 6,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 28,
  full: 9999,
} as const;

export const WordySpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
  '6xl': 64,
} as const;

/**
 * Cross-platform elevation presets (iOS shadow + Android elevation).
 * Spread into a style: `{ ...WordyShadows.md }`.
 */
export const WordyShadows = {
  none: {
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  /** SearchBar — design `--shadow-soft: 0 2px 8px rgba(0,0,0,0.04)`. */
  soft: {
    shadowColor: WordyColors.black,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  /** WordCard — design `--shadow-card: 0 4px 16px rgba(0,0,0,0.06)`. */
  card: {
    shadowColor: WordyColors.black,
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  lg: {
    shadowColor: WordyColors.black,
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  /** Home logo glow — design `--shadow-logo: 0 8px 24px rgba(249,115,22,0.3)`. */
  logo: {
    shadowColor: WordyColors.primary[500],
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
} as const;

/* ------------------------------------------------------------------ */
/* 5. Taxonomy tag color maps                                          */
/* ------------------------------------------------------------------ */

type TagColor = { bg: string; text: string; border: string };

/** Part-of-speech chips (noun / verb / adjective / adverb). */
export const POS_COLORS: Record<string, TagColor> = {
  noun: { bg: WordyColors.accent[100], text: WordyColors.accent[600], border: WordyColors.accent[300] },
  verb: { bg: WordyColors.green[50], text: WordyColors.green[600], border: WordyColors.green[300] },
  adjective: { bg: WordyColors.purple[50], text: WordyColors.purple[600], border: WordyColors.purple[300] },
  adverb: { bg: WordyColors.rose[50], text: WordyColors.rose[600], border: WordyColors.rose[300] },
  default: { bg: WordyColors.primary[50], text: WordyColors.primary[600], border: WordyColors.primary[300] },
};

export function posColor(pos: string): TagColor {
  return POS_COLORS[pos.toLowerCase()] ?? POS_COLORS.default;
}

/** Nature-of-word chips — first tag row (derived / compound / phrasal). */
export const FAMILY_COLORS: Record<string, TagColor> = {
  derived: { bg: WordyColors.primary[50], text: WordyColors.primary[700], border: WordyColors.primary[300] },
  compound: { bg: WordyColors.teal[50], text: WordyColors.teal[600], border: WordyColors.teal[300] },
  phrasal: { bg: WordyColors.amber[50], text: WordyColors.amber[600], border: WordyColors.amber[300] },
  default: { bg: WordyColors.neutral[100], text: WordyColors.neutral[600], border: WordyColors.neutral[300] },
};

export function familyColor(family: string): TagColor {
  return FAMILY_COLORS[family.toLowerCase()] ?? FAMILY_COLORS.default;
}

/** Register / level chips — third tag row (elevated / informal / slang). */
export const REGISTER_COLORS: Record<string, TagColor> = {
  elevated: { bg: WordyColors.purple[50], text: WordyColors.purple[600], border: WordyColors.purple[300] },
  informal: { bg: WordyColors.accent[50], text: WordyColors.accent[600], border: WordyColors.accent[300] },
  slang: { bg: WordyColors.primary[50], text: WordyColors.primary[600], border: WordyColors.primary[300] },
  // Source-category aliases used by the data layer
  standard: { bg: WordyColors.accent[50], text: WordyColors.accent[600], border: WordyColors.accent[300] },
  default: { bg: WordyColors.neutral[100], text: WordyColors.neutral[600], border: WordyColors.neutral[300] },
};

export function registerColor(register: string): TagColor {
  return REGISTER_COLORS[register.toLowerCase()] ?? REGISTER_COLORS.default;
}

/* ------------------------------------------------------------------ */
/* 6. Layout                                                           */
/* ------------------------------------------------------------------ */

export const CONTENT_MAX_WIDTH = 680;

export const contentContainerStyle = {
  paddingHorizontal: WordySpacing.xl,
  maxWidth: CONTENT_MAX_WIDTH,
  width: '100%' as const,
  alignSelf: 'center' as const,
};
