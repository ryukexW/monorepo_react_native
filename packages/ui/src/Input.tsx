import React, { useCallback, useRef, useState } from "react";
import {
  TextInput,
  View,
  Pressable,
  type TextInputProps,
  AccessibilityInfo,
} from "react-native";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface InputProps extends Omit<TextInputProps, "className"> {
  /** Label displayed above the input. */
  label: string;
  /** Error message to display and announce. */
  error?: string;
  /** Helper text below the input. */
  helperText?: string;
  /** Show a microphone button for voice input. */
  showVoiceInput?: boolean;
  /** Called when user taps the microphone button. Parent handles recording. */
  onVoicePress?: () => void;
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Microphone icon (simple SVG-free version)
// ---------------------------------------------------------------------------

function MicIcon({ color }: { color: string }) {
  return (
    <Text variant="body" className={color}>
      {"\u{1F3A4}"}
    </Text>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function Input({
  label,
  error,
  helperText,
  showVoiceInput = false,
  onVoicePress,
  className = "",
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  editable = true,
  ...rest
}: InputProps) {
  const { darkMode, textSize } = useAccessibilityContext();
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const handleFocus = useCallback(() => setIsFocused(true), []);
  const handleBlur = useCallback(() => setIsFocused(false), []);

  // Announce errors to screen reader
  const handleError = useCallback((msg: string) => {
    AccessibilityInfo.announceForAccessibility(msg);
  }, []);

  React.useEffect(() => {
    if (error) {
      handleError(error);
    }
  }, [error, handleError]);

  // Determine font size class based on text size preference
  const inputTextClass =
    textSize === "very_large"
      ? "text-body-xl"
      : textSize === "large"
        ? "text-body-lg"
        : "text-body";

  const borderColor = error
    ? "border-danger-500"
    : isFocused
      ? "border-beneficiary-500"
      : darkMode
        ? "border-neutral-600"
        : "border-neutral-300";

  const bgColor = darkMode ? "bg-surface-dark-card" : "bg-surface-white";
  const textColor = darkMode ? "text-neutral-100" : "text-neutral-900";
  const placeholderColor = darkMode ? "#A3A3A3" : "#737373";

  return (
    <View className={`${className}`}>
      {/* Label */}
      <Text
        variant="label"
        className={`mb-1.5 ${darkMode ? "text-neutral-200" : "text-neutral-700"}`}
        accessibilityRole="text"
      >
        {label}
      </Text>

      {/* Input row */}
      <View
        className={`flex-row items-center rounded-input border-2 ${borderColor} ${bgColor} min-h-touch px-3`}
      >
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={placeholderColor}
          secureTextEntry={secureTextEntry}
          editable={editable}
          onFocus={handleFocus}
          onBlur={handleBlur}
          accessibilityLabel={label}
          accessibilityRole="text"
          accessibilityState={{
            disabled: !editable,
          }}
          accessibilityHint={error ? `Erreur: ${error}` : undefined}
          className={`flex-1 py-2.5 ${inputTextClass} ${textColor}`}
          {...rest}
        />

        {showVoiceInput && (
          <Pressable
            onPress={onVoicePress}
            accessibilityRole="button"
            accessibilityLabel="Saisie vocale"
            accessibilityHint="Appuyez pour dicter votre texte"
            className="ml-2 min-w-touch min-h-touch items-center justify-center"
          >
            <MicIcon color={darkMode ? "text-beneficiary-300" : "text-beneficiary-500"} />
          </Pressable>
        )}
      </View>

      {/* Error */}
      {error && (
        <Text
          variant="caption"
          className="mt-1 text-danger-500"
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
        >
          {error}
        </Text>
      )}

      {/* Helper text */}
      {helperText && !error && (
        <Text
          variant="caption"
          className={`mt-1 ${darkMode ? "text-neutral-400" : "text-neutral-500"}`}
        >
          {helperText}
        </Text>
      )}
    </View>
  );
}
