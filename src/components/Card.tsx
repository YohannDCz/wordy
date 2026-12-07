/**
 * A word-page section. On its own (phone, stacked word page) it is a white
 * bordered card; inside the desktop article, which is already one card, the
 * sections are flat and separated by a rule, as in the design.
 */
import React, { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { WordyColors, WordyRadii } from '@/constants/tokens';

const FlatCardsContext = createContext(false);

export function FlatCards({ children }: { children: ReactNode }) {
  return <FlatCardsContext.Provider value>{children}</FlatCardsContext.Provider>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const flat = useContext(FlatCardsContext);
  return <View style={[flat ? styles.flat : styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: WordyColors.white,
    borderRadius: WordyRadii.lg,
    borderWidth: 1,
    borderColor: WordyColors.neutral[200],
    padding: 18,
    gap: 12,
    marginBottom: 20,
  },
  flat: {
    gap: 12,
    paddingTop: 20,
    marginBottom: 20,
    borderTopWidth: 1,
    borderTopColor: WordyColors.neutral[100],
  },
});
