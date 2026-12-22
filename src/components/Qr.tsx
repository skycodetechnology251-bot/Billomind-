import React, { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

import { qrMatrix } from '@/lib/qr';

export function Qr({ value, size = 200 }: { value: string; size?: number }) {
  const { d, n } = useMemo(() => {
    const m = qrMatrix(value);
    let path = '';
    m.forEach((row, r) => row.forEach((on, c) => { if (on) path += `M${c + 2} ${r + 2}h1v1h-1z`; }));
    return { d: path, n: m.length + 4 };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} accessibilityLabel="UPI payment QR code">
      <Rect width={n} height={n} fill="#fff" />
      <Path d={d} fill="#000" />
    </Svg>
  );
}
