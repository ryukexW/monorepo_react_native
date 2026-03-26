import React, { useState, useRef, useCallback } from "react";
import {
  View,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  AccessibilityInfo,
  Alert,
} from "react-native";
import { useRouter, Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { loginSchema, type LoginInput } from "@voir-ensemble/shared";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Login screen
// ---------------------------------------------------------------------------

export default function LoginScreen() {
  const router = useRouter();
  const { supabase } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof LoginInput, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordRef = useRef<TextInput>(null);

  // -- Social login handlers ------------------------------------------------

  const handleSocialLogin = useCallback(
    async (provider: "google" | "apple" | "facebook") => {
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const { error } = await supabase.auth.signInWithOAuth({
          provider,
          options: { redirectTo: "voir-ensemble://auth/callback" },
        });
        if (error) {
          Alert.alert("Erreur", error.message);
          AccessibilityInfo.announceForAccessibility(
            `Erreur de connexion avec ${provider}`,
          );
        }
      } catch {
        Alert.alert("Erreur", "Une erreur est survenue. Veuillez reessayer.");
      }
    },
    [supabase],
  );

  // -- Email/password submit ------------------------------------------------

  const handleSubmit = useCallback(async () => {
    setErrors({});
    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      const fieldErrors: typeof errors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof LoginInput;
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      const firstError = Object.values(fieldErrors)[0];
      if (firstError) {
        AccessibilityInfo.announceForAccessibility(firstError);
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: result.data.email,
        password: result.data.password,
      });
      if (error) {
        Alert.alert("Erreur de connexion", error.message);
        AccessibilityInfo.announceForAccessibility(
          "Erreur de connexion. " + error.message,
        );
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error,
        );
      } else {
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
        AccessibilityInfo.announceForAccessibility("Connexion reussie.");
      }
    } catch {
      Alert.alert("Erreur", "Impossible de se connecter. Veuillez reessayer.");
    } finally {
      setIsSubmitting(false);
    }
  }, [email, password, supabase]);

  // -- Render ---------------------------------------------------------------

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const inputBg = darkMode ? "bg-neutral-800" : "bg-neutral-50";
  const inputText = darkMode ? "text-neutral-100" : "text-neutral-900";
  const inputBorder = darkMode ? "border-neutral-700" : "border-neutral-200";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 py-8"
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View className="items-center mb-8" accessible accessibilityRole="header">
            <Text variant="heading" className="text-beneficiary-500 mb-2">
              Voir Ensemble
            </Text>
            <Text variant="body" className="text-center text-neutral-500">
              Connectez-vous pour continuer
            </Text>
          </View>

          {/* Social buttons */}
          <View className="gap-3 mb-6">
            <Pressable
              className={`${cardBg} flex-row items-center justify-center min-h-touch rounded-button border ${inputBorder} px-4`}
              onPress={() => handleSocialLogin("google")}
              accessibilityRole="button"
              accessibilityLabel="Se connecter avec Google"
              accessibilityHint="Ouvre la connexion Google"
            >
              <Text variant="label" className="ml-3">
                Continuer avec Google
              </Text>
            </Pressable>

            {Platform.OS === "ios" && (
              <Pressable
                className={`bg-neutral-900 flex-row items-center justify-center min-h-touch rounded-button px-4`}
                onPress={() => handleSocialLogin("apple")}
                accessibilityRole="button"
                accessibilityLabel="Se connecter avec Apple"
                accessibilityHint="Ouvre la connexion Apple"
              >
                <Text variant="label" className="text-white ml-3">
                  Continuer avec Apple
                </Text>
              </Pressable>
            )}

            <Pressable
              className="bg-[#1877F2] flex-row items-center justify-center min-h-touch rounded-button px-4"
              onPress={() => handleSocialLogin("facebook")}
              accessibilityRole="button"
              accessibilityLabel="Se connecter avec Facebook"
              accessibilityHint="Ouvre la connexion Facebook"
            >
              <Text variant="label" className="text-white ml-3">
                Continuer avec Facebook
              </Text>
            </Pressable>
          </View>

          {/* Divider */}
          <View className="flex-row items-center mb-6" accessible={false}>
            <View className={`flex-1 h-px ${darkMode ? "bg-neutral-700" : "bg-neutral-200"}`} />
            <Text variant="caption" className="mx-4 text-neutral-400">
              ou
            </Text>
            <View className={`flex-1 h-px ${darkMode ? "bg-neutral-700" : "bg-neutral-200"}`} />
          </View>

          {/* Email field */}
          <View className="mb-4">
            <Text
              variant="label"
              className="mb-2"
              accessibilityRole="text"
              nativeID="email-label"
            >
              Email
            </Text>
            <TextInput
              className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
              value={email}
              onChangeText={setEmail}
              placeholder="votre@email.fr"
              placeholderTextColor="#A3A3A3"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              accessibilityLabel="Adresse email"
              accessibilityHint="Entrez votre adresse email"
              accessibilityLabelledBy="email-label"
              accessibilityState={{ disabled: isSubmitting }}
              editable={!isSubmitting}
            />
            {errors.email && (
              <Text
                variant="caption"
                className="text-danger-500 mt-1"
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
              >
                {errors.email}
              </Text>
            )}
          </View>

          {/* Password field */}
          <View className="mb-6">
            <Text
              variant="label"
              className="mb-2"
              nativeID="password-label"
            >
              Mot de passe
            </Text>
            <TextInput
              ref={passwordRef}
              className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
              value={password}
              onChangeText={setPassword}
              placeholder="Votre mot de passe"
              placeholderTextColor="#A3A3A3"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              accessibilityLabel="Mot de passe"
              accessibilityHint="Entrez votre mot de passe"
              accessibilityLabelledBy="password-label"
              accessibilityState={{ disabled: isSubmitting }}
              editable={!isSubmitting}
            />
            {errors.password && (
              <Text
                variant="caption"
                className="text-danger-500 mt-1"
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
              >
                {errors.password}
              </Text>
            )}
          </View>

          {/* Submit button */}
          <Pressable
            className={`min-h-touch-lg rounded-button items-center justify-center mb-4 ${
              isSubmitting ? "bg-beneficiary-300" : "bg-beneficiary-500"
            }`}
            onPress={handleSubmit}
            disabled={isSubmitting}
            accessibilityRole="button"
            accessibilityLabel={isSubmitting ? "Connexion en cours" : "Se connecter"}
            accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
          >
            <Text variant="label" className="text-white">
              {isSubmitting ? "Connexion en cours..." : "Se connecter"}
            </Text>
          </Pressable>

          {/* Register link */}
          <View className="items-center mt-4">
            <Link href="/(auth)/register" asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Creer un compte. Inscrivez-vous"
                accessibilityHint="Navigue vers l'ecran d'inscription"
                className="min-h-touch items-center justify-center"
              >
                <Text variant="body" className="text-beneficiary-500">
                  Pas encore de compte ?{" "}
                  <Text variant="label" className="text-beneficiary-600">
                    Inscrivez-vous
                  </Text>
                </Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
