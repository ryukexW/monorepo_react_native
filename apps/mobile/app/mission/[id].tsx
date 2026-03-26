import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Pressable,
  ScrollView,
  AccessibilityInfo,
  Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import {
  MISSION_STATUSES,
  subscribeToMission,
} from "@voir-ensemble/shared";
import type { MissionsRow, ProfilesRow, MissionStatus } from "@voir-ensemble/shared";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Mission detail + lifecycle actions
// ---------------------------------------------------------------------------

interface MissionParticipant {
  userId: string;
  displayName: string;
  photoUrl: string | null;
  role: "requester" | "volunteer";
}

interface StatusChange {
  status: string;
  label: string;
  timestamp: string;
}

export default function MissionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [mission, setMission] = useState<MissionsRow | null>(null);
  const [participants, setParticipants] = useState<MissionParticipant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isActioning, setIsActioning] = useState(false);

  const isBeneficiary = user?.role === "malvoyant";
  const isVolunteer = user?.role === "benevole";
  const isRequester = mission?.requester_id === user?.id;
  const isMissionVolunteer = mission?.volunteer_id === user?.id;

  // Fetch mission
  useEffect(() => {
    if (!id) return;

    async function fetchMission() {
      try {
        const { data, error } = await supabase
          .from("missions")
          .select("*")
          .eq("id", id)
          .single();

        if (!error && data) {
          setMission(data);

          // Fetch participants
          const participantsList: MissionParticipant[] = [];

          const { data: requesterProfile } = await supabase
            .from("profiles")
            .select("display_name, photo_url")
            .eq("user_id", data.requester_id)
            .single();

          participantsList.push({
            userId: data.requester_id,
            displayName: requesterProfile?.display_name ?? "Demandeur",
            photoUrl: requesterProfile?.photo_url ?? null,
            role: "requester",
          });

          if (data.volunteer_id) {
            const { data: volunteerProfile } = await supabase
              .from("profiles")
              .select("display_name, photo_url")
              .eq("user_id", data.volunteer_id)
              .single();

            participantsList.push({
              userId: data.volunteer_id,
              displayName: volunteerProfile?.display_name ?? "Benevole",
              photoUrl: volunteerProfile?.photo_url ?? null,
              role: "volunteer",
            });
          }

          setParticipants(participantsList);
        }
      } catch {
        // Failed to fetch
      } finally {
        setIsLoading(false);
      }
    }

    fetchMission();
  }, [id, supabase]);

  // Real-time subscription
  useEffect(() => {
    if (!id || !supabase) return;

    const subscription = subscribeToMission(supabase, id, (updated) => {
      setMission(updated);
      AccessibilityInfo.announceForAccessibility(
        `Statut de la mission mis a jour: ${getStatusLabel(updated.status)}`,
      );
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [id, supabase]);

  const getStatusLabel = (status: string) => {
    return MISSION_STATUSES.find((s) => s.value === status)?.label ?? status;
  };

  const getStatusColors = (status: string) => {
    const map: Record<string, string> = {
      pending: "bg-warning-100 text-warning-700",
      accepted: "bg-volunteer-100 text-volunteer-700",
      in_progress: "bg-success-100 text-success-700",
      completed: "bg-neutral-200 text-neutral-700",
      cancelled: "bg-danger-100 text-danger-700",
      conflict_declined: "bg-danger-100 text-danger-700",
    };
    return map[status] ?? "bg-neutral-100 text-neutral-700";
  };

  const updateMissionStatus = useCallback(
    async (newStatus: MissionStatus, reason?: string) => {
      if (!mission || !user) return;

      setIsActioning(true);
      try {
        const updateData: Record<string, unknown> = { status: newStatus };
        if (newStatus === "accepted" && isVolunteer) {
          updateData.volunteer_id = user.id;
        }
        if (reason) {
          updateData.cancelled_reason = reason;
        }

        const { error } = await supabase
          .from("missions")
          .update(updateData)
          .eq("id", mission.id);

        if (error) {
          Alert.alert("Erreur", "Impossible de mettre a jour la mission.");
          return;
        }

        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        AccessibilityInfo.announceForAccessibility(
          `Mission ${getStatusLabel(newStatus)}.`,
        );

        // Refresh mission
        const { data } = await supabase
          .from("missions")
          .select("*")
          .eq("id", mission.id)
          .single();

        if (data) setMission(data);
      } catch {
        Alert.alert("Erreur", "Veuillez reessayer.");
      } finally {
        setIsActioning(false);
      }
    },
    [mission, user, supabase, isVolunteer],
  );

  const handleAccept = useCallback(() => {
    Alert.alert(
      "Accepter la mission",
      "Voulez-vous accepter cette mission ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Accepter",
          onPress: () => updateMissionStatus("accepted"),
        },
      ],
    );
  }, [updateMissionStatus]);

  const handleStart = useCallback(() => {
    updateMissionStatus("in_progress");
  }, [updateMissionStatus]);

  const handleComplete = useCallback(() => {
    Alert.alert(
      "Terminer la mission",
      "Confirmez-vous que la mission est terminee ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Terminer",
          onPress: () => updateMissionStatus("completed"),
        },
      ],
    );
  }, [updateMissionStatus]);

  const handleCancel = useCallback(() => {
    Alert.alert(
      "Annuler la mission",
      "Voulez-vous vraiment annuler cette mission ?",
      [
        { text: "Non", style: "cancel" },
        {
          text: "Annuler la mission",
          style: "destructive",
          onPress: () => updateMissionStatus("cancelled", "Annulee par l'utilisateur"),
        },
      ],
    );
  }, [updateMissionStatus]);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  if (isLoading) {
    return (
      <SafeAreaView className={`flex-1 ${bgColor} items-center justify-center`}>
        <Text variant="body" className="text-neutral-500">
          Chargement de la mission...
        </Text>
      </SafeAreaView>
    );
  }

  if (!mission) {
    return (
      <SafeAreaView className={`flex-1 ${bgColor} items-center justify-center px-6`}>
        <Text variant="subheading" className="text-center mb-4">
          Mission introuvable
        </Text>
        <Pressable
          className="min-h-touch px-6 rounded-button items-center justify-center bg-beneficiary-500"
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Text variant="label" className="text-white">Retour</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  // Build status timeline
  const timeline: StatusChange[] = [
    {
      status: "created",
      label: "Mission creee",
      timestamp: mission.created_at,
    },
  ];
  if (mission.status !== "pending") {
    timeline.push({
      status: mission.status,
      label: getStatusLabel(mission.status),
      timestamp: mission.updated_at,
    });
  }

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      <ScrollView contentContainerClassName="pb-8">
        {/* Back button */}
        <View className="px-4 py-3">
          <Pressable
            className="min-w-touch min-h-touch items-start justify-center"
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Retour"
          >
            <Text variant="label" className="text-beneficiary-500">
              ← Retour
            </Text>
          </Pressable>
        </View>

        {/* Mission header */}
        <View className="px-6 mb-6">
          <View className="flex-row items-center mb-3">
            <View className={`px-3 py-1 rounded-pill ${getStatusColors(mission.status)}`}>
              <Text variant="label" className="font-bold">
                {getStatusLabel(mission.status)}
              </Text>
            </View>
            {mission.is_urgent && (
              <View className="ml-2 px-3 py-1 rounded-pill bg-danger-100">
                <Text variant="caption" className="text-danger-600 font-bold">
                  Urgent
                </Text>
              </View>
            )}
          </View>

          <Text variant="heading" accessibilityRole="header">
            Details de la mission
          </Text>
        </View>

        {/* Description */}
        <View className={`${cardBg} mx-6 rounded-card p-5 mb-4 border ${borderColor}`}>
          <Text variant="label" className="mb-2">Description</Text>
          <Text variant="body" className="text-neutral-500 leading-6">
            {mission.description}
          </Text>
          {mission.notes && (
            <>
              <Text variant="label" className="mt-4 mb-2">Notes</Text>
              <Text variant="body" className="text-neutral-500">
                {mission.notes}
              </Text>
            </>
          )}
        </View>

        {/* Schedule */}
        {mission.scheduled_at && (
          <View className={`${cardBg} mx-6 rounded-card p-5 mb-4 border ${borderColor}`}>
            <Text variant="label" className="mb-2">Date et heure</Text>
            <Text variant="body" className="text-neutral-500">
              {new Date(mission.scheduled_at).toLocaleDateString("fr-FR", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </Text>
            {mission.scheduled_time_start && (
              <Text variant="body" className="text-neutral-500 mt-1">
                {mission.scheduled_time_start} - {mission.scheduled_time_end}
              </Text>
            )}
          </View>
        )}

        {/* Participants */}
        <View className={`${cardBg} mx-6 rounded-card p-5 mb-4 border ${borderColor}`}>
          <Text variant="label" className="mb-3">Participants</Text>
          {participants.map((p) => (
            <Pressable
              key={p.userId}
              className="flex-row items-center py-2"
              onPress={() => router.push(`/(tabs)/match/${p.userId}`)}
              accessibilityRole="button"
              accessibilityLabel={`${p.displayName}, ${p.role === "requester" ? "demandeur" : "benevole"}`}
            >
              <View
                className={`w-10 h-10 rounded-full items-center justify-center mr-3 ${
                  p.role === "volunteer" ? "bg-volunteer-100" : "bg-beneficiary-100"
                }`}
              >
                <Text
                  variant="label"
                  className={p.role === "volunteer" ? "text-volunteer-600" : "text-beneficiary-600"}
                >
                  {p.displayName.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View className="flex-1">
                <Text variant="body">{p.displayName}</Text>
                <Text variant="caption" className="text-neutral-500">
                  {p.role === "requester" ? "Demandeur" : "Benevole"}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        {/* Timeline */}
        <View className={`${cardBg} mx-6 rounded-card p-5 mb-6 border ${borderColor}`}>
          <Text variant="label" className="mb-3">Historique</Text>
          {timeline.map((event, index) => (
            <View key={index} className="flex-row items-start mb-3">
              <View className="items-center mr-3">
                <View className="w-3 h-3 rounded-full bg-beneficiary-500" />
                {index < timeline.length - 1 && (
                  <View className={`w-px flex-1 min-h-[20px] ${darkMode ? "bg-neutral-700" : "bg-neutral-200"}`} />
                )}
              </View>
              <View className="flex-1">
                <Text variant="body-sm">{event.label}</Text>
                <Text variant="caption" className="text-neutral-400">
                  {new Date(event.timestamp).toLocaleString("fr-FR", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Chat link */}
        {(mission.status === "accepted" || mission.status === "in_progress") && (
          <View className="px-6 mb-4">
            <Pressable
              className={`${cardBg} rounded-card p-4 flex-row items-center justify-between border ${borderColor}`}
              onPress={() => router.push(`/chat/${mission.id}`)}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir la conversation de la mission"
            >
              <Text variant="label">Discussion</Text>
              <Text variant="label" className="text-beneficiary-500">
                Ouvrir →
              </Text>
            </Pressable>
          </View>
        )}

        {/* Action buttons */}
        <View className="px-6 gap-3">
          {/* Volunteer: Accept (when pending and no volunteer yet) */}
          {isVolunteer &&
            !isMissionVolunteer &&
            mission.status === "pending" &&
            !mission.volunteer_id && (
              <Pressable
                className={`min-h-touch-lg rounded-button items-center justify-center ${
                  isActioning ? "bg-volunteer-300" : "bg-volunteer-500"
                }`}
                onPress={handleAccept}
                disabled={isActioning}
                accessibilityRole="button"
                accessibilityLabel="Accepter la mission"
                accessibilityState={{ busy: isActioning }}
              >
                <Text variant="label" className="text-white">
                  {isActioning ? "..." : "Accepter la mission"}
                </Text>
              </Pressable>
            )}

          {/* Volunteer: Start (when accepted) */}
          {isMissionVolunteer && mission.status === "accepted" && (
            <Pressable
              className={`min-h-touch-lg rounded-button items-center justify-center ${
                isActioning ? "bg-success-300" : "bg-success-500"
              }`}
              onPress={handleStart}
              disabled={isActioning}
              accessibilityRole="button"
              accessibilityLabel="Demarrer la mission"
              accessibilityState={{ busy: isActioning }}
            >
              <Text variant="label" className="text-white">
                {isActioning ? "..." : "Demarrer la mission"}
              </Text>
            </Pressable>
          )}

          {/* Beneficiary: Complete (when in progress) */}
          {isRequester && mission.status === "in_progress" && (
            <Pressable
              className={`min-h-touch-lg rounded-button items-center justify-center ${
                isActioning ? "bg-success-300" : "bg-success-500"
              }`}
              onPress={handleComplete}
              disabled={isActioning}
              accessibilityRole="button"
              accessibilityLabel="Marquer la mission comme terminee"
              accessibilityState={{ busy: isActioning }}
            >
              <Text variant="label" className="text-white">
                {isActioning ? "..." : "Terminer la mission"}
              </Text>
            </Pressable>
          )}

          {/* Cancel (both roles, when not completed/cancelled) */}
          {(isRequester || isMissionVolunteer) &&
            !["completed", "cancelled", "conflict_declined"].includes(
              mission.status,
            ) && (
              <Pressable
                className="min-h-touch items-center justify-center"
                onPress={handleCancel}
                disabled={isActioning}
                accessibilityRole="button"
                accessibilityLabel="Annuler la mission"
              >
                <Text variant="body" className="text-danger-500">
                  Annuler la mission
                </Text>
              </Pressable>
            )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
