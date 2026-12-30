import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';

/** The native driver does not exist on the web. */
export const nativeDriver = Platform.OS !== 'web';

// The phone's "reduce motion" setting: things then change without moving.
let reduced = false;
AccessibilityInfo.isReduceMotionEnabled().then((value) => { reduced = value; }).catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => { reduced = value; });
export const reducedMotion = () => reduced;

export const spring = (value: Animated.Value, toValue: number, bounciness = 8) => (reduced
  ? Animated.timing(value, { toValue, duration: 0, useNativeDriver: nativeDriver })
  : Animated.spring(value, { toValue, speed: 18, bounciness, useNativeDriver: nativeDriver }));

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A button that gives under the finger and springs back. */
export const PressableScale = ({ children, style, scaleTo = 0.95, onPressIn, onPressOut, ...props }: PressableProps & {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; scaleTo?: number;
}) => {
  const [scale] = useState(() => new Animated.Value(1));
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => { spring(scale, scaleTo, 0).start(); onPressIn?.(event); }}
      onPressOut={(event) => { spring(scale, 1, 14).start(); onPressOut?.(event); }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
};

/** Bounces its content each time `value` changes (not on the first render): badges, hearts, quantities. */
export const Pop = ({ value, children, style }: { value: unknown; children: React.ReactNode; style?: StyleProp<ViewStyle> }) => {
  const [scale] = useState(() => new Animated.Value(1));
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    scale.setValue(0.6);
    spring(scale, 1, 16).start();
  }, [value, scale]);
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
};
