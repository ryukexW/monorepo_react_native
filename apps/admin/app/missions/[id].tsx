import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Image,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  MISSION_STATUSES,
  type MissionsRow,
  type MessagesRow,
  type ProfilesRow,
  type UsersRow,
  type MissionStatus,
} from "@voir-ensemble/shared";
import { getAdminSupabase } from "../_layout";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ParticipantInfo {
  user: UsersRow;
  profile: ProfilesRow | null;
}

// ---------------------------------------------------------------------------
// Status timeline
// ---------------------------------------------------------------------------

const STATUS_ORDER: MissionStatus[] = [
  "pending",
  "accepted",
  "in_progress",
  "completed",
];

function StatusTimeline({ currentStatus }: { currentStatus: MissionStatus }) {
  const isCancelled = currentStatus === "cancelled" || currentStatus === "conflict_declined";
  const currentIndex = STATUS_ORDER.indexOf(currentStatus);

  return (
    <View className="flex-row items-center gap-0" accessibilityRole="progressbar" accessibilityLabel={`Statut: ${currentStatus}`}>
      {STATUS_ORDER.map((status, index) => {
        const isActive = index <= currentIndex && !isCancelled;
        const isCurrent = status === currentStatus;
        const label = MISSION_STATUSES.find((m) => m.value === status)?.label ?? status;

        return (
          <React.Fragment key={status}>
            {index > 0 && (
              <View
                className={`h-1 flex-1 rounded ${
                  isActive ? "bg-indigo-500" : "bg-gray-200"
                }`}
              />
            )}
            <View className="items-center">
              <View
                className={`w-10 h-10 rounded-full items-center justify-center border-2 ${
                  isCurrent
                    ? "border-indigo-500 bg-indigo-500"
                    : isActive
                      ? "border-indigo-500 bg-indigo-100"
                      : "border-gray-300 bg-white"
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    isCurrent ? "text-white" : isActive ? "text-indigo-600" : "text-gray-400"
                  }`}
                >
                  {index + 1}
                </Text>
              </View>
              <Text
                className={`text-xs mt-1 text-center ${
                  isCurrent ? "text-indigo-700 font-semibold" : "text-gray-500"
                }`}
                style={{ width: 80 }}
              >
                {label}
              </Text>
            </View>
          </React.Fragment>
        );
      })}

      {/* Cancelled / conflict branch */}
      {isCancelled && (
        <>
          <View className="h-1 flex-1 rounded bg-red-300" />
          <View className="items-center">
            <View className="w-10 h-10 rounded-full items-center justify-center border-2 border-red-500 bg-red-500">
              <Text className="text-white text-xs font-bold">{"\u2717"}</Text>
            </View>
            <Text className="text-xs mt-1 text-red-700 font-semibold text-center" style={{ width: 80 }}>
              {currentStatus === "cancelled" ? "Annulee" : "Conflit"}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Participant card
// ---------------------------------------------------------------------------

function ParticipantCard({
  label,
  participant,
  onViewProfile,
}: {
  label: string;
  participant: ParticipantInfo | null;
  onViewProfile?: () => void;
}) {
  if (!participant) {
    return (
      <View className="bg-gray-50 rounded-xl p-4 flex-1 border border-dashed border-gray-200">
        <Text className="text-xs font-medium text-gray-500 mb-2">{label}</Text>
        <Text className="text-sm text-gray-400 italic">Non assigne</Text>
      </View>
    );
  }

  const { user, profile } = participant;

  return (
    <View className="bg-white rounded-xl p-4 flex-1 border border-gray-200">
      <Text className="text-xs font-medium text-gray-500 mb-3">{label}</Text>
      <View className="flex-row items-center gap-3">
        {profile?.photo_url ? (
          <Image
            source={{ uri: profile.photo_url }}
            className="w-12 h-12 rounded-full"
            accessibilityLabel={`Photo de ${profile.display_name}`}
          />
        ) : (
          <View className="w-12 h-12 rounded-full bg-gray-200 items-center justify-center">
            <Text className="text-gray-500 text-lg font-bold">
              {(profile?.display_name ?? user.email).charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View className="flex-1">
          <Text className="text-sm font-semibold text-gray-900">
            {profile?.display_name ?? "Sans nom"}
          </Text>
          <Text className="text-xs text-gray-500">{user.email}</Text>
          <View className="flex-row gap-1 mt-1">
            <View className={`px-1.5 py-0.5 rounded ${user.role === "malvoyant" ? "bg-orange-100" : "bg-purple-100"}`}>
              <Text className={`text-xs ${user.role === "malvoyant" ? "text-orange-700" : "text-purple-700"}`}>
                {user.role === "malvoyant" ? "Beneficiaire" : "Benevole"}
              </Text>
            </View>
            <View className={`px-1.5 py-0.5 rounded ${user.status === "verified" ? "bg-green-100" : "bg-amber-100"}`}>
              <Text className={`text-xs ${user.status === "verified" ? "text-green-700" : "text-amber-700"}`}>
                {user.status}
              </Text>
            </View>
          </View>
        </View>
        {onViewProfile && (
          <Pressable
            onPress={onViewProfile}
            accessibilityRole="link"
            accessibilityLabel={`Voir le profil de ${profile?.display_name ?? user.email}`}
            className="bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg"
          >
            <Text className="text-indigo-700 text-xs font-semibold">Profil</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function MissionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [mission, setMission] = useState<MissionsRow | null>(null);
  const [requester, setRequester] = useState<ParticipantInfo | null>(null);
  const [volunteer, setVolunteer] = useState<ParticipantInfo | null>(null);
  const [messages, setMessages] = useState<MessagesRow[]>([]);
  const [serviceLabels, setServiceLabels] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [adminNotes, setAdminNotes] = useState("");

  // ---- Fetch mission data ---------------------------------------------------

  const fetchMissionData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const supabase = getAdminSupabase();

      // Fetch mission
      const { data: missionData, error: missionError } = await supabase
        .from("missions")
        .select("*")
        .eq("id", id)
        .single();

      if (missionError) throw missionError;
      setMission(missionData);
      setAdminNotes(missionData.notes ?? "");

      // Fetch participants in parallel
      const fetchParticipant = async (userId: string | null): Promise<ParticipantInfo | null> => {
        if (!userId) return null;
        const [userRes, profileRes] = await Promise.all([
          supabase.from("users").select("*").eq("id", userId).single(),
          supabase.from("profiles").select("*").eq("user_id", userId).single(),
        ]);
        if (userRes.error) return null;
        return {
          user: userRes.data,
          profile: profileRes.data,
        };
      };

      const [req, vol, messagesRes, servicesRes] = await Promise.all([
        fetchParticipant(missionData.requester_id),
        fetchParticipant(missionData.volunteer_id),
        supabase
          .from("messages")
          .select("*")
          .eq("mission_id", id)
          .order("sent_at", { ascending: true })
          .limit(50),
        supabase
          .from("mission_services")
          .select("services(label)")
          .eq("mission_id", id),
      ]);

      setRequester(req);
      setVolunteer(vol);
      setMessages(messagesRes.data ?? []);
      setServiceLabels(
        (servicesRes.data ?? []).map((s: any) => s.services?.label).filter(Boolean),
      );
    } catch (err) {
      console.error("Failed to fetch mission data:", err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchMissionData();
  }, [fetchMissionData]);

  // ---- Admin actions --------------------------------------------------------

  const handleForceCancel = useCallback(async () => {
    if (!mission) return;
    const confirmed = confirm(
      "Voulez-vous vraiment forcer l'annulation de cette mission ?",
    );
    if (!confirmed) return;

    setActionLoading(true);
    try {
      const supabase = getAdminSupabase();
      await supabase
        .from("missions")
        .update({
          status: "cancelled",
          cancelled_reason: adminNotes || "Annulee par l'administrateur",
          notes: adminNotes || mission.notes,
        })
        .eq("id", mission.id);
      await fetchMissionData();
    } catch (err) {
      console.error("Force cancel failed:", err);
    } finally {
      setActionLoading(false);
    }
  }, [mission, adminNotes, fetchMissionData]);

  const handleReassign = useCallback(async () => {
    if (!mission) return;
    // Reset volunteer assignment to make it available again
    setActionLoading(true);
    try {
      const supabase = getAdminSupabase();
      await supabase
        .from("missions")
        .update({
          volunteer_id: null,
          status: "pending",
          notes: adminNotes || mission.notes,
        })
        .eq("id", mission.id);
      await fetchMissionData();
    } catch (err) {
      console.error("Reassign failed:", err);
    } finally {
      setActionLoading(false);
    }
  }, [mission, adminNotes, fetchMissionData]);

  const handleResolveConflict = useCallback(async () => {
    if (!mission) return;
    setActionLoading(true);
    try {
      const supabase = getAdminSupabase();
      await supabase
        .from("missions")
        .update({
          status: "completed",
          notes: adminNotes || "Conflit resolu par l'administrateur",
        })
        .eq("id", mission.id);
      await fetchMissionData();
    } catch (err) {
      console.error("Resolve conflict failed:", err);
    } finally {
      setActionLoading(false);
    }
  }, [mission, adminNotes, fetchMissionData]);

  const handleSaveNotes = useCallback(async () => {
    if (!mission) return;
    setActionLoading(true);
    try {
      const supabase = getAdminSupabase();
      await supabase
        .from("missions")
        .update({ notes: adminNotes })
        .eq("id", mission.id);
      await fetchMissionData();
    } catch (err) {
      console.error("Save notes failed:", err);
    } finally {
      setActionLoading(false);
    }
  }, [mission, adminNotes, fetchMissionData]);

  // ---- Render: Loading ------------------------------------------------------

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <ActivityIndicator size="large" color="#6366F1" />
        <Text className="text-gray-400 mt-3">Chargement de la mission...</Text>
      </View>
    );
  }

  if (!mission) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <Text className="text-gray-500 text-lg">Mission introuvable.</Text>
        <Pressable
          onPress={() => router.push("/missions" as never)}
          className="mt-4 bg-indigo-600 px-4 py-2 rounded-xl"
        >
          <Text className="text-white text-sm font-semibold">Retour aux missions</Text>
        </Pressable>
      </View>
    );
  }

  const isFinal = ["completed", "cancelled", "conflict_declined"].includes(mission.status);

  return (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
      {/* Back button + title */}
      <View className="flex-row items-center gap-3 mb-6">
        <Pressable
          onPress={() => router.push("/missions" as never)}
          accessibilityRole="button"
          accessibilityLabel="Retour aux missions"
          className="bg-gray-100 hover:bg-gray-200 rounded-lg px-3 py-1.5"
        >
          <Text className="text-sm text-gray-700">{"\u2190"} Retour</Text>
        </Pressable>
        <Text className="text-2xl font-bold text-gray-900">
          Mission {mission.id.slice(0, 8)}...
        </Text>
        {mission.is_urgent && (
          <View className="bg-red-100 px-3 py-1 rounded-full">
            <Text className="text-red-700 text-xs font-bold">URGENT</Text>
          </View>
        )}
      </View>

      {/* Status timeline */}
      <View className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
        <Text className="text-sm font-medium text-gray-500 mb-4">Progression de la mission</Text>
        <StatusTimeline currentStatus={mission.status} />
      </View>

      {/* Two-column layout */}
      <View className="flex-row gap-6">
        {/* Left column */}
        <View className="flex-1">
          {/* Mission details */}
          <View className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
            <Text className="text-lg font-semibold text-gray-900 mb-4">Details de la mission</Text>

            <View className="gap-3">
              <View className="flex-row">
                <Text className="text-sm text-gray-500 w-36">ID</Text>
                <Text className="text-sm text-gray-900 flex-1 font-mono">{mission.id}</Text>
              </View>
              <View className="flex-row">
                <Text className="text-sm text-gray-500 w-36">Statut</Text>
                <View className="flex-1">
                  <View className={`self-start px-2.5 py-0.5 rounded-full ${
                    mission.status === "completed" ? "bg-green-100" :
                    mission.status === "cancelled" ? "bg-red-100" :
                    mission.status === "in_progress" ? "bg-purple-100" :
                    "bg-amber-100"
                  }`}>
                    <Text className={`text-xs font-semibold ${
                      mission.status === "completed" ? "text-green-700" :
                      mission.status === "cancelled" ? "text-red-700" :
                      mission.status === "in_progress" ? "text-purple-700" :
                      "text-amber-700"
                    }`}>
                      {MISSION_STATUSES.find((m) => m.value === mission.status)?.label ?? mission.status}
                    </Text>
                  </View>
                </View>
              </View>
              <View className="flex-row">
                <Text className="text-sm text-gray-500 w-36">Description</Text>
                <Text className="text-sm text-gray-900 flex-1">{mission.description}</Text>
              </View>
              <View className="flex-row">
                <Text className="text-sm text-gray-500 w-36">Services</Text>
                <View className="flex-1 flex-row flex-wrap gap-1">
                  {serviceLabels.length > 0 ? (
                    serviceLabels.map((label, i) => (
                      <View key={i} className="bg-indigo-50 px-2 py-0.5 rounded">
                        <Text className="text-indigo-700 text-xs">{label}</Text>
                      </View>
                    ))
                  ) : (
                    <Text className="text-sm text-gray-400">-</Text>
                  )}
                </View>
              </View>
              <View className="flex-row">
                <Text className="text-sm text-gray-500 w-36">Date prevue</Text>
                <Text className="text-sm text-gray-900 flex-1">
                  {mission.scheduled_at
                    ? new Date(mission.scheduled_at).toLocaleDateString("fr-FR", {
                        weekday: "long",
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                      })
                    : "Non planifiee"}
                </Text>
              </View>
              <View className="flex-row">
                <Text className="text-sm text-gray-500 w-36">Horaires</Text>
                <Text className="text-sm text-gray-900 flex-1">
                  {mission.scheduled_time_start && mission.scheduled_time_end
                    ? `${mission.scheduled_time_start} - ${mission.scheduled_time_end}`
                    : "Non definis"}
                </Text>
              </View>
              <View className="flex-row">
                <Text className="text-sm text-gray-500 w-36">Urgence</Text>
                <Text className={`text-sm flex-1 font-semibold ${mission.is_urgent ? "text-red-600" : "text-gray-600"}`}>
                  {mission.is_urgent ? "Oui" : "Non"}
                </Text>
              </View>
              <View className="flex-row">
                <Text className="text-sm text-gray-500 w-36">Creee le</Text>
                <Text className="text-sm text-gray-900 flex-1">
                  {new Date(mission.created_at).toLocaleDateString("fr-FR", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
              {mission.cancelled_reason && (
                <View className="flex-row">
                  <Text className="text-sm text-gray-500 w-36">Raison annulation</Text>
                  <Text className="text-sm text-red-700 flex-1">{mission.cancelled_reason}</Text>
                </View>
              )}
            </View>
          </View>

          {/* Participants */}
          <View className="flex-row gap-4 mb-6">
            <ParticipantCard
              label="Demandeur (beneficiaire)"
              participant={requester}
              onViewProfile={
                requester
                  ? () => router.push(`/users/${requester.user.id}` as never)
                  : undefined
              }
            />
            <ParticipantCard
              label="Benevole"
              participant={volunteer}
              onViewProfile={
                volunteer
                  ? () => router.push(`/users/${volunteer.user.id}` as never)
                  : undefined
              }
            />
          </View>

          {/* Messages preview */}
          <View className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
            <Text className="text-lg font-semibold text-gray-900 mb-4">
              Messages ({messages.length})
            </Text>

            {messages.length === 0 ? (
              <Text className="text-sm text-gray-400 py-4">Aucun message echange.</Text>
            ) : (
              <View className="gap-2 max-h-[400px]">
                {messages.slice(0, 20).map((msg) => {
                  const isRequester = msg.sender_id === mission.requester_id;
                  const senderName = isRequester
                    ? requester?.profile?.display_name ?? "Demandeur"
                    : volunteer?.profile?.display_name ?? "Benevole";

                  return (
                    <View
                      key={msg.id}
                      className={`p-3 rounded-xl ${
                        msg.is_system
                          ? "bg-gray-50 border border-gray-100"
                          : isRequester
                            ? "bg-orange-50"
                            : "bg-purple-50"
                      }`}
                    >
                      <View className="flex-row items-center justify-between mb-1">
                        <Text className="text-xs font-semibold text-gray-700">
                          {msg.is_system ? "Systeme" : senderName}
                        </Text>
                        <Text className="text-xs text-gray-400">
                          {new Date(msg.sent_at).toLocaleString("fr-FR", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </Text>
                      </View>
                      <Text className="text-sm text-gray-800">
                        {msg.content ?? "[Message vocal]"}
                      </Text>
                    </View>
                  );
                })}
                {messages.length > 20 && (
                  <Text className="text-xs text-gray-400 text-center py-2">
                    ... et {messages.length - 20} messages supplementaires
                  </Text>
                )}
              </View>
            )}
          </View>
        </View>

        {/* Right column: Admin intervention */}
        <View className="w-96">
          <View className="bg-white rounded-2xl border border-gray-200 p-6 sticky top-6">
            <Text className="text-lg font-semibold text-gray-900 mb-4">
              Intervention administrateur
            </Text>

            {/* Admin notes */}
            <View className="mb-4">
              <Text className="text-xs font-medium text-gray-500 mb-1">Notes de la mission</Text>
              <TextInput
                value={adminNotes}
                onChangeText={setAdminNotes}
                placeholder="Ajouter des notes..."
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={4}
                accessibilityLabel="Notes administrateur"
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 bg-gray-50 min-h-[100px]"
                style={{ textAlignVertical: "top" }}
              />
              <Pressable
                onPress={handleSaveNotes}
                disabled={actionLoading}
                className="bg-gray-100 hover:bg-gray-200 rounded-lg px-3 py-1.5 mt-2 self-start disabled:opacity-50"
              >
                <Text className="text-gray-700 text-xs font-medium">Sauvegarder les notes</Text>
              </Pressable>
            </View>

            {/* Action buttons */}
            {!isFinal && (
              <View className="gap-3 border-t border-gray-100 pt-4">
                <Text className="text-xs font-medium text-gray-500">Actions</Text>

                {/* Force cancel */}
                <Pressable
                  onPress={handleForceCancel}
                  disabled={actionLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Forcer l'annulation"
                  className="bg-red-600 hover:bg-red-700 rounded-xl py-2.5 items-center disabled:opacity-50"
                >
                  <Text className="text-white text-sm font-semibold">Forcer l'annulation</Text>
                </Pressable>

                {/* Reassign */}
                {mission.volunteer_id && (
                  <Pressable
                    onPress={handleReassign}
                    disabled={actionLoading}
                    accessibilityRole="button"
                    accessibilityLabel="Retirer le benevole et reouvrir la mission"
                    className="bg-amber-600 hover:bg-amber-700 rounded-xl py-2.5 items-center disabled:opacity-50"
                  >
                    <Text className="text-white text-sm font-semibold">
                      Reassigner (retirer le benevole)
                    </Text>
                  </Pressable>
                )}

                {/* Resolve conflict */}
                {mission.status === "conflict_declined" && (
                  <Pressable
                    onPress={handleResolveConflict}
                    disabled={actionLoading}
                    accessibilityRole="button"
                    accessibilityLabel="Resoudre le conflit et marquer comme terminee"
                    className="bg-green-600 hover:bg-green-700 rounded-xl py-2.5 items-center disabled:opacity-50"
                  >
                    <Text className="text-white text-sm font-semibold">
                      Resoudre le conflit
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {isFinal && (
              <View className="bg-gray-50 rounded-xl p-4 mt-2">
                <Text className="text-sm text-gray-500 text-center">
                  Cette mission est terminee. Aucune action disponible.
                </Text>
              </View>
            )}

            {actionLoading && (
              <View className="items-center mt-3">
                <ActivityIndicator size="small" color="#6366F1" />
              </View>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
