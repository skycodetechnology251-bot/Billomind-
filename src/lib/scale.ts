import { Dimensions } from 'react-native';

/**
 * Text that fits the screen: sizes are designed for a 390-point-wide phone and grow or shrink a little with the
 * screen (small phones 0.9×, big phones and tablets up to 1.15×). The phone's own text-size setting still applies on
 * top, up to 1.3×, so large text never breaks the layout.
 */
let factor = 1;
const update = (w: number) => { factor = Math.min(1.15, Math.max(0.9, w / 390)); };
update(Dimensions.get('window').width);
Dimensions.addEventListener('change', ({ window }: { window: { width: number } }) => update(window.width));

export const MAX_TEXT_SCALE = 1.3;

export function fs(size: number): number {
  return Math.round(size * factor * 2) / 2;
}
