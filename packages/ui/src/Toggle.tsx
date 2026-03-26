import React, { useCallback } from "react";
import { Pressable, View, AccessibilityInfo } from "react-native";
import * as Haptics from "expo-haptics";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ToggleProps {
  /** Current on/off state. */
  value: boolean;
  /** Called when user toggles. */
  onValueChange: (newValue: boolean) => void;
  /** Label displayed next to the toggle. */
  label: string;
  /** Optional description below the label. */
  description?: string;
  /** Disable interaction. */
  disabled?: boolean;
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function Toggle({
  value,
  onValueChange,
  label,
  description,
  disabled = false,
  className = "",
}: ToggleProps) {
  const { darkMode } = useAccessibilityContext();

  const handleToggle = useCallback(() => {
    if (disabled) return;
    const newValue = !value;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onValueChange(newValue);
    AccessibilityInfo.announceForAccessibility(
      `${label}: ${newValue ? "active" : "desactive"}`,
    );
  }, [disabled, value, onValueChange, label]);

  const trackBg = value
    ? "bg-success-500"
    : darkMode
      ? "bg-neutral-600"
      : "bg-neutral-300";

  const thumbPosition = value ? "translate-x-5" : "translate-x-0.5";
  const opacity = disabled ? "opacity-50" : "";

  return (
    <Pressable
      onPress={handleToggle}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{
        checked: value,
        disabled,
      }}
      accessibilityHint={description}
      className={`flex-row items-center justify-between min-h-touch py-2 ${opacity} ${className}`}
    >
      {/* Label + description */}
      <View className="flex-1 mr-4">
        <Text variant="body" className={darkMode ? "text-neutral-100" : "text-neutral-900"}>
          {label}
        </Text>
        {description && (
          <Text
            variant="caption"
            className={`mt-0.5 ${darkMode ? "text-neutral-400" : "text-neutral-500"}`}
          >
            {description}
          </Text>
        )}
      </View>

      {/* Track */}
      <View className={`w-12 h-7 rounded-full justify-center ${trackBg}`}>
        {/* Thumb */}
        <View
          className={`w-6 h-6 rounded-full bg-white shadow-card ${thumbPosition}`}
        />
      </View>
    </Pressable>
  );
}
