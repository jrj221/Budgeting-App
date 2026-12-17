import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

// The native launch screen is plain blue (no logo), so the only logo you ever see is this one.
// Keep it up until this overlay has drawn its first frame; same blue, so the hand-off is invisible.
SplashScreen.preventAutoHideAsync().catch(() => {});

export const SPLASH_BLUE = '#006199';
const LOGO_WIDTH = 200;
const LOGO_HEIGHT = Math.round((LOGO_WIDTH * 800) / 920);

/** Opening animation: the logo pops, then zooms toward you while the blue fades away. */
export function IntroOverlay() {
  const [done, setDone] = useState(false);
  const scale = useSharedValue(0.9);
  const opacity = useSharedValue(1);
  const logoOpacity = useSharedValue(0);

  const finish = useCallback(() => setDone(true), []);

  const start = useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
    logoOpacity.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) });
    scale.value = withSequence(
      withTiming(1.08, { duration: 420, easing: Easing.out(Easing.quad) }),
      withDelay(220, withTiming(1.7, { duration: 480, easing: Easing.in(Easing.cubic) })),
    );
    opacity.value = withDelay(
      700,
      withTiming(0, { duration: 420, easing: Easing.in(Easing.quad) }, (finished) => {
        if (finished) runOnJS(finish)();
      }),
    );
  }, [scale, opacity, logoOpacity, finish]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: scale.value }],
  }));

  if (done) return null;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.overlay, overlayStyle]}
      pointerEvents="none"
      onLayout={start}>
      <View>
        <Animated.View style={logoStyle}>
          <Image
            source={require('@/assets/images/splash_logo.png')}
            style={{ width: LOGO_WIDTH, height: LOGO_HEIGHT }}
            resizeMode="contain"
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { backgroundColor: SPLASH_BLUE, alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
});
