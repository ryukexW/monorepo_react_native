import React, { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { Text } from "@voir-ensemble/ui/Text";

// ---------------------------------------------------------------------------
// UrgentBadge -- highlighted badge with time remaining + pulsing animation
// ---------------------------------------------------------------------------

interface UrgentBadgeProps {
  /** ISO date string when urgency expires, or null. */
  expiresAt: string | null;
}

function formatTimeRemaining(expiresAt: string | null): string {
  if (!expiresAt) return "Urgent";

  const now = Date.now();
  const expires = new Date(expiresAt).getTime();
  const diffMs = expires - now;

  if (diffMs <= 0) return "Expire";

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (hours > 0) return `${hours}h${minutes.toString().padStart(2, "0")} restantes`;
  return `${minutes} min restantes`;
}

export default function UrgentBadge({ expiresAt }: UrgentBadgeProps) {
  const [timeLabel, setTimeLabel] = useState(() =>
    formatTimeRemaining(expiresAt),
  );

  // Pulsing animation
  const scale = useSharedValue(1);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      ),
      -1, // infinite
      true,
    );
  }, [scale]);

  // Update countdown every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLabel(formatTimeRemaining(expiresAt));
    }, 60_000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <View
        className="flex-row items-center bg-danger-100 px-2.5 py-1 rounded-pill"
        accessible
        accessibilityLabel={`Urgent. ${timeLabel}`}
        accessibilityRole="text"
      >
        <View className="w-2 h-2 rounded-full bg-danger-500 mr-1.5" />
        <Text variant="caption" className="text-danger-700 font-bold">
          {timeLabel}
        </Text>
      </View>
    </Animated.View>
  );
}
