import React, { useState, useCallback } from "react";
import { View, Pressable, ScrollView, AccessibilityInfo } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { CHARTER_RULES, CHARTER_VERSION } from "@voir-ensemble/shared";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Community charter -- 7 rules + 2 mandatory checkboxes
// ---------------------------------------------------------------------------

export default function CharterScreen() {
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode, audioAssistance } = useAccessibilityContext();

  const [acceptRules, setAcceptRules] = useState(false);
  const [acceptData, setAcceptData] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);

  const speakRule = useCallback(
    async (rule: string, index: number) => {
      await Speech.stop();
      setSpeakingIndex(index);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Speech.speak(rule, {
        language: "fr-FR",
        rate: 0.85,
        onDone: () => setSpeakingIndex(null),
        onStopped: () => setSpeakingIndex(null),
      });
    },
    [],
  );

  const handleToggleRules = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = !acceptRules;
    setAcceptRules(next);
    AccessibilityInfo.announceForAccessibility(
      next
        ? "Regles de la communaute acceptees"
        : "Acceptation des regles retiree",
    );
  }, [acceptRules]);

  const handleToggleData = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = !acceptData;
    setAcceptData(next);
    AccessibilityInfo.announceForAccessibility(
      next
        ? "Traitement des donnees accepte"
        : "Acceptation du traitement des donnees retiree",
    );
  }, [acceptData]);

  const handleSubmit = useCallback(async () => {
    if (!acceptRules || !acceptData || !user) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from("community_charter_acceptances")
        .insert({
          user_id: user.id,
          charter_version: CHARTER_VERSION,
        });

      if (error) {
        AccessibilityInfo.announceForAccessibility(
          "Erreur lors de l'enregistrement.",
        );
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error,
        );
        return;
      }

      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      );
      AccessibilityInfo.announceForAccessibility("Charte acceptee.");
      router.push("/(auth)/profile-setup");
    } catch {
      AccessibilityInfo.announceForAccessibility("Erreur. Veuillez reessayer.");
    } finally {
      setIsSubmitting(false);
    }
  }, [acceptRules, acceptData, user, supabase, router]);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 py-8"
      >
        {/* Header */}
        <View className="mb-6" accessible accessibilityRole="header">
          <Text variant="heading" className="mb-2">
            Charte de la communaute
          </Text>
          <Text variant="body" className="text-neutral-500">
            Veuillez lire et accepter les regles de la communaute Voir Ensemble
          </Text>
        </View>

        {/* Rules list */}
        <View className="gap-3 mb-8">
          {CHARTER_RULES.map((rule, index) => (
            <View
              key={index}
              className={`${cardBg} rounded-card p-4 flex-row items-start border ${borderColor}`}
              accessible
              accessibilityLabel={`Regle ${index + 1}. ${rule}`}
            >
              <View className="w-8 h-8 rounded-full bg-beneficiary-100 items-center justify-center mr-3 mt-0.5">
                <Text variant="label" className="text-beneficiary-600">
                  {index + 1}
                </Text>
              </View>
              <Text variant="body" className="flex-1 leading-6">
                {rule}
              </Text>
              {/* TTS button */}
              <Pressable
                className="min-w-touch min-h-touch items-center justify-center ml-2"
                onPress={() => speakRule(rule, index)}
                accessibilityRole="button"
                accessibilityLabel={`Ecouter la regle ${index + 1}`}
                accessibilityState={{ busy: speakingIndex === index }}
              >
                <Text
                  variant="label"
                  className={
                    speakingIndex === index
                      ? "text-beneficiary-500"
                      : "text-neutral-400"
                  }
                >
                  {speakingIndex === index ? "..." : "🔊"}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>

        {/* Checkboxes */}
        <View className="gap-4 mb-8">
          {/* Accept rules */}
          <Pressable
            className="flex-row items-start"
            onPress={handleToggleRules}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acceptRules }}
            accessibilityLabel="J'ai lu et j'accepte les regles de la communaute Voir Ensemble"
          >
            <View
              className={`w-6 h-6 rounded border-2 items-center justify-center mr-3 mt-0.5 ${
                acceptRules
                  ? "bg-beneficiary-500 border-beneficiary-500"
                  : borderColor
              }`}
            >
              {acceptRules && (
                <Text variant="caption" className="text-white font-bold">
                  OK
                </Text>
              )}
            </View>
            <Text variant="body" className="flex-1">
              J'ai lu et j'accepte les regles de la communaute Voir Ensemble.
            </Text>
          </Pressable>

          {/* Accept data processing */}
          <Pressable
            className="flex-row items-start"
            onPress={handleToggleData}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acceptData }}
            accessibilityLabel="J'accepte le traitement de mes donnees personnelles conformement a la politique de confidentialite"
          >
            <View
              className={`w-6 h-6 rounded border-2 items-center justify-center mr-3 mt-0.5 ${
                acceptData
                  ? "bg-beneficiary-500 border-beneficiary-500"
                  : borderColor
              }`}
            >
              {acceptData && (
                <Text variant="caption" className="text-white font-bold">
                  OK
                </Text>
              )}
            </View>
            <Text variant="body" className="flex-1">
              J'accepte le traitement de mes donnees personnelles conformement a
              la politique de confidentialite.
            </Text>
          </Pressable>
        </View>

        {/* Submit */}
        <Pressable
          className={`min-h-touch-lg rounded-button items-center justify-center ${
            acceptRules && acceptData && !isSubmitting
              ? "bg-beneficiary-500"
              : "bg-neutral-300"
          }`}
          onPress={handleSubmit}
          disabled={!acceptRules || !acceptData || isSubmitting}
          accessibilityRole="button"
          accessibilityLabel="Accepter la charte et continuer"
          accessibilityState={{
            disabled: !acceptRules || !acceptData || isSubmitting,
            busy: isSubmitting,
          }}
        >
          <Text variant="label" className="text-white">
            {isSubmitting ? "Enregistrement..." : "Accepter et continuer"}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
