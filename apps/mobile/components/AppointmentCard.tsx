import React, { useState, useCallback } from "react";
import { View, Pressable, AccessibilityInfo } from "react-native";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";

// ---------------------------------------------------------------------------
// AppointmentCard -- embedded appointment proposal card in chat
// ---------------------------------------------------------------------------

type AppointmentStatus = "proposed" | "confirmed" | "declined" | "completed";

interface AppointmentCardProps {
  missionId: string;
  service?: string;
  locationLabel?: string;
  dateLabel?: string;
  timeLabel?: string;
  status?: AppointmentStatus;
  onConfirm: () => void;
  onDecline: () => void;
  onComplete?: () => void;
}

const STATUS_CONFIG: Record<
  AppointmentStatus,
  { label: string; bgColor: string; textColor: string }
> = {
  proposed: {
    label: "Propose",
    bgColor: "bg-warning-100",
    textColor: "text-warning-700",
  },
  confirmed: {
    label: "Confirme",
    bgColor: "bg-success-100",
    textColor: "text-success-700",
  },
  declined: {
    label: "Refuse",
    bgColor: "bg-danger-100",
    textColor: "text-danger-700",
  },
  completed: {
    label: "Termine",
    bgColor: "bg-neutral-200",
    textColor: "text-neutral-600",
  },
};

export default function AppointmentCard({
  missionId,
  service = "Aide",
  locationLabel = "Position partagee",
  dateLabel,
  timeLabel,
  status: initialStatus = "proposed",
  onConfirm,
  onDecline,
  onComplete,
}: AppointmentCardProps) {
  const { darkMode } = useAccessibilityContext();
  const [status, setStatus] = useState<AppointmentStatus>(initialStatus);

  const handleConfirm = useCallback(async () => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setStatus("confirmed");
    AccessibilityInfo.announceForAccessibility("Rendez-vous confirme.");
    onConfirm();
  }, [onConfirm]);

  const handleDecline = useCallback(async () => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setStatus("declined");
    AccessibilityInfo.announceForAccessibility("Rendez-vous refuse.");
    onDecline();
  }, [onDecline]);

  const handleComplete = useCallback(async () => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setStatus("completed");
    AccessibilityInfo.announceForAccessibility("Rendez-vous marque comme termine.");
    onComplete?.();
  }, [onComplete]);

  const statusConfig = STATUS_CONFIG[status];
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  return (
    <View
      className={`${cardBg} rounded-card border-2 border-beneficiary-200 p-4`}
      accessible
      accessibilityLabel={`Proposition de rendez-vous. ${service}. ${locationLabel}. ${dateLabel ?? "Date a definir"}. ${timeLabel ?? ""}. Statut: ${statusConfig.label}`}
    >
      {/* Header with status */}
      <View className="flex-row items-center justify-between mb-3">
        <Text variant="label">Rendez-vous</Text>
        <View className={`px-2.5 py-1 rounded-pill ${statusConfig.bgColor}`}>
          <Text variant="caption" className={`font-bold ${statusConfig.textColor}`}>
            {statusConfig.label}
          </Text>
        </View>
      </View>

      {/* Details */}
      <View className="gap-2 mb-4">
        <View className="flex-row items-center">
          <Text variant="body-sm" className="text-neutral-400 w-20">Service</Text>
          <Text variant="body-sm" className="flex-1">{service}</Text>
        </View>
        <View className="flex-row items-center">
          <Text variant="body-sm" className="text-neutral-400 w-20">Lieu</Text>
          <Text variant="body-sm" className="flex-1">{locationLabel}</Text>
        </View>
        {dateLabel && (
          <View className="flex-row items-center">
            <Text variant="body-sm" className="text-neutral-400 w-20">Date</Text>
            <Text variant="body-sm" className="flex-1">{dateLabel}</Text>
          </View>
        )}
        {timeLabel && (
          <View className="flex-row items-center">
            <Text variant="body-sm" className="text-neutral-400 w-20">Heure</Text>
            <Text variant="body-sm" className="flex-1">{timeLabel}</Text>
          </View>
        )}
      </View>

      {/* Action buttons based on status */}
      {status === "proposed" && (
        <View className="flex-row gap-3">
          <Pressable
            className="flex-1 min-h-touch rounded-button items-center justify-center bg-success-500"
            onPress={handleConfirm}
            accessibilityRole="button"
            accessibilityLabel="Confirmer le rendez-vous"
          >
            <Text variant="label" className="text-white">
              Confirmer
            </Text>
          </Pressable>
          <Pressable
            className={`flex-1 min-h-touch rounded-button items-center justify-center border ${borderColor}`}
            onPress={handleDecline}
            accessibilityRole="button"
            accessibilityLabel="Refuser le rendez-vous"
          >
            <Text variant="label" className="text-danger-500">
              Refuser
            </Text>
          </Pressable>
        </View>
      )}

      {status === "confirmed" && onComplete && (
        <Pressable
          className="min-h-touch rounded-button items-center justify-center bg-success-500"
          onPress={handleComplete}
          accessibilityRole="button"
          accessibilityLabel="Marquer le rendez-vous comme termine"
        >
          <Text variant="label" className="text-white">
            Termine
          </Text>
        </Pressable>
      )}
    </View>
  );
}
