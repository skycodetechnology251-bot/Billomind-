import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

/**
 * Makes a phone photo small enough to send: at most `max` pixels on its long side, saved as JPEG. A 12-megapixel
 * camera photo is several MB, which slow or strict connections and many web servers refuse ("Cannot reach BilloMind");
 * this keeps it to a few hundred KB. If anything goes wrong the original is used.
 */
export async function shrinkPhoto(uri: string, max = 1280): Promise<string> {
  if (Platform.OS === 'web') return uri;
  try {
    const original = await ImageManipulator.manipulate(uri).renderAsync();
    const { width, height } = original;
    const ctx = ImageManipulator.manipulate(uri);
    if (Math.max(width, height) > max) ctx.resize(width >= height ? { width: max } : { height: max });
    const out = await (await ctx.renderAsync()).saveAsync({ compress: 0.72, format: SaveFormat.JPEG });
    return out.uri;
  } catch {
    // Second try without reading the size first (some phones' gallery or Drive pictures fail there): fit the width.
    try {
      const out = await (await ImageManipulator.manipulate(uri).resize({ width: max }).renderAsync()).saveAsync({ compress: 0.65, format: SaveFormat.JPEG });
      return out.uri;
    } catch {
      return uri;
    }
  }
}

/**
 * Picks a picture from Google Drive or the phone's files (the system file picker lists Google Drive, Downloads and
 * other storage apps), made small enough to send. null when cancelled.
 */
export async function pickFromFiles(max = 1280): Promise<string | null> {
  const { getDocumentAsync } = await import('expo-document-picker');
  const r = await getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets[0]) return null;
  return shrinkPhoto(r.assets[0].uri, max);
}
