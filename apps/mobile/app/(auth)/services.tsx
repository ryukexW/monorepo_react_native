import React, { useState, useCallback } from "react";
import { View, Pressable, ScrollView, AccessibilityInfo } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@voir-ensemble/shared";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Service category selection -- 6 categories, 2-column grid
// ---------------------------------------------------------------------------

export default function ServicesScreen() {
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleService = useCallback(
    async (id: string) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          if (next.size >= 6) {
            AccessibilityInfo.announceForAccessibility(
              "Vous ne pouvez pas selectionner plus de 6 services.",
            );
            return prev;
          }
          next.add(id);
        }
        return next;
      });

      const cat = SERVICE_CATEGORIES.find((c) => c.id === id);
      if (cat) {
        const wasSelected = selected.has(id);
        AccessibilityInfo.announceForAccessibility(
          wasSelected ? `${cat.label} retire` : `${cat.label} selectionne`,
        );
      }
    },
    [selected],
  );

  const handleContinue = useCallback(async () => {
    if (selected.size === 0 || !user) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          selected_services: Array.from(selected) as ServiceCategory[],
        })
        .eq("user_id", user.id);

      if (error) {
        AccessibilityInfo.announceForAccessibility(
          "Erreur lors de la sauvegarde.",
        );
        return;
      }

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      AccessibilityInfo.announceForAccessibility(
        "Services enregistres. Bienvenue sur Voir Ensemble !",
      );
      router.replace("/(tabs)/match");
    } catch {
      AccessibilityInfo.announceForAccessibility("Erreur. Veuillez reessayer.");
    } finally {
      setIsSubmitting(false);
    }
  }, [selected, user, supabase, router]);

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
            Services qui vous interessent
          </Text>
          <Text variant="body" className="text-neutral-500">
            Selectionnez les categories de services qui vous concernent (maximum 6)
          </Text>
        </View>

        {/* Category count */}
        <Text
          variant="label"
          className="mb-4 text-neutral-500"
          accessibilityLiveRegion="polite"
        >
          {selected.size} / 6 selectionne{selected.size > 1 ? "s" : ""}
        </Text>

        {/* 2-column grid */}
        <View className="flex-row flex-wrap gap-3 mb-8">
          {SERVICE_CATEGORIES.map((category) => {
            const isSelected = selected.has(category.id);
            return (
              <Pressable
                key={category.id}
                className={`w-[48%] rounded-card border-2 p-4 items-center ${
                  isSelected
                    ? "bg-beneficiary-50 border-beneficiary-500"
                    : `${cardBg} ${borderColor}`
                }`}
                onPress={() => toggleService(category.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={`${category.label}. ${isSelected ? "Selectionne" : "Non selectionne"}`}
              >
                <View
                  className={`w-14 h-14 rounded-full items-center justify-center mb-3 ${
                    isSelected
                      ? "bg-beneficiary-100"
                      : darkMode
                        ? "bg-neutral-700"
                        : "bg-neutral-100"
                  }`}
                >
                  <Text
                    variant="subheading"
                    className={isSelected ? "text-beneficiary-600" : "text-neutral-500"}
                  >
                    {category.icon === "car"
                      ? "🚗"
                      : category.icon === "book-open"
                        ? "📖"
                        : category.icon === "music"
                          ? "🎵"
                          : category.icon === "heart"
                            ? "💛"
                            : category.icon === "activity"
                              ? "⚽"
                              : "💻"}
                  </Text>
                </View>
                <Text
                  variant="label"
                  className={`text-center ${isSelected ? "text-beneficiary-600" : ""}`}
                >
                  {category.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Continue */}
        <Pressable
          className={`min-h-touch-lg rounded-button items-center justify-center ${
            selected.size === 0 || isSubmitting
              ? "bg-neutral-300"
              : "bg-beneficiary-500"
          }`}
          onPress={handleContinue}
          disabled={selected.size === 0 || isSubmitting}
          accessibilityRole="button"
          accessibilityLabel={isSubmitting ? "Sauvegarde en cours" : "Terminer et acceder a l'application"}
          accessibilityState={{
            disabled: selected.size === 0 || isSubmitting,
            busy: isSubmitting,
          }}
        >
          <Text variant="label" className="text-white">
            {isSubmitting ? "Sauvegarde..." : "Terminer"}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
