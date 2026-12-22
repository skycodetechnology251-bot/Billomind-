import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { T } from '@/components/ui';

/** A barcode drawn from its modules ("1" = bar), with the number under it. */
export function Barcode({ modules, text, height = 72 }: { modules: string; text: string; height?: number }) {
  const { d, n } = useMemo(() => {
    let path = '';
    for (let i = 0; i < modules.length; i++) {
      if (modules[i] !== '1') continue;
      let j = i;
      while (j < modules.length && modules[j] === '1') j++;
      path += `M${i + 10} 0h${j - i}v${height}h-${j - i}z`;
      i = j - 1;
    }
    return { d: path, n: modules.length + 20 };
  }, [modules, height]);
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 12, paddingVertical: 10, alignItems: 'center' }} accessibilityLabel={`Barcode ${text}`}>
      <Svg width="100%" height={height} viewBox={`0 0 ${n} ${height}`} preserveAspectRatio="none">
        <Rect width={n} height={height} fill="#fff" />
        <Path d={d} fill="#000" />
      </Svg>
      <T color="#111" size={14} weight="600" style={{ letterSpacing: 2, marginTop: 4, fontFamily: 'monospace' }}>{text}</T>
    </View>
  );
}
