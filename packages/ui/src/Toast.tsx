import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ToastType = "success" | "error" | "info";

export interface ToastProps {
  /** Whether the toast is visible. */
  visible: boolean;
  /** Type determines icon and colour. */
  type: ToastType;
  /** Message to display. */
  message: string;
  /** Called when the toast auto-dismisses or user dismisses. */
  onDismiss: () => void;
  /** Auto-dismiss delay in ms. Defaults to 4000. Set 0 to disable. */
  duration?: number;
}

// ---------------------------------------------------------------------------
// Icon / colour mapping
// ---------------------------------------------------------------------------

const TOAST_CONFIG: Record<
  ToastType,
  { icon: string; bg: string; darkBg: string; border: string; darkBorder: string }
> = {
  success: {
    icon: "\u2713",
    bg: "bg-success-50",
    darkBg: "bg-success-900",
    border: "border-success-500",
    darkBorder: "border-success-400",
  },
  error: {
    icon: "\u2717",
    bg: "bg-danger-50",
    darkBg: "bg-danger-900",
    border: "border-danger-500",
    darkBorder: "border-danger-400",
  },
  info: {
    icon: "\u2139",
    bg: "bg-volunteer-50",
    darkBg: "bg-volunteer-900",
    border: "border-volunteer-500",
    darkBorder: "border-volunteer-400",
  },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function Toast({
  visible,
  type,
  message,
  onDismiss,
  duration = 4000,
}: ToastProps) {
  const { darkMode } = useAccessibilityContext();
  const translateY = useRef(new Animated.Value(-100)).current;
  const [isRendered, setIsRendered] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const animateIn = useCallback(() => {
    setIsRendered(true);
    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
      damping: 15,
      stiffness: 150,
    }).start();
  }, [translateY]);

  const animateOut = useCallback(() => {
    Animated.timing(translateY, {
      toValue: -100,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setIsRendered(false);
      onDismiss();
    });
  }, [translateY, onDismiss]);

  useEffect(() => {
    if (visible) {
      animateIn();
      if (duration > 0) {
        timerRef.current = setTimeout(animateOut, duration);
      }
    } else if (isRendered) {
      animateOut();
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [visible, duration, animateIn, animateOut, isRendered]);

  if (!isRendered && !visible) return null;

  const config = TOAST_CONFIG[type];
  const bgClass = darkMode ? config.darkBg : config.bg;
  const borderClass = darkMode ? config.darkBorder : config.border;

  return (
    <Animated.View
      style={{ transform: [{ translateY }] }}
      className="absolute top-0 left-0 right-0 z-50 px-4 pt-14"
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      accessibilityLabel={message}
    >
      <Pressable
        onPress={animateOut}
        className={`flex-row items-center p-4 rounded-card border-l-4 ${borderClass} ${bgClass} shadow-toast`}
        accessibilityRole="button"
        accessibilityLabel={`${message}. Appuyez pour fermer.`}
      >
        {/* Icon */}
        <View
          className="w-8 h-8 rounded-full bg-white/20 items-center justify-center mr-3"
          accessibilityElementsHidden
        >
          <Text variant="body" className="font-bold">
            {config.icon}
          </Text>
        </View>

        {/* Message */}
        <Text variant="body-sm" className="flex-1">
          {message}
        </Text>
      </Pressable>
    </Animated.View>
  );
}
