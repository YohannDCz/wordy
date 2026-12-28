import type { PressableStateCallbackType, StyleProp, ViewStyle } from 'react-native';

/**
 * Style of a Pressable that reacts to the mouse. react-native-web passes
 * `hovered` to the style function, but React Native's types only know `pressed`.
 */
export const hoverStyle =
  (style: (hovered: boolean) => StyleProp<ViewStyle>) =>
  (state: PressableStateCallbackType): StyleProp<ViewStyle> =>
    style(Boolean((state as { hovered?: boolean }).hovered));
