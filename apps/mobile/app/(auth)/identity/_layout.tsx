import React from "react";
import { View } from "react-native";
import { Stack, useSegments } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";

// ---------------------------------------------------------------------------
// Identity verification -- 3-step stack with progress indicator
// ---------------------------------------------------------------------------

const STEPS = ["document-type", "document-photo", "selfie"] as const;
const STEP_LABELS = ["Type de document", "Photo du document", "Selfie"];

function ProgressIndicator() {
  const segments = useSegments();
  const { darkMode } = useAccessibilityContext();

  // Determine current step from route
  const currentSegment = segments[segments.length - 1] ?? "";
  const currentIndex = STEPS.indexOf(currentSegment as typeof STEPS[number]);
  const stepIndex = currentIndex >= 0 ? currentIndex : 0;

  return (
    <View
      className="px-6 pt-4 pb-2"
      accessible
      accessibilityLabel={`Etape ${stepIndex + 1} sur ${STEPS.length}. ${STEP_LABELS[stepIndex]}`}
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 1,
        max: STEPS.length,
        now: stepIndex + 1,
        text: `Etape ${stepIndex + 1} sur ${STEPS.length}`,
      }}
    >
      <Text variant="caption" className="text-neutral-500 mb-2">
        Verification d'identite - Etape {stepIndex + 1}/{STEPS.length}
      </Text>
      <View className="flex-row gap-2">
        {STEPS.map((_, index) => (
          <View
            key={index}
            className={`flex-1 h-1.5 rounded-full ${
              index <= stepIndex
                ? "bg-beneficiary-500"
                : darkMode
                  ? "bg-neutral-700"
                  : "bg-neutral-200"
            }`}
          />
        ))}
      </View>
    </View>
  );
}

export default function IdentityLayout() {
  const { darkMode } = useAccessibilityContext();
  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`} edges={["top"]}>
      <ProgressIndicator />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          contentStyle: { backgroundColor: "transparent" },
        }}
      >
        <Stack.Screen name="document-type" />
        <Stack.Screen name="document-photo" />
        <Stack.Screen name="selfie" />
      </Stack>
    </SafeAreaView>
  );
}
