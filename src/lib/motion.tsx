/** Small, calm animations: cards slide in one after another, things press in when tapped. Off when the phone asks for reduced motion. */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

export const NATIVE = Platform.OS !== 'web';

let reduced = false;
AccessibilityInfo.isReduceMotionEnabled().then((v) => { reduced = v; }).catch(() => undefined);
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => { reduced = v; });

export function useReducedMotion(): boolean {
  const [r, setR] = useState(reduced);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (live) setR(v); }).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setR);
    return () => { live = false; sub?.remove(); };
  }, []);
  return r;
}

// Things that appear together (one screen opening) come in one after another; later ones (scrolling) come in at once.
let burstAt = 0;
let burstCount = 0;
function nextDelay(): number {
  const now = Date.now();
  if (now - burstAt > 600) { burstAt = now; burstCount = 0; }
  return Math.min(burstCount++ * 70, 420);
}

/** Fades and slides its content up a little when it first shows. */
export function Appear({ children, style, delay }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; delay?: number }) {
  const [still] = useState(() => reduced);
  const [v] = useState(() => new Animated.Value(still ? 1 : 0));
  const [wait] = useState(() => delay ?? nextDelay());
  useEffect(() => {
    if (still) return;
    const a = Animated.timing(v, { toValue: 1, duration: 460, delay: wait, easing: Easing.out(Easing.back(1.1)), useNativeDriver: NATIVE });
    a.start();
    return () => a.stop();
  }, [v, wait, still]);
  return (
    <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** A Pressable that shrinks a little while pressed and springs back. */
export function PressScale({ children, style, outerStyle, scaleTo = 0.96, ...props }: PressableProps & {
  style?: StyleProp<ViewStyle>; outerStyle?: StyleProp<ViewStyle>; scaleTo?: number; children: React.ReactNode;
}) {
  const [s] = useState(() => new Animated.Value(1));
  const to = (x: number) => Animated.spring(s, { toValue: x, useNativeDriver: NATIVE, speed: 40, bounciness: x === 1 ? 8 : 0 }).start();
  return (
    <Pressable {...props} style={outerStyle} onPressIn={(e) => { if (!reduced) to(scaleTo); props.onPressIn?.(e); }} onPressOut={(e) => { to(1); props.onPressOut?.(e); }}>
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** A grey block that gently pulses while the real content loads. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(v, { toValue: 0.5, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={[{ backgroundColor: '#e8edf3', borderRadius: 14 }, style, { opacity: v }]} />;
}

/** Counts a number up from 0 when it first shows (and from the old value when it changes). */
export function useCountUp(target: number, ms = 750): number {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = reduced ? target : from.current;
    const t0 = Date.now();
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - t0) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + (target - start) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}
