import React from "react";
import { Pressable, View, type PressableProps, type ViewProps } from "react-native";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CardProps extends ViewProps {
  /** If provided, the card becomes pressable with this callback. */
  onPress?: PressableProps["onPress"];
  /** NativeWind className. */
  className?: string;
  /** Accessibility label for pressable variant. */
  accessibilityLabel?: string;
  /** Accessibility hint for pressable variant. */
  accessibilityHint?: string;
  children: React.ReactNode;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function Card({
  onPress,
  className = "",
  accessibilityLabel,
  accessibilityHint,
  children,
  ...rest
}: CardProps) {
  const { darkMode } = useAccessibilityContext();

  const baseClasses = `rounded-card p-4 shadow-card ${
    darkMode ? "bg-surface-dark-card" : "bg-surface-white"
  } ${className}`;

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        className={baseClasses}
      >
        {({ pressed }) => (
          <View className={pressed ? "opacity-90" : "opacity-100"}>
            {children}
          </View>
        )}
      </Pressable>
    );
  }

  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel={accessibilityLabel}
      className={baseClasses}
      {...rest}
    >
      {children}
    </View>
  );
}
