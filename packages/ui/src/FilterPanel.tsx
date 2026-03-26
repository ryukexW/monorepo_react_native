import React, { useCallback, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import * as Haptics from "expo-haptics";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ServiceCategory =
  | "transport"
  | "lecture"
  | "loisirs"
  | "soutien_social"
  | "sport"
  | "assistance_numerique";

export interface FilterPanelProps {
  /** Whether the panel is visible. */
  visible: boolean;
  /** Close callback. */
  onClose: () => void;
  /** Currently selected service categories. */
  selectedServices: ServiceCategory[];
  /** Currently selected distance in km. */
  selectedDistance: number;
  /** Called with final filter selections on Apply. */
  onApply: (services: ServiceCategory[], distance: number) => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SERVICE_LABELS: Record<ServiceCategory, string> = {
  transport: "Transport",
  lecture: "Lecture",
  loisirs: "Loisirs",
  soutien_social: "Soutien social",
  sport: "Sport",
  assistance_numerique: "Assistance numerique",
};

const ALL_SERVICES: ServiceCategory[] = [
  "transport",
  "lecture",
  "loisirs",
  "soutien_social",
  "sport",
  "assistance_numerique",
];

const DISTANCE_OPTIONS = [5, 10, 15, 25, 50] as const;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function FilterPanel({
  visible,
  onClose,
  selectedServices: initialServices,
  selectedDistance: initialDistance,
  onApply,
}: FilterPanelProps) {
  const { darkMode } = useAccessibilityContext();
  const [services, setServices] = useState<ServiceCategory[]>(initialServices);
  const [distance, setDistance] = useState<number>(initialDistance);

  // Sync when panel opens
  React.useEffect(() => {
    if (visible) {
      setServices(initialServices);
      setDistance(initialDistance);
    }
  }, [visible, initialServices, initialDistance]);

  const toggleService = useCallback((category: ServiceCategory) => {
    Haptics.selectionAsync().catch(() => {});
    setServices((prev) =>
      prev.includes(category)
        ? prev.filter((s) => s !== category)
        : [...prev, category],
    );
  }, []);

  const selectDistance = useCallback((d: number) => {
    Haptics.selectionAsync().catch(() => {});
    setDistance(d);
  }, []);

  const handleApply = useCallback(() => {
    onApply(services, distance);
    onClose();
  }, [services, distance, onApply, onClose]);

  const handleReset = useCallback(() => {
    setServices([]);
    setDistance(15);
  }, []);

  const activePillBg = darkMode ? "bg-beneficiary-600" : "bg-beneficiary-500";
  const inactivePillBg = darkMode ? "bg-neutral-700" : "bg-neutral-100";
  const activePillText = "text-white";
  const inactivePillText = darkMode ? "text-neutral-200" : "text-neutral-700";

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Filtres" heightFraction={0.65}>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* Service categories */}
        <Text variant="subheading" className="mb-3">
          Services
        </Text>

        <View className="flex-row flex-wrap gap-2 mb-6">
          {ALL_SERVICES.map((category) => {
            const isSelected = services.includes(category);
            return (
              <Pressable
                key={category}
                onPress={() => toggleService(category)}
                accessibilityRole="checkbox"
                accessibilityLabel={SERVICE_LABELS[category]}
                accessibilityState={{ checked: isSelected }}
                className={`px-4 py-2.5 rounded-pill min-h-touch items-center justify-center ${
                  isSelected ? activePillBg : inactivePillBg
                }`}
              >
                <Text
                  variant="body-sm"
                  className={`font-medium ${isSelected ? activePillText : inactivePillText}`}
                >
                  {SERVICE_LABELS[category]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Distance */}
        <Text variant="subheading" className="mb-3">
          Distance
        </Text>

        <View className="flex-row flex-wrap gap-2 mb-6">
          {DISTANCE_OPTIONS.map((d) => {
            const isSelected = distance === d;
            return (
              <Pressable
                key={d}
                onPress={() => selectDistance(d)}
                accessibilityRole="radio"
                accessibilityLabel={`${d} kilometres`}
                accessibilityState={{ selected: isSelected }}
                className={`px-4 py-2.5 rounded-pill min-h-touch items-center justify-center ${
                  isSelected ? activePillBg : inactivePillBg
                }`}
              >
                <Text
                  variant="body-sm"
                  className={`font-medium ${isSelected ? activePillText : inactivePillText}`}
                >
                  {d} km
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Action buttons */}
      <View className="flex-row gap-3 mt-4">
        <View className="flex-1">
          <Button
            variant="outlined"
            color="neutral"
            label="Reinitialiser"
            onPress={handleReset}
            accessibilityLabel="Reinitialiser les filtres"
          />
        </View>
        <View className="flex-1">
          <Button
            variant="filled"
            color="primary"
            label="Appliquer"
            onPress={handleApply}
            accessibilityLabel="Appliquer les filtres"
          />
        </View>
      </View>
    </BottomSheet>
  );
}
