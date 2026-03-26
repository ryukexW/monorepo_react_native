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
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { registerSchema, type RegisterInput } from "@voir-ensemble/shared";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Registration screen
// ---------------------------------------------------------------------------

export default function RegisterScreen() {
  const router = useRouter();
  const { supabase } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [form, setForm] = useState<RegisterInput>({
    name: "",
    email: "",
    password: "",
    pronouns: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof RegisterInput, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const pronounsRef = useRef<TextInput>(null);

  const updateField = useCallback(
    (field: keyof RegisterInput, value: string) => {
      setForm((prev) => ({ ...prev, [field]: value }));
      if (errors[field]) {
        setErrors((prev) => ({ ...prev, [field]: undefined }));
      }
    },
    [errors],
  );

  const handleSubmit = useCallback(async () => {
    setErrors({});
    const result = registerSchema.safeParse(form);
    if (!result.success) {
      const fieldErrors: typeof errors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof RegisterInput;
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
      const { error } = await supabase.auth.signUp({
        email: result.data.email,
        password: result.data.password,
        options: {
          data: {
            display_name: result.data.name,
            pronouns: result.data.pronouns ?? null,
          },
        },
      });

      if (error) {
        Alert.alert("Erreur d'inscription", error.message);
        AccessibilityInfo.announceForAccessibility(
          "Erreur d'inscription. " + error.message,
        );
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error,
        );
      } else {
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
        AccessibilityInfo.announceForAccessibility(
          "Inscription reussie. Verifiez votre email.",
        );
        router.push("/(auth)/verify-email");
      }
    } catch {
      Alert.alert("Erreur", "Impossible de creer le compte. Veuillez reessayer.");
    } finally {
      setIsSubmitting(false);
    }
  }, [form, supabase, router]);

  const inputBg = darkMode ? "bg-neutral-800" : "bg-neutral-50";
  const inputText = darkMode ? "text-neutral-100" : "text-neutral-900";
  const inputBorder = darkMode ? "border-neutral-700" : "border-neutral-200";
  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";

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
          <View className="mb-8" accessible accessibilityRole="header">
            <Text variant="heading" className="mb-2">
              Creer un compte
            </Text>
            <Text variant="body" className="text-neutral-500">
              Rejoignez la communaute Voir Ensemble
            </Text>
          </View>

          {/* Name */}
          <View className="mb-4">
            <Text variant="label" className="mb-2" nativeID="name-label">
              Nom complet
            </Text>
            <TextInput
              className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
              value={form.name}
              onChangeText={(v) => updateField("name", v)}
              placeholder="Votre nom"
              placeholderTextColor="#A3A3A3"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              onSubmitEditing={() => pronounsRef.current?.focus()}
              accessibilityLabel="Nom complet"
              accessibilityHint="Entrez votre nom complet"
              accessibilityLabelledBy="name-label"
              editable={!isSubmitting}
            />
            {errors.name && (
              <Text
                variant="caption"
                className="text-danger-500 mt-1"
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
              >
                {errors.name}
              </Text>
            )}
          </View>

          {/* Pronouns */}
          <View className="mb-4">
            <Text variant="label" className="mb-2" nativeID="pronouns-label">
              Pronoms (optionnel)
            </Text>
            <TextInput
              ref={pronounsRef}
              className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
              value={form.pronouns ?? ""}
              onChangeText={(v) => updateField("pronouns", v)}
              placeholder="il/lui, elle, iel..."
              placeholderTextColor="#A3A3A3"
              autoCapitalize="none"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              accessibilityLabel="Pronoms"
              accessibilityHint="Optionnel. Entrez vos pronoms preferes"
              accessibilityLabelledBy="pronouns-label"
              editable={!isSubmitting}
            />
          </View>

          {/* Email */}
          <View className="mb-4">
            <Text variant="label" className="mb-2" nativeID="register-email-label">
              Email
            </Text>
            <TextInput
              ref={emailRef}
              className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
              value={form.email}
              onChangeText={(v) => updateField("email", v)}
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
              accessibilityLabelledBy="register-email-label"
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

          {/* Password */}
          <View className="mb-6">
            <Text variant="label" className="mb-2" nativeID="register-password-label">
              Mot de passe
            </Text>
            <TextInput
              ref={passwordRef}
              className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
              value={form.password}
              onChangeText={(v) => updateField("password", v)}
              placeholder="Minimum 8 caracteres"
              placeholderTextColor="#A3A3A3"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password-new"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              accessibilityLabel="Mot de passe"
              accessibilityHint="Minimum 8 caracteres, une majuscule, une minuscule, un chiffre et un caractere special"
              accessibilityLabelledBy="register-password-label"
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
            <Text variant="caption" className="text-neutral-400 mt-1">
              Minimum 8 caracteres, 1 majuscule, 1 minuscule, 1 chiffre, 1 special
            </Text>
          </View>

          {/* Submit */}
          <Pressable
            className={`min-h-touch-lg rounded-button items-center justify-center mb-4 ${
              isSubmitting ? "bg-beneficiary-300" : "bg-beneficiary-500"
            }`}
            onPress={handleSubmit}
            disabled={isSubmitting}
            accessibilityRole="button"
            accessibilityLabel={isSubmitting ? "Inscription en cours" : "Continuer"}
            accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
          >
            <Text variant="label" className="text-white">
              {isSubmitting ? "Inscription en cours..." : "Continuer"}
            </Text>
          </Pressable>

          {/* Back to login */}
          <Pressable
            className="min-h-touch items-center justify-center"
            onPress={() => router.back()}
            accessibilityRole="link"
            accessibilityLabel="Retour a la connexion"
          >
            <Text variant="body" className="text-beneficiary-500">
              Deja un compte ? Connectez-vous
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
