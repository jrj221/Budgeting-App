import { useEffect, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

type AnimatedCollapseProps = {
  expanded: boolean;
  children: React.ReactNode;
  duration?: number;
};

/**
 * Animates height between 0 and the content's natural height when `expanded` toggles, instead
 * of instantly mounting/unmounting. Content is measured via a hidden absolutely-positioned copy
 * so re-measuring on content changes (e.g. switching which fields are shown while expanded)
 * doesn't itself need a fixed height up front.
 */
export function AnimatedCollapse({ expanded, children, duration = 220 }: AnimatedCollapseProps) {
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const animatedHeight = useSharedValue(0);
  const measuredOnce = useRef(false);

  const onContentLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h === contentHeight) return;
    setContentHeight(h);
    if (!measuredOnce.current) {
      measuredOnce.current = true;
      animatedHeight.value = expanded ? h : 0;
      return;
    }
    if (expanded) animatedHeight.value = withTiming(h, { duration });
  };

  useEffect(() => {
    if (!measuredOnce.current) return;
    animatedHeight.value = withTiming(expanded ? contentHeight ?? 0 : 0, { duration });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);

  const containerStyle = useAnimatedStyle(() => ({
    height: animatedHeight.value,
    overflow: 'hidden',
  }));

  return (
    <Animated.View style={containerStyle}>
      <View
        style={contentHeight == null ? undefined : { position: 'absolute', top: 0, left: 0, right: 0 }}
        onLayout={onContentLayout}
      >
        {children}
      </View>
    </Animated.View>
  );
}
