/** Crane's typeface, Raleway, in the five weights the app uses (only these are bundled). */
import { Raleway_400Regular } from '@expo-google-fonts/raleway/400Regular';
import { Raleway_500Medium } from '@expo-google-fonts/raleway/500Medium';
import { Raleway_600SemiBold } from '@expo-google-fonts/raleway/600SemiBold';
import { Raleway_700Bold } from '@expo-google-fonts/raleway/700Bold';
import { Raleway_800ExtraBold } from '@expo-google-fonts/raleway/800ExtraBold';
import { Platform, type TextStyle } from 'react-native';

export const FONT_FILES = { Raleway_400Regular, Raleway_500Medium, Raleway_600SemiBold, Raleway_700Bold, Raleway_800ExtraBold };

const BY_WEIGHT: Record<string, keyof typeof FONT_FILES> = {
  normal: 'Raleway_400Regular', '100': 'Raleway_400Regular', '200': 'Raleway_400Regular', '300': 'Raleway_400Regular', '400': 'Raleway_400Regular',
  '500': 'Raleway_500Medium', '600': 'Raleway_600SemiBold', bold: 'Raleway_700Bold', '700': 'Raleway_700Bold', '800': 'Raleway_800ExtraBold', '900': 'Raleway_800ExtraBold',
};

/**
 * Text style for a weight: the matching Raleway file. Each weight is its own font on phones, so the weight itself is
 * not set there (Android would fake-bold it). Numbers are lining, so prices line up.
 */
export function font(weight?: TextStyle['fontWeight']): TextStyle {
  const family = BY_WEIGHT[String(weight ?? 'normal')] ?? 'Raleway_400Regular';
  return Platform.OS === 'web'
    ? { fontFamily: family, fontVariant: ['lining-nums'] }
    : { fontFamily: family, fontVariant: ['lining-nums'] };
}
