import React from "react";
import { Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RadioCardProps {
  /** Whether this card is currently selected. */
  selected: boolean;
  /** Called when the card is pressed. */
  onSelect: () => void;
  /** Primary label. */
  label: string;
  /** Optional description below the label. */
  description?: string;
  /** Optional icon/illustration rendered to the left. */
  icon?: React.ReactNode;
  /** Disable interaction. */
  disabled?: boolean;
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function RadioCard({
  selected,
  onSelect,
  label,
  description,
  icon,
  disabled = false,
  className = "",
}: RadioCardProps) {
  const { darkMode } = useAccessibilityContext();

  const handlePress = () => {
    if (disabled) return;
    Haptics.selectionAsync().catch(() => {});
    onSelect();
  };

  const borderColor = selected
    ? "border-beneficiary-500"
    : darkMode
      ? "border-neutral-600"
      : "border-neutral-200";

  const bgColor = selected
    ? darkMode
      ? "bg-beneficiary-900/30"
      : "bg-beneficiary-50"
    : darkMode
      ? "bg-surface-dark-card"
      : "bg-surface-white";

  const opacity = disabled ? "opacity-50" : "";

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{
        selected,
        disabled,
      }}
      className={`flex-row items-center p-4 rounded-card border-2 ${borderColor} ${bgColor} ${opacity} min-h-touch ${className}`}
    >
      {/* Radio dot */}
      <View
        className={`w-6 h-6 rounded-full border-2 items-center justify-center mr-3 ${
          selected ? "border-beneficiary-500" : darkMode ? "border-neutral-500" : "border-neutral-300"
        }`}
        accessibilityElementsHidden
      >
        {selected && (
          <View className="w-3.5 h-3.5 rounded-full bg-beneficiary-500" />
        )}
      </View>

      {/* Icon */}
      {icon && (
        <View className="mr-3" accessibilityElementsHidden>
          {icon}
        </View>
      )}

      {/* Label + description */}
      <View className="flex-1">
        <Text
          variant="body"
          className={`font-medium ${darkMode ? "text-neutral-100" : "text-neutral-900"}`}
        >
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
    </Pressable>
  );
}
