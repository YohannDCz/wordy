/**
 * Wordy design tokens — mirrors the Figma design system.
 * Playful & colorful palette for a word-morphology explorer.
 */

export const WordyColors = {
  primary: {
    50: '#FFF7ED',
    100: '#FFEDD5',
    300: '#FDBA74',
    400: '#FB923C',
    500: '#F97316',
    600: '#EA580C',
    700: '#C2410C',
  },
  accent: {
    50: '#EFF6FF',
    100: '#DBEAFE',
    200: '#BFDBFE',
    300: '#93C5FD',
    400: '#60A5FA',
    500: '#3B82F6',
    600: '#2563EB',
  },
  green: {
    50: '#F0FDF4',
    300: '#86EFAC',
    600: '#16A34A',
  },
  purple: {
    50: '#FAF5FF',
    300: '#D8B4FE',
    600: '#9333EA',
  },
  rose: {
    50: '#FFF1F2',
    300: '#FDA4AF',
    600: '#E11D48',
  },
  teal: {
    50: '#F0FDFA',
    300: '#5EEAD4',
    600: '#0D9488',
  },
  neutral: {
    50: '#F8FAFC',
    100: '#F1F5F9',
    200: '#E2E8F0',
    300: '#CBD5E1',
    500: '#64748B',
    700: '#334155',
    900: '#0F172A',
  },
  bg: '#FFFBF5',
  white: '#FFFFFF',
} as const;

export const WordyRadii = {
  sm: 6,
  md: 12,
  lg: 16,
  xl: 20,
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

/** POS color map for part-of-speech chips */
export const POS_COLORS: Record<string, { bg: string; text: string }> = {
  noun: { bg: WordyColors.accent[100], text: WordyColors.accent[600] },
  verb: { bg: WordyColors.green[50], text: WordyColors.green[600] },
  adjective: { bg: WordyColors.purple[50], text: WordyColors.purple[600] },
  adverb: { bg: WordyColors.rose[50], text: WordyColors.rose[600] },
  default: { bg: WordyColors.primary[50], text: WordyColors.primary[600] },
};

export function posColor(pos: string) {
  return POS_COLORS[pos.toLowerCase()] ?? POS_COLORS.default;
}

/** Shared layout constants */
export const CONTENT_MAX_WIDTH = 680;

export const contentContainerStyle = {
  paddingHorizontal: WordySpacing.xl,
  maxWidth: CONTENT_MAX_WIDTH,
  width: '100%' as const,
  alignSelf: 'center' as const,
};
