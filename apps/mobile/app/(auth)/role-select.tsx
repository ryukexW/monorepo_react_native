import React, { useState, useCallback } from "react";
import { View, Pressable, AccessibilityInfo } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import type { UserRole } from "@voir-ensemble/shared";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Role selection -- Beneficiary or Volunteer
// ---------------------------------------------------------------------------

interface RoleOption {
  value: UserRole;
  label: string;
  description: string;
  icon: string;
  color: string;
  selectedBg: string;
  selectedBorder: string;
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    value: "malvoyant",
    label: "Beneficiaire",
    description: "Je suis malvoyant(e) et je cherche de l'aide pour mes activites quotidiennes.",
    icon: "cane",
    color: "text-beneficiary-500",
    selectedBg: "bg-beneficiary-50",
    selectedBorder: "border-beneficiary-500",
  },
  {
    value: "benevole",
    label: "Benevole",
    description: "Je souhaite aider des personnes malvoyantes en leur offrant mon temps et mes competences.",
    icon: "heart",
    color: "text-volunteer-500",
    selectedBg: "bg-volunteer-50",
    selectedBorder: "border-volunteer-500",
  },
];

export default function RoleSelectScreen() {
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSelect = useCallback(
    async (role: UserRole) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setSelectedRole(role);
      const option = ROLE_OPTIONS.find((r) => r.value === role);
      if (option) {
        AccessibilityInfo.announceForAccessibility(
          `${option.label} selectionne. ${option.description}`,
        );
      }
    },
    [],
  );

  const handleContinue = useCallback(async () => {
    if (!selectedRole || !user) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from("users")
        .update({ role: selectedRole })
        .eq("id", user.id);

      if (error) {
        AccessibilityInfo.announceForAccessibility(
          "Erreur lors de la sauvegarde du role.",
        );
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error,
        );
        return;
      }

      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      );
      AccessibilityInfo.announceForAccessibility("Role enregistre.");
      router.push("/(auth)/identity/document-type");
    } catch {
      AccessibilityInfo.announceForAccessibility("Erreur. Veuillez reessayer.");
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedRole, user, supabase, router]);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const unselectedBorder = darkMode ? "border-neutral-700" : "border-neutral-200";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      <View className="flex-1 px-6 py-8">
        {/* Header */}
        <View className="mb-8" accessible accessibilityRole="header">
          <Text variant="heading" className="mb-2">
            Quel est votre role ?
          </Text>
          <Text variant="body" className="text-neutral-500">
            Choisissez comment vous souhaitez utiliser Voir Ensemble
          </Text>
        </View>

        {/* Role cards */}
        <View
          className="gap-4 mb-8"
          accessibilityRole="radiogroup"
          accessibilityLabel="Selection du role"
        >
          {ROLE_OPTIONS.map((option) => {
            const isSelected = selectedRole === option.value;
            return (
              <Pressable
                key={option.value}
                className={`rounded-card border-2 p-6 ${
                  isSelected
                    ? `${option.selectedBg} ${option.selectedBorder}`
                    : `${cardBg} ${unselectedBorder}`
                }`}
                onPress={() => handleSelect(option.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={`${option.label}. ${option.description}`}
                accessibilityHint={`Selectionnez pour rejoindre en tant que ${option.label.toLowerCase()}`}
              >
                <View className="flex-row items-center mb-3">
                  <View
                    className={`w-12 h-12 rounded-full items-center justify-center ${
                      isSelected ? option.selectedBg : darkMode ? "bg-neutral-700" : "bg-neutral-100"
                    }`}
                  >
                    <Text variant="subheading" className={option.color}>
                      {option.value === "malvoyant" ? "B" : "V"}
                    </Text>
                  </View>
                  <Text variant="subheading" className={`ml-4 ${isSelected ? option.color : ""}`}>
                    {option.label}
                  </Text>

                  {/* Radio indicator */}
                  <View className="ml-auto">
                    <View
                      className={`w-6 h-6 rounded-full border-2 items-center justify-center ${
                        isSelected ? option.selectedBorder : unselectedBorder
                      }`}
                    >
                      {isSelected && (
                        <View
                          className={`w-3 h-3 rounded-full ${
                            option.value === "malvoyant"
                              ? "bg-beneficiary-500"
                              : "bg-volunteer-500"
                          }`}
                        />
                      )}
                    </View>
                  </View>
                </View>

                <Text variant="body" className="text-neutral-500">
                  {option.description}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Spacer */}
        <View className="flex-1" />

        {/* Continue */}
        <Pressable
          className={`min-h-touch-lg rounded-button items-center justify-center ${
            !selectedRole || isSubmitting
              ? "bg-neutral-300"
              : selectedRole === "malvoyant"
                ? "bg-beneficiary-500"
                : "bg-volunteer-500"
          }`}
          onPress={handleContinue}
          disabled={!selectedRole || isSubmitting}
          accessibilityRole="button"
          accessibilityLabel="Continuer avec le role selectionne"
          accessibilityState={{
            disabled: !selectedRole || isSubmitting,
            busy: isSubmitting,
          }}
        >
          <Text variant="label" className="text-white">
            {isSubmitting ? "Enregistrement..." : "Continuer"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
