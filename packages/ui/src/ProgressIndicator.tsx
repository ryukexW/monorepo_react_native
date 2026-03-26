import React from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ProgressVariant = "steps" | "bar" | "both";

export interface ProgressIndicatorProps {
  /** Current step (1-based). */
  currentStep: number;
  /** Total number of steps. */
  totalSteps: number;
  /** Display variant. Defaults to "both". */
  variant?: ProgressVariant;
  /** Optional labels for each step. */
  stepLabels?: string[];
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ProgressIndicator({
  currentStep,
  totalSteps,
  variant = "both",
  stepLabels,
  className = "",
}: ProgressIndicatorProps) {
  const { darkMode } = useAccessibilityContext();

  const clampedCurrent = Math.max(1, Math.min(currentStep, totalSteps));
  const progressPercent = (clampedCurrent / totalSteps) * 100;
  const currentLabel = stepLabels?.[clampedCurrent - 1];

  const a11yLabel = `Etape ${clampedCurrent} sur ${totalSteps}${
    currentLabel ? `, ${currentLabel}` : ""
  }`;

  const showSteps = variant === "steps" || variant === "both";
  const showBar = variant === "bar" || variant === "both";

  const activeBg = "bg-beneficiary-500";
  const inactiveBg = darkMode ? "bg-neutral-700" : "bg-neutral-200";
  const activeText = "text-white";
  const inactiveText = darkMode ? "text-neutral-400" : "text-neutral-500";

  return (
    <View
      className={`${className}`}
      accessibilityRole="progressbar"
      accessibilityLabel={a11yLabel}
      accessibilityValue={{
        min: 1,
        max: totalSteps,
        now: clampedCurrent,
        text: a11yLabel,
      }}
    >
      {/* Step pills */}
      {showSteps && (
        <View className="flex-row items-center justify-center gap-2 mb-3">
          {Array.from({ length: totalSteps }, (_, i) => {
            const stepNum = i + 1;
            const isActive = stepNum <= clampedCurrent;
            const isCurrent = stepNum === clampedCurrent;

            return (
              <View
                key={stepNum}
                className={`h-8 px-3 rounded-pill items-center justify-center ${
                  isActive ? activeBg : inactiveBg
                } ${isCurrent ? "min-w-[40px]" : "min-w-[32px]"}`}
              >
                <Text
                  variant="caption"
                  className={`font-bold ${isActive ? activeText : inactiveText}`}
                >
                  {stepNum}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Progress bar */}
      {showBar && (
        <View
          className={`h-2 rounded-full overflow-hidden ${
            darkMode ? "bg-neutral-700" : "bg-neutral-200"
          }`}
        >
          <View
            className={`h-full rounded-full ${activeBg}`}
            style={{ width: `${progressPercent}%` }}
          />
        </View>
      )}

      {/* Step label */}
      {currentLabel && (
        <Text
          variant="caption"
          className={`mt-2 text-center font-medium ${
            darkMode ? "text-neutral-300" : "text-neutral-600"
          }`}
          accessibilityLiveRegion="polite"
        >
          {currentLabel}
        </Text>
      )}
    </View>
  );
}
