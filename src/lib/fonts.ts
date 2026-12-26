/**
 * Type: Plus Jakarta Sans bold for headings, buttons, labels and prices; Inter for body text.
 * Icons: Material Symbols Outlined (filled for the chosen tab), cut down to the icons the app uses.
 * Only these files are bundled.
 */
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import type { TextStyle } from 'react-native';

export const FONT_FILES = {
  Inter_400Regular, Inter_500Medium, Inter_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
  MaterialSymbols: require('../../assets/fonts/MaterialSymbols.ttf'),
  MaterialSymbolsFilled: require('../../assets/fonts/MaterialSymbolsFilled.ttf'),
};

const BY_WEIGHT: Record<string, string> = {
  normal: 'Inter_400Regular', '100': 'Inter_400Regular', '200': 'Inter_400Regular', '300': 'Inter_400Regular', '400': 'Inter_400Regular',
  '500': 'Inter_500Medium', '600': 'Inter_600SemiBold',
  bold: 'PlusJakartaSans_700Bold', '700': 'PlusJakartaSans_700Bold', '800': 'PlusJakartaSans_800ExtraBold', '900': 'PlusJakartaSans_800ExtraBold',
};

/**
 * Text style for a weight: bold and heavier is Plus Jakarta Sans (headings, buttons, labels), lighter is Inter (body).
 * Each weight is its own font file, so the weight itself is not set (Android would fake-bold it). Numbers are lining,
 * so prices line up.
 */
export function font(weight?: TextStyle['fontWeight']): TextStyle {
  return { fontFamily: BY_WEIGHT[String(weight ?? 'normal')] ?? 'Inter_400Regular', fontVariant: ['lining-nums', 'tabular-nums'] };
}
