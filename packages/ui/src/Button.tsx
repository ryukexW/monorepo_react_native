import React, { useCallback } from "react";
import {
  Pressable,
  type PressableProps,
  ActivityIndicator,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ButtonVariant = "filled" | "outlined" | "ghost";
export type ButtonColor = "primary" | "secondary" | "danger" | "neutral";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<PressableProps, "children"> {
  /** Visual variant. Defaults to "filled". */
  variant?: ButtonVariant;
  /** Color scheme. Defaults to "primary" (orange for beneficiary). */
  color?: ButtonColor;
  /** Size. "lg" ensures minimum 44px touch target. Defaults to "lg". */
  size?: ButtonSize;
  /** Button label text. */
  label: string;
  /** Optional icon rendered before label. */
  iconLeft?: React.ReactNode;
  /** Optional icon rendered after label. */
  iconRight?: React.ReactNode;
  /** Show a loading spinner and disable press. */
  loading?: boolean;
  /** NativeWind className override. */
  className?: string;
  /** Whether to trigger haptic feedback on press. Defaults to true. */
  haptic?: boolean;
}

// ---------------------------------------------------------------------------
// Colour tokens
// ---------------------------------------------------------------------------

const FILLED_BG: Record<ButtonColor, string> = {
  primary: "bg-beneficiary-500",
  secondary: "bg-volunteer-500",
  danger: "bg-danger-500",
  neutral: "bg-neutral-800",
};

const FILLED_PRESSED_BG: Record<ButtonColor, string> = {
  primary: "bg-beneficiary-700",
  secondary: "bg-volunteer-700",
  danger: "bg-danger-700",
  neutral: "bg-neutral-900",
};

const OUTLINED_BORDER: Record<ButtonColor, string> = {
  primary: "border-beneficiary-500",
  secondary: "border-volunteer-500",
  danger: "border-danger-500",
  neutral: "border-neutral-800",
};

const TEXT_COLOR_FILLED = "text-white";

const TEXT_COLOR_OUTLINED: Record<ButtonColor, string> = {
  primary: "text-beneficiary-600",
  secondary: "text-volunteer-600",
  danger: "text-danger-600",
  neutral: "text-neutral-800",
};

const TEXT_COLOR_GHOST: Record<ButtonColor, string> = {
  primary: "text-beneficiary-600",
  secondary: "text-volunteer-600",
  danger: "text-danger-600",
  neutral: "text-neutral-700",
};

// ---------------------------------------------------------------------------
// Size tokens
// ---------------------------------------------------------------------------

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3 py-2",
  md: "min-h-[40px] px-4 py-2.5",
  lg: "min-h-touch px-6 py-3",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function Button({
  variant = "filled",
  color = "primary",
  size = "lg",
  label,
  iconLeft,
  iconRight,
  loading = false,
  disabled = false,
  haptic = true,
  className = "",
  onPress,
  accessibilityLabel,
  accessibilityHint,
  ...rest
}: ButtonProps) {
  const { darkMode } = useAccessibilityContext();
  const isDisabled = disabled || loading;

  const handlePress = useCallback(
    (e: Parameters<NonNullable<PressableProps["onPress"]>>[0]) => {
      if (haptic) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      onPress?.(e);
    },
    [haptic, onPress],
  );

  // -- Resolve classes per variant --

  const resolveContainerClasses = (pressed: boolean): string => {
    const base = `flex-row items-center justify-center rounded-button ${SIZE_CLASSES[size]}`;
    const opacity = isDisabled ? "opacity-50" : "";

    if (variant === "filled") {
      const bg = pressed && !isDisabled
        ? FILLED_PRESSED_BG[color]
        : FILLED_BG[color];
      return `${base} ${bg} ${opacity}`;
    }
    if (variant === "outlined") {
      const border = OUTLINED_BORDER[color];
      const bg = pressed && !isDisabled
        ? darkMode ? "bg-neutral-800" : "bg-neutral-100"
        : "bg-transparent";
      return `${base} border-2 ${border} ${bg} ${opacity}`;
    }
    // ghost
    const bg = pressed && !isDisabled
      ? darkMode ? "bg-neutral-800" : "bg-neutral-100"
      : "bg-transparent";
    return `${base} ${bg} ${opacity}`;
  };

  const textColorClass = (): string => {
    if (variant === "filled") return TEXT_COLOR_FILLED;
    if (variant === "outlined") return TEXT_COLOR_OUTLINED[color];
    return TEXT_COLOR_GHOST[color];
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{
        disabled: isDisabled,
        busy: loading,
      }}
      className={`${className}`}
      {...rest}
    >
      {({ pressed }) => (
        <View className={resolveContainerClasses(pressed)}>
          {loading ? (
            <ActivityIndicator
              size="small"
              color={variant === "filled" ? "#FFFFFF" : undefined}
              className="mr-2"
            />
          ) : iconLeft ? (
            <View className="mr-2" accessibilityElementsHidden>
              {iconLeft}
            </View>
          ) : null}

          <Text
            variant="label"
            className={textColorClass()}
            accessibilityRole="text"
          >
            {label}
          </Text>

          {iconRight && !loading ? (
            <View className="ml-2" accessibilityElementsHidden>
              {iconRight}
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}
