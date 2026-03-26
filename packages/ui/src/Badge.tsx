import React from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type BadgeStatus =
  | "pending"
  | "confirmed"
  | "accepted"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "verified"
  | "rejected"
  | "info";

export interface BadgeProps {
  /** Status determines auto colour. */
  status: BadgeStatus;
  /** Label text displayed in the badge. */
  label: string;
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Colour mapping
// ---------------------------------------------------------------------------

const STATUS_COLORS: Record<BadgeStatus, { bg: string; text: string; darkBg: string; darkText: string }> = {
  pending: {
    bg: "bg-warning-100",
    text: "text-warning-800",
    darkBg: "bg-warning-900",
    darkText: "text-warning-200",
  },
  confirmed: {
    bg: "bg-success-100",
    text: "text-success-800",
    darkBg: "bg-success-900",
    darkText: "text-success-200",
  },
  accepted: {
    bg: "bg-success-100",
    text: "text-success-800",
    darkBg: "bg-success-900",
    darkText: "text-success-200",
  },
  in_progress: {
    bg: "bg-beneficiary-100",
    text: "text-beneficiary-800",
    darkBg: "bg-beneficiary-900",
    darkText: "text-beneficiary-200",
  },
  completed: {
    bg: "bg-success-100",
    text: "text-success-800",
    darkBg: "bg-success-900",
    darkText: "text-success-200",
  },
  cancelled: {
    bg: "bg-danger-100",
    text: "text-danger-800",
    darkBg: "bg-danger-900",
    darkText: "text-danger-200",
  },
  verified: {
    bg: "bg-success-100",
    text: "text-success-800",
    darkBg: "bg-success-900",
    darkText: "text-success-200",
  },
  rejected: {
    bg: "bg-danger-100",
    text: "text-danger-800",
    darkBg: "bg-danger-900",
    darkText: "text-danger-200",
  },
  info: {
    bg: "bg-volunteer-100",
    text: "text-volunteer-800",
    darkBg: "bg-volunteer-900",
    darkText: "text-volunteer-200",
  },
};

// ---------------------------------------------------------------------------
// Status display labels (French)
// ---------------------------------------------------------------------------

const STATUS_A11Y_LABELS: Record<BadgeStatus, string> = {
  pending: "En attente",
  confirmed: "Confirme",
  accepted: "Accepte",
  in_progress: "En cours",
  completed: "Termine",
  cancelled: "Annule",
  verified: "Verifie",
  rejected: "Rejete",
  info: "Information",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function Badge({ status, label, className = "" }: BadgeProps) {
  const { darkMode } = useAccessibilityContext();
  const colors = STATUS_COLORS[status];

  const bgClass = darkMode ? colors.darkBg : colors.bg;
  const textClass = darkMode ? colors.darkText : colors.text;

  return (
    <View
      className={`self-start rounded-pill px-3 py-1 ${bgClass} ${className}`}
      accessibilityRole="text"
      accessibilityLabel={`Statut: ${STATUS_A11Y_LABELS[status]}, ${label}`}
    >
      <Text variant="caption" className={`font-semibold ${textClass}`}>
        {label}
      </Text>
    </View>
  );
}
