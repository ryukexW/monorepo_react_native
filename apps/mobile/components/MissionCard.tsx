import React, { useEffect, useState } from "react";
import { View, Pressable } from "react-native";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { MISSION_STATUSES, SERVICE_CATEGORIES } from "@voir-ensemble/shared";
import type { MissionsRow, ProfilesRow } from "@voir-ensemble/shared";
import { useAuth } from "../app/_layout";
import UrgentBadge from "./UrgentBadge";

// ---------------------------------------------------------------------------
// MissionCard -- shows mission summary with status, participant, date
// ---------------------------------------------------------------------------

interface MissionCardProps {
  mission: MissionsRow;
  onPress: () => void;
}

export default function MissionCard({ mission, onPress }: MissionCardProps) {
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [participantName, setParticipantName] = useState<string | null>(null);

  // Fetch the other participant's name
  useEffect(() => {
    const otherId =
      mission.requester_id === user?.id
        ? mission.volunteer_id
        : mission.requester_id;

    if (!otherId) return;

    supabase
      .from("profiles")
      .select("display_name")
      .eq("user_id", otherId)
      .single()
      .then(({ data }) => {
        if (data) setParticipantName(data.display_name);
      });
  }, [mission, user, supabase]);

  const statusInfo = MISSION_STATUSES.find((s) => s.value === mission.status);
  const statusColors: Record<string, string> = {
    pending: "bg-warning-100 text-warning-700",
    accepted: "bg-volunteer-100 text-volunteer-700",
    in_progress: "bg-success-100 text-success-700",
    completed: "bg-neutral-200 text-neutral-600",
    cancelled: "bg-danger-100 text-danger-700",
    conflict_declined: "bg-danger-100 text-danger-700",
  };
  const statusStyle =
    statusColors[mission.status] ?? "bg-neutral-100 text-neutral-600";

  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  const dateStr = mission.scheduled_at
    ? new Date(mission.scheduled_at).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
      })
    : null;

  const otherIsVolunteer = mission.requester_id === user?.id;
  const participantInitial = participantName
    ? participantName.charAt(0).toUpperCase()
    : "?";

  return (
    <Pressable
      className={`${cardBg} rounded-card p-4 border ${borderColor}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Mission: ${mission.description.substring(0, 60)}. Statut: ${statusInfo?.label ?? mission.status}. ${dateStr ? `Date: ${dateStr}` : ""} ${participantName ? `Avec ${participantName}` : ""}`}
    >
      {/* Top row: status + date */}
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-row items-center gap-2">
          <View className={`px-2.5 py-1 rounded-pill ${statusStyle}`}>
            <Text variant="caption" className="font-bold">
              {statusInfo?.label ?? mission.status}
            </Text>
          </View>
          {mission.is_urgent && (
            <UrgentBadge expiresAt={mission.urgent_expires_at} />
          )}
        </View>
        {dateStr && (
          <Text variant="caption" className="text-neutral-400">
            {dateStr}
          </Text>
        )}
      </View>

      {/* Description */}
      <Text variant="body" className="mb-3" numberOfLines={2}>
        {mission.description}
      </Text>

      {/* Bottom row: participant + time */}
      <View className="flex-row items-center justify-between">
        {participantName ? (
          <View className="flex-row items-center">
            <View
              className={`w-8 h-8 rounded-full items-center justify-center mr-2 ${
                otherIsVolunteer ? "bg-volunteer-100" : "bg-beneficiary-100"
              }`}
            >
              <Text
                variant="caption"
                className={
                  otherIsVolunteer ? "text-volunteer-600" : "text-beneficiary-600"
                }
              >
                {participantInitial}
              </Text>
            </View>
            <Text variant="body-sm" className="text-neutral-500">
              {participantName}
            </Text>
          </View>
        ) : (
          <Text variant="body-sm" className="text-neutral-400">
            En attente d'un benevole
          </Text>
        )}

        {mission.scheduled_time_start && (
          <Text variant="caption" className="text-neutral-400">
            {mission.scheduled_time_start}
            {mission.scheduled_time_end ? ` - ${mission.scheduled_time_end}` : ""}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
