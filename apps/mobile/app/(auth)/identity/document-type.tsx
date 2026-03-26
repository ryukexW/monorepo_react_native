import React, { useState, useCallback } from "react";
import { View, Pressable, AccessibilityInfo } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";

// ---------------------------------------------------------------------------
// Step 1/3 -- Select document type
// ---------------------------------------------------------------------------

interface DocumentOption {
  id: string;
  label: string;
  description: string;
}

const DOCUMENT_OPTIONS: DocumentOption[] = [
  {
    id: "id_card",
    label: "Carte d'identite",
    description: "Carte nationale d'identite francaise ou europeenne",
  },
  {
    id: "passport",
    label: "Passeport",
    description: "Passeport francais ou etranger en cours de validite",
  },
];

export default function DocumentTypeScreen() {
  const router = useRouter();
  const { darkMode } = useAccessibilityContext();

  const [selected, setSelected] = useState<string | null>(null);

  const handleSelect = useCallback(
    async (id: string) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setSelected(id);
      const option = DOCUMENT_OPTIONS.find((o) => o.id === id);
      if (option) {
        AccessibilityInfo.announceForAccessibility(
          `${option.label} selectionne.`,
        );
      }
    },
    [],
  );

  const handleContinue = useCallback(async () => {
    if (!selected) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: "/(auth)/identity/document-photo",
      params: { documentType: selected },
    });
  }, [selected, router]);

  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const unselectedBorder = darkMode ? "border-neutral-700" : "border-neutral-200";

  return (
    <View className="flex-1 px-6 py-6">
      <View className="mb-6" accessible accessibilityRole="header">
        <Text variant="heading" className="mb-2">
          Type de document
        </Text>
        <Text variant="body" className="text-neutral-500">
          Selectionnez le type de piece d'identite que vous allez photographier
        </Text>
      </View>

      <View
        className="gap-4 mb-8"
        accessibilityRole="radiogroup"
        accessibilityLabel="Choix du type de document"
      >
        {DOCUMENT_OPTIONS.map((option) => {
          const isSelected = selected === option.id;
          return (
            <Pressable
              key={option.id}
              className={`rounded-card border-2 p-5 flex-row items-center ${
                isSelected
                  ? "bg-beneficiary-50 border-beneficiary-500"
                  : `${cardBg} ${unselectedBorder}`
              }`}
              onPress={() => handleSelect(option.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={`${option.label}. ${option.description}`}
            >
              <View className="flex-1">
                <Text variant="subheading" className={isSelected ? "text-beneficiary-600" : ""}>
                  {option.label}
                </Text>
                <Text variant="body-sm" className="text-neutral-500 mt-1">
                  {option.description}
                </Text>
              </View>

              <View
                className={`w-6 h-6 rounded-full border-2 items-center justify-center ml-4 ${
                  isSelected ? "border-beneficiary-500" : unselectedBorder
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

      <View className="flex-1" />

      <Pressable
        className={`min-h-touch-lg rounded-button items-center justify-center ${
          selected ? "bg-beneficiary-500" : "bg-neutral-300"
        }`}
        onPress={handleContinue}
        disabled={!selected}
        accessibilityRole="button"
        accessibilityLabel="Continuer vers la photo du document"
        accessibilityState={{ disabled: !selected }}
      >
        <Text variant="label" className="text-white">
          Continuer
        </Text>
      </Pressable>
    </View>
  );
}
