import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Pressable, AccessibilityInfo } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";

// ---------------------------------------------------------------------------
// Audio guide -- gesture tutorial for visually impaired users
// ---------------------------------------------------------------------------

interface GestureStep {
  title: string;
  description: string;
  audioText: string;
}

const GESTURE_STEPS: GestureStep[] = [
  {
    title: "Double-tap pour parler",
    description:
      "Tapez deux fois rapidement sur l'ecran pour activer la commande vocale et faire lire le contenu a haute voix.",
    audioText:
      "Double-tapez rapidement sur l'ecran pour activer la commande vocale.",
  },
  {
    title: "Glissez a droite",
    description:
      "Faites glisser votre doigt de gauche a droite pour passer a l'element suivant sur l'ecran.",
    audioText:
      "Glissez votre doigt de gauche a droite pour passer a l'element suivant.",
  },
  {
    title: "Glissez vers le bas",
    description:
      "Faites glisser votre doigt de haut en bas pour sauter une section ou passer a la suite.",
    audioText:
      "Glissez de haut en bas pour sauter une section.",
  },
];

export default function AudioGuideScreen() {
  const router = useRouter();
  const { darkMode, audioAssistance } = useAccessibilityContext();

  const [currentStep, setCurrentStep] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      Speech.stop();
    };
  }, []);

  // Announce step to screen reader and optionally speak aloud
  useEffect(() => {
    const step = GESTURE_STEPS[currentStep];
    if (!step) return;

    AccessibilityInfo.announceForAccessibility(
      `Etape ${currentStep + 1} sur ${GESTURE_STEPS.length}. ${step.title}. ${step.description}`,
    );

    if (audioAssistance) {
      speakText(step.audioText);
    }
  }, [currentStep, audioAssistance]);

  const speakText = useCallback(async (text: string) => {
    await Speech.stop();
    setIsSpeaking(true);
    Speech.speak(text, {
      language: "fr-FR",
      rate: 0.9,
      onDone: () => {
        if (mountedRef.current) setIsSpeaking(false);
      },
      onStopped: () => {
        if (mountedRef.current) setIsSpeaking(false);
      },
    });
  }, []);

  const handleNext = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await Speech.stop();
    if (currentStep < GESTURE_STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      router.push("/(auth)/role-select");
    }
  }, [currentStep, router]);

  const handleSkip = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Speech.stop();
    AccessibilityInfo.announceForAccessibility("Guide audio passe.");
    router.push("/(auth)/role-select");
  }, [router]);

  const handleReplay = useCallback(async () => {
    const step = GESTURE_STEPS[currentStep];
    if (step) {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      speakText(step.audioText);
    }
  }, [currentStep, speakText]);

  const step = GESTURE_STEPS[currentStep];
  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      <View className="flex-1 px-6 py-8">
        {/* Header */}
        <View className="mb-2" accessible accessibilityRole="header">
          <Text variant="heading" className="mb-2">
            Guide des gestes
          </Text>
          <Text variant="body" className="text-neutral-500">
            Apprenez les gestes essentiels pour naviguer dans l'application
          </Text>
        </View>

        {/* Progress indicator */}
        <View
          className="flex-row gap-2 mb-8"
          accessible
          accessibilityLabel={`Etape ${currentStep + 1} sur ${GESTURE_STEPS.length}`}
        >
          {GESTURE_STEPS.map((_, index) => (
            <View
              key={index}
              className={`flex-1 h-1 rounded-full ${
                index <= currentStep ? "bg-beneficiary-500" : darkMode ? "bg-neutral-700" : "bg-neutral-200"
              }`}
            />
          ))}
        </View>

        {/* Step card */}
        {step && (
          <View
            className={`${cardBg} rounded-card p-6 mb-8 shadow-card`}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`${step.title}. ${step.description}`}
          >
            <View className="w-16 h-16 rounded-full bg-beneficiary-100 items-center justify-center mb-4 self-center">
              <Text variant="heading" className="text-beneficiary-600">
                {currentStep + 1}
              </Text>
            </View>
            <Text variant="subheading" className="text-center mb-3">
              {step.title}
            </Text>
            <Text variant="body" className="text-center text-neutral-500 leading-6">
              {step.description}
            </Text>
          </View>
        )}

        {/* Replay audio button */}
        <Pressable
          className="min-h-touch flex-row items-center justify-center mb-4"
          onPress={handleReplay}
          accessibilityRole="button"
          accessibilityLabel={isSpeaking ? "Audio en cours de lecture" : "Reecouter l'instruction"}
          accessibilityState={{ busy: isSpeaking }}
        >
          <Text variant="label" className="text-beneficiary-500">
            {isSpeaking ? "Lecture en cours..." : "Reecouter"}
          </Text>
        </Pressable>

        {/* Spacer */}
        <View className="flex-1" />

        {/* Navigation buttons */}
        <View className="gap-3">
          <Pressable
            className="min-h-touch-lg rounded-button items-center justify-center bg-beneficiary-500"
            onPress={handleNext}
            accessibilityRole="button"
            accessibilityLabel={
              currentStep < GESTURE_STEPS.length - 1
                ? "Etape suivante"
                : "Terminer le guide"
            }
          >
            <Text variant="label" className="text-white">
              {currentStep < GESTURE_STEPS.length - 1
                ? "Suivant"
                : "Terminer"}
            </Text>
          </Pressable>

          <Pressable
            className="min-h-touch items-center justify-center"
            onPress={handleSkip}
            accessibilityRole="button"
            accessibilityLabel="Passer le guide des gestes"
            accessibilityHint="Navigue directement vers la selection du role"
          >
            <Text variant="body" className="text-neutral-400">
              Passer
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
