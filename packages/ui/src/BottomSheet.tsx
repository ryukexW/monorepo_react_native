import React, { useCallback, useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Pressable,
  View,
  AccessibilityInfo,
} from "react-native";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BottomSheetProps {
  /** Whether the sheet is visible. */
  visible: boolean;
  /** Called when user dismisses (drag down, backdrop, X). */
  onClose: () => void;
  /** Title for screen reader announcement. */
  title?: string;
  /** Content rendered inside the sheet. */
  children: React.ReactNode;
  /** Sheet height as fraction of screen height. Defaults to 0.5 (50%). */
  heightFraction?: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  heightFraction = 0.5,
}: BottomSheetProps) {
  const { darkMode } = useAccessibilityContext();
  const screenHeight = Dimensions.get("window").height;
  const sheetHeight = screenHeight * heightFraction;

  const translateY = useRef(new Animated.Value(sheetHeight)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  // -- Animate in/out -------------------------------------------------------

  useEffect(() => {
    if (visible) {
      AccessibilityInfo.announceForAccessibility(
        title ? `Panneau ouvert: ${title}` : "Panneau ouvert",
      );
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          damping: 20,
          stiffness: 150,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: sheetHeight,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, sheetHeight, translateY, backdropOpacity]);

  // -- Pan responder for drag-to-close -------------------------------------

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 5,
      onPanResponderMove: (_, gesture) => {
        if (gesture.dy > 0) {
          translateY.setValue(gesture.dy);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy > sheetHeight * 0.3 || gesture.vy > 0.5) {
          handleClose();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 20,
            stiffness: 150,
          }).start();
        }
      },
    }),
  ).current;

  const handleClose = useCallback(() => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: sheetHeight,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => onClose());
  }, [onClose, sheetHeight, translateY, backdropOpacity]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
      statusBarTranslucent
      accessibilityViewIsModal
    >
      {/* Backdrop */}
      <Pressable
        onPress={handleClose}
        className="flex-1"
        accessibilityRole="button"
        accessibilityLabel="Fermer le panneau"
      >
        <Animated.View
          className="absolute inset-0 bg-black/50"
          style={{ opacity: backdropOpacity }}
        />
      </Pressable>

      {/* Sheet */}
      <Animated.View
        style={{
          height: sheetHeight,
          transform: [{ translateY }],
        }}
        className={`absolute bottom-0 left-0 right-0 rounded-t-sheet ${
          darkMode ? "bg-surface-dark-card" : "bg-surface-white"
        } shadow-sheet`}
        accessibilityRole="alert"
        accessibilityLabel={title ?? "Panneau inferieur"}
      >
        {/* Drag handle */}
        <View
          {...panResponder.panHandlers}
          className="items-center pt-3 pb-2"
          accessibilityElementsHidden
        >
          <View
            className={`w-10 h-1 rounded-full ${
              darkMode ? "bg-neutral-600" : "bg-neutral-300"
            }`}
          />
        </View>

        {/* Close button */}
        <View className="absolute top-2 right-2 z-10">
          <Pressable
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Fermer"
            className="min-w-touch min-h-touch items-center justify-center"
          >
            <Text
              variant="body"
              className={darkMode ? "text-neutral-400" : "text-neutral-500"}
            >
              {"\u2715"}
            </Text>
          </Pressable>
        </View>

        {/* Content */}
        <View className="flex-1 px-4 pb-6">{children}</View>
      </Animated.View>
    </Modal>
  );
}
