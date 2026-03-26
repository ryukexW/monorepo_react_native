import React, { useCallback } from "react";
import { View, Pressable, Switch, ScrollView, AccessibilityInfo } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import {
  useAccessibilityContext,
  type VisionLevel,
  type TextSize,
} from "@voir-ensemble/ui/AccessibilityProvider";
import { VISION_LEVELS, TEXT_SIZES, COLORS } from "@voir-ensemble/shared";

// ---------------------------------------------------------------------------
// Accessibility preferences screen
// ---------------------------------------------------------------------------

export default function PreferencesScreen() {
  const router = useRouter();
  const {
    audioAssistance,
    darkMode,
    visionLevel,
    textSize,
    toggleAudioAssistance,
    toggleDarkMode,
    setVisionLevel,
    setTextSize,
  } = useAccessibilityContext();

  const handleVisionSelect = useCallback(
    async (level: VisionLevel) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setVisionLevel(level);
      const info = VISION_LEVELS.find((v) => v.value === level);
      AccessibilityInfo.announceForAccessibility(
        `Niveau de vision: ${info?.label ?? level}`,
      );
    },
    [setVisionLevel],
  );

  const handleTextSizeSelect = useCallback(
    async (size: TextSize) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setTextSize(size);
      const info = TEXT_SIZES.find((t) => t.value === size);
      AccessibilityInfo.announceForAccessibility(
        `Taille du texte: ${info?.label ?? size}`,
      );
    },
    [setTextSize],
  );

  const handleToggleAudio = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleAudioAssistance();
    AccessibilityInfo.announceForAccessibility(
      audioAssistance ? "Assistance audio desactivee" : "Assistance audio activee",
    );
  }, [audioAssistance, toggleAudioAssistance]);

  const handleToggleDark = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleDarkMode();
    AccessibilityInfo.announceForAccessibility(
      darkMode ? "Mode sombre desactive" : "Mode sombre active",
    );
  }, [darkMode, toggleDarkMode]);

  const handleContinue = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    AccessibilityInfo.announceForAccessibility("Preferences enregistrees.");
    router.push("/(auth)/services");
  }, [router]);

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
            Preferences d'accessibilite
          </Text>
          <Text variant="body" className="text-neutral-500">
            Personnalisez l'application selon vos besoins
          </Text>
        </View>

        {/* Audio assistance toggle */}
        <View
          className={`${cardBg} rounded-card p-4 flex-row items-center justify-between mb-4 border ${borderColor}`}
          accessible
          accessibilityRole="switch"
          accessibilityState={{ checked: audioAssistance }}
          accessibilityLabel={`Assistance audio. ${audioAssistance ? "Activee" : "Desactivee"}`}
          accessibilityHint="Active la lecture vocale des elements de l'ecran"
        >
          <View className="flex-1 mr-4">
            <Text variant="label">Assistance audio</Text>
            <Text variant="body-sm" className="text-neutral-500 mt-1">
              Lecture vocale des contenus de l'application
            </Text>
          </View>
          <Switch
            value={audioAssistance}
            onValueChange={handleToggleAudio}
            trackColor={{
              false: COLORS.border,
              true: COLORS.beneficiary[400],
            }}
            thumbColor={audioAssistance ? COLORS.beneficiary[500] : COLORS.white}
            accessibilityElementsHidden
          />
        </View>

        {/* Dark mode toggle */}
        <View
          className={`${cardBg} rounded-card p-4 flex-row items-center justify-between mb-6 border ${borderColor}`}
          accessible
          accessibilityRole="switch"
          accessibilityState={{ checked: darkMode }}
          accessibilityLabel={`Mode sombre. ${darkMode ? "Active" : "Desactive"}`}
          accessibilityHint="Active le theme sombre pour reduire la fatigue visuelle"
        >
          <View className="flex-1 mr-4">
            <Text variant="label">Mode sombre</Text>
            <Text variant="body-sm" className="text-neutral-500 mt-1">
              Reduit la luminosite pour un meilleur confort
            </Text>
          </View>
          <Switch
            value={darkMode}
            onValueChange={handleToggleDark}
            trackColor={{
              false: COLORS.border,
              true: COLORS.beneficiary[400],
            }}
            thumbColor={darkMode ? COLORS.beneficiary[500] : COLORS.white}
            accessibilityElementsHidden
          />
        </View>

        {/* Vision level */}
        <View className="mb-6">
          <Text variant="label" className="mb-3">
            Niveau de vision
          </Text>
          <View
            className="gap-3"
            accessibilityRole="radiogroup"
            accessibilityLabel="Niveau de vision"
          >
            {VISION_LEVELS.map((level) => {
              const isSelected = visionLevel === level.value;
              return (
                <Pressable
                  key={level.value}
                  className={`${cardBg} rounded-card p-4 flex-row items-center border ${
                    isSelected ? "border-beneficiary-500 bg-beneficiary-50" : borderColor
                  }`}
                  onPress={() => handleVisionSelect(level.value as VisionLevel)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={level.label}
                >
                  <Text variant="body" className={`flex-1 ${isSelected ? "text-beneficiary-600" : ""}`}>
                    {level.label}
                  </Text>
                  <View
                    className={`w-6 h-6 rounded-full border-2 items-center justify-center ${
                      isSelected ? "border-beneficiary-500" : borderColor
                    }`}
                  >
                    {isSelected && (
                      <View className="w-3 h-3 rounded-full bg-beneficiary-500" />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Text size */}
        <View className="mb-8">
          <Text variant="label" className="mb-3">
            Taille du texte
          </Text>
          <View
            className="gap-3"
            accessibilityRole="radiogroup"
            accessibilityLabel="Taille du texte"
          >
            {TEXT_SIZES.map((size) => {
              const isSelected = textSize === size.value;
              return (
                <Pressable
                  key={size.value}
                  className={`${cardBg} rounded-card p-4 flex-row items-center border ${
                    isSelected ? "border-beneficiary-500 bg-beneficiary-50" : borderColor
                  }`}
                  onPress={() => handleTextSizeSelect(size.value as TextSize)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={`${size.label}, echelle ${size.scale}`}
                >
                  <Text variant="body" className={`flex-1 ${isSelected ? "text-beneficiary-600" : ""}`}>
                    {size.label}
                  </Text>
                  <View
                    className={`w-6 h-6 rounded-full border-2 items-center justify-center ${
                      isSelected ? "border-beneficiary-500" : borderColor
                    }`}
                  >
                    {isSelected && (
                      <View className="w-3 h-3 rounded-full bg-beneficiary-500" />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Continue */}
        <Pressable
          className="min-h-touch-lg rounded-button items-center justify-center bg-beneficiary-500"
          onPress={handleContinue}
          accessibilityRole="button"
          accessibilityLabel="Sauvegarder les preferences et continuer"
        >
          <Text variant="label" className="text-white">
            Continuer
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
