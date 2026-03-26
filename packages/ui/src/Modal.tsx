import React, { useEffect } from "react";
import {
  Modal as RNModal,
  View,
  Pressable,
  AccessibilityInfo,
  type ModalProps as RNModalProps,
} from "react-native";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ModalProps {
  /** Whether the modal is visible. */
  visible: boolean;
  /** Called when the user requests dismissal (backdrop tap or X). */
  onClose: () => void;
  /** Modal title announced to screen reader. */
  title: string;
  /** Body content. */
  children: React.ReactNode;
  /** Optional illustration/icon rendered above the title. */
  illustration?: React.ReactNode;
  /** Optional footer with action buttons. */
  footer?: React.ReactNode;
  /** RN Modal animation type. Defaults to "fade". */
  animationType?: RNModalProps["animationType"];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function Modal({
  visible,
  onClose,
  title,
  children,
  illustration,
  footer,
  animationType = "fade",
}: ModalProps) {
  const { darkMode } = useAccessibilityContext();

  // Announce modal to screen reader on open
  useEffect(() => {
    if (visible) {
      AccessibilityInfo.announceForAccessibility(`Boite de dialogue ouverte: ${title}`);
    }
  }, [visible, title]);

  return (
    <RNModal
      visible={visible}
      transparent
      animationType={animationType}
      onRequestClose={onClose}
      statusBarTranslucent
      accessibilityViewIsModal
    >
      {/* Dimmed backdrop */}
      <Pressable
        onPress={onClose}
        className="flex-1 bg-black/50 items-center justify-center px-6"
        accessibilityRole="button"
        accessibilityLabel="Fermer la boite de dialogue"
      >
        {/* Modal content - stop propagation on press */}
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className={`w-full max-w-[400px] rounded-card p-6 ${
            darkMode ? "bg-surface-dark-card" : "bg-surface-white"
          } shadow-card`}
          accessibilityRole="alert"
          accessibilityLabel={title}
        >
          {/* Close button */}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fermer"
            className="absolute top-3 right-3 min-w-touch min-h-touch items-center justify-center z-10"
          >
            <Text
              variant="body"
              className={darkMode ? "text-neutral-400" : "text-neutral-500"}
            >
              {"\u2715"}
            </Text>
          </Pressable>

          {/* Illustration */}
          {illustration && (
            <View className="items-center mb-4" accessibilityElementsHidden>
              {illustration}
            </View>
          )}

          {/* Title */}
          <Text variant="heading" className="text-center mb-3">
            {title}
          </Text>

          {/* Body */}
          <View className="mb-4">{children}</View>

          {/* Footer actions */}
          {footer && <View className="mt-2">{footer}</View>}
        </Pressable>
      </Pressable>
    </RNModal>
  );
}
