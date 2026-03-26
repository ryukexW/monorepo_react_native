import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  View,
  TextInput,
  Pressable,
  AccessibilityInfo,
  Alert,
  Modal,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// 4-digit OTP verification
// ---------------------------------------------------------------------------

const OTP_LENGTH = 4;

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { supabase } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRefs = useRef<(TextInput | null)[]>([]);

  // Auto-focus first input on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      inputRefs.current[0]?.focus();
      AccessibilityInfo.announceForAccessibility(
        "Entrez le code de verification a 4 chiffres envoye par email.",
      );
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  const handleDigitChange = useCallback(
    (index: number, value: string) => {
      // Only accept digits
      const digit = value.replace(/[^0-9]/g, "").slice(-1);
      const newDigits = [...digits];
      newDigits[index] = digit;
      setDigits(newDigits);
      setError(null);

      if (digit && index < OTP_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }

      // Auto-submit when all digits are filled
      if (digit && index === OTP_LENGTH - 1) {
        const code = newDigits.join("");
        if (code.length === OTP_LENGTH) {
          handleVerify(code);
        }
      }
    },
    [digits],
  );

  const handleKeyPress = useCallback(
    (index: number, key: string) => {
      if (key === "Backspace" && !digits[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
        const newDigits = [...digits];
        newDigits[index - 1] = "";
        setDigits(newDigits);
      }
    },
    [digits],
  );

  const handleVerify = useCallback(
    async (code: string) => {
      setIsSubmitting(true);
      setError(null);
      try {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          type: "email",
          token: code,
          email: "", // The session email is used automatically
        });
        if (verifyError) {
          setError("Code invalide. Veuillez reessayer.");
          AccessibilityInfo.announceForAccessibility("Code invalide.");
          await Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Error,
          );
        } else {
          await Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success,
          );
          AccessibilityInfo.announceForAccessibility(
            "Email verifie avec succes.",
          );
          setShowSuccess(true);
          setTimeout(() => {
            setShowSuccess(false);
            router.push("/(auth)/audio-guide");
          }, 2000);
        }
      } catch {
        setError("Erreur de verification. Veuillez reessayer.");
      } finally {
        setIsSubmitting(false);
      }
    },
    [supabase, router],
  );

  const handleResend = useCallback(async () => {
    try {
      await supabase.auth.resend({ type: "signup", email: "" });
      Alert.alert("Code renvoye", "Un nouveau code a ete envoye a votre email.");
      AccessibilityInfo.announceForAccessibility("Un nouveau code a ete envoye.");
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      Alert.alert("Erreur", "Impossible de renvoyer le code.");
    }
  }, [supabase]);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const inputBg = darkMode ? "bg-neutral-800" : "bg-white";
  const inputBorder = darkMode ? "border-neutral-600" : "border-neutral-300";
  const inputText = darkMode ? "text-neutral-100" : "text-neutral-900";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      <View className="flex-1 px-6 py-8 items-center justify-center">
        {/* Header */}
        <View className="mb-8 items-center" accessible accessibilityRole="header">
          <Text variant="heading" className="mb-2 text-center">
            Verification de l'email
          </Text>
          <Text variant="body" className="text-center text-neutral-500">
            Entrez le code a 4 chiffres envoye a votre adresse email
          </Text>
        </View>

        {/* OTP Inputs */}
        <View
          className="flex-row gap-4 mb-6"
          accessible
          accessibilityLabel={`Code de verification. ${digits.filter(Boolean).length} chiffres sur ${OTP_LENGTH} entres.`}
        >
          {digits.map((digit, index) => (
            <TextInput
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              className={`w-16 h-16 text-center text-heading rounded-card border-2 ${
                digit ? "border-beneficiary-500" : inputBorder
              } ${inputBg} ${inputText}`}
              value={digit}
              onChangeText={(v) => handleDigitChange(index, v)}
              onKeyPress={({ nativeEvent }) =>
                handleKeyPress(index, nativeEvent.key)
              }
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
              accessibilityLabel={`Chiffre ${index + 1} sur ${OTP_LENGTH}`}
              accessibilityHint="Entrez un chiffre"
              accessibilityState={{ disabled: isSubmitting }}
              editable={!isSubmitting}
            />
          ))}
        </View>

        {/* Error */}
        {error && (
          <Text
            variant="body"
            className="text-danger-500 mb-4 text-center"
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
          >
            {error}
          </Text>
        )}

        {/* Verify button */}
        <Pressable
          className={`w-full min-h-touch-lg rounded-button items-center justify-center mb-4 ${
            isSubmitting || digits.some((d) => !d)
              ? "bg-beneficiary-300"
              : "bg-beneficiary-500"
          }`}
          onPress={() => handleVerify(digits.join(""))}
          disabled={isSubmitting || digits.some((d) => !d)}
          accessibilityRole="button"
          accessibilityLabel="Verifier le code"
          accessibilityState={{
            disabled: isSubmitting || digits.some((d) => !d),
            busy: isSubmitting,
          }}
        >
          <Text variant="label" className="text-white">
            {isSubmitting ? "Verification..." : "Verifier"}
          </Text>
        </Pressable>

        {/* Resend */}
        <Pressable
          className="min-h-touch items-center justify-center"
          onPress={handleResend}
          accessibilityRole="button"
          accessibilityLabel="Renvoyer le code de verification"
        >
          <Text variant="body" className="text-beneficiary-500">
            Renvoyer le code
          </Text>
        </Pressable>
      </View>

      {/* Success modal */}
      <Modal
        visible={showSuccess}
        transparent
        animationType="fade"
        accessibilityViewIsModal
      >
        <View className="flex-1 items-center justify-center bg-black/50">
          <View className={`${inputBg} rounded-card p-8 mx-8 items-center`}>
            <View className="w-20 h-20 rounded-full bg-success-100 items-center justify-center mb-4">
              <Text variant="heading" className="text-success-600">
                OK
              </Text>
            </View>
            <Text
              variant="subheading"
              className="text-center mb-2"
              accessibilityRole="alert"
            >
              Email verifie !
            </Text>
            <Text variant="body" className="text-center text-neutral-500">
              Votre adresse email a ete verifiee avec succes.
            </Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
