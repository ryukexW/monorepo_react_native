import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Image,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import type {
  UsersRow,
  ProfilesRow,
  VerificationsRow,
  MissionsRow,
  UserRole,
  UserStatus,
} from "@voir-ensemble/shared";
import { USER_ROLES } from "@voir-ensemble/shared";
import { getAdminSupabase } from "../_layout";

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function SectionTitle({ children }: { children: string }) {
  return (
    <Text className="text-lg font-semibold text-gray-900 mb-3">{children}</Text>
  );
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View className="flex-row py-2 border-b border-gray-50">
      <Text className="text-sm text-gray-500 w-40">{label}</Text>
      <Text className="text-sm text-gray-900 flex-1">{value ?? "Non renseigne"}</Text>
    </View>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; text: string }> = {
    pending:   { bg: "bg-amber-100",  text: "text-amber-700" },
    verified:  { bg: "bg-green-100",  text: "text-green-700" },
    suspended: { bg: "bg-red-100",    text: "text-red-700" },
    approved:  { bg: "bg-green-100",  text: "text-green-700" },
    rejected:  { bg: "bg-red-100",    text: "text-red-700" },
    expired:   { bg: "bg-gray-100",   text: "text-gray-600" },
  };
  const s = styles[status] ?? { bg: "bg-gray-100", text: "text-gray-600" };
  return (
    <View className={`${s.bg} px-2.5 py-0.5 rounded-full self-start`}>
      <Text className={`${s.text} text-xs font-semibold capitalize`}>{status}</Text>
    </View>
  );
}

function MissionStatusBadge({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    pending: "bg-amber-100 text-amber-700",
    accepted: "bg-blue-100 text-blue-700",
    in_progress: "bg-purple-100 text-purple-700",
    completed: "bg-green-100 text-green-700",
    cancelled: "bg-red-100 text-red-700",
    conflict_declined: "bg-gray-100 text-gray-600",
  };
  const cls = colorMap[status] ?? "bg-gray-100 text-gray-600";
  return (
    <View className={`px-2 py-0.5 rounded-full self-start ${cls.split(" ")[0]}`}>
      <Text className={`text-xs font-semibold capitalize ${cls.split(" ")[1]}`}>
        {status.replace(/_/g, " ")}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function UserDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [user, setUser] = useState<UsersRow | null>(null);
  const [profile, setProfile] = useState<ProfilesRow | null>(null);
  const [verifications, setVerifications] = useState<VerificationsRow[]>([]);
  const [missions, setMissions] = useState<MissionsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Editable fields
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editBio, setEditBio] = useState("");
  const [adminNotes, setAdminNotes] = useState("");

  // ---- Fetch user data ------------------------------------------------------

  const fetchUserData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const supabase = getAdminSupabase();

      const [userResult, profileResult, verificationsResult, missionsResult] =
        await Promise.all([
          supabase.from("users").select("*").eq("id", id).single(),
          supabase.from("profiles").select("*").eq("user_id", id).single(),
          supabase
            .from("verifications")
            .select("*")
            .eq("user_id", id)
            .order("created_at", { ascending: false }),
          supabase
            .from("missions")
            .select("*")
            .or(`requester_id.eq.${id},volunteer_id.eq.${id}`)
            .order("created_at", { ascending: false })
            .limit(50),
        ]);

      if (userResult.error) throw userResult.error;

      setUser(userResult.data);
      setProfile(profileResult.data);
      setVerifications(verificationsResult.data ?? []);
      setMissions(missionsResult.data ?? []);

      // Initialize edit fields
      setEditName(profileResult.data?.display_name ?? "");
      setEditEmail(userResult.data.email);
      setEditBio(profileResult.data?.bio ?? "");
    } catch (err) {
      console.error("Failed to fetch user data:", err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchUserData();
  }, [fetchUserData]);

  // ---- Admin actions --------------------------------------------------------

  const handleUpdateProfile = useCallback(async () => {
    if (!user || !profile) return;
    setActionLoading(true);
    try {
      const supabase = getAdminSupabase();

      // Update user email if changed
      if (editEmail !== user.email) {
        await supabase.from("users").update({ email: editEmail }).eq("id", user.id);
      }

      // Update profile fields
      await supabase
        .from("profiles")
        .update({
          display_name: editName,
          bio: editBio || null,
        })
        .eq("user_id", user.id);

      setEditMode(false);
      await fetchUserData();
    } catch (err) {
      console.error("Failed to update profile:", err);
      alert("Erreur lors de la mise a jour du profil.");
    } finally {
      setActionLoading(false);
    }
  }, [user, profile, editName, editEmail, editBio, fetchUserData]);

  const handleVerify = useCallback(async () => {
    if (!user) return;
    setActionLoading(true);
    try {
      const supabase = getAdminSupabase();
      await supabase.from("users").update({ status: "verified" }).eq("id", user.id);

      // Approve all pending verifications
      await supabase
        .from("verifications")
        .update({
          status: "approved",
          admin_notes: adminNotes || null,
          verified_at: new Date().toISOString(),
        })
        .eq("user_id", user.id)
        .eq("status", "pending");

      await fetchUserData();
    } catch (err) {
      console.error("Verify failed:", err);
    } finally {
      setActionLoading(false);
    }
  }, [user, adminNotes, fetchUserData]);

  const handleReject = useCallback(async () => {
    if (!user || !adminNotes.trim()) {
      alert("Veuillez ajouter un motif de refus dans les notes.");
      return;
    }
    setActionLoading(true);
    try {
      const supabase = getAdminSupabase();

      // Reject all pending verifications
      await supabase
        .from("verifications")
        .update({
          status: "rejected",
          admin_notes: adminNotes,
          verified_at: new Date().toISOString(),
        })
        .eq("user_id", user.id)
        .eq("status", "pending");

      await fetchUserData();
    } catch (err) {
      console.error("Reject failed:", err);
    } finally {
      setActionLoading(false);
    }
  }, [user, adminNotes, fetchUserData]);

  const handleSuspend = useCallback(async () => {
    if (!user) return;
    setActionLoading(true);
    try {
      const supabase = getAdminSupabase();
      await supabase.from("users").update({ status: "suspended" }).eq("id", user.id);
      await fetchUserData();
    } catch (err) {
      console.error("Suspend failed:", err);
    } finally {
      setActionLoading(false);
    }
  }, [user, fetchUserData]);

  const handleUnsuspend = useCallback(async () => {
    if (!user) return;
    setActionLoading(true);
    try {
      const supabase = getAdminSupabase();
      await supabase.from("users").update({ status: "verified" }).eq("id", user.id);
      await fetchUserData();
    } catch (err) {
      console.error("Unsuspend failed:", err);
    } finally {
      setActionLoading(false);
    }
  }, [user, fetchUserData]);

  const handleDelete = useCallback(async () => {
    if (!user) return;
    const confirmed = confirm(
      `Supprimer definitivement l'utilisateur ${profile?.display_name ?? user.email} ? Cette action est irreversible.`,
    );
    if (!confirmed) return;

    setActionLoading(true);
    try {
      const supabase = getAdminSupabase();

      // Delete in order: messages, missions, verifications, profiles, users
      await supabase.from("messages").delete().or(`sender_id.eq.${user.id}`);
      await supabase.from("missions").delete().or(`requester_id.eq.${user.id},volunteer_id.eq.${user.id}`);
      await supabase.from("verifications").delete().eq("user_id", user.id);
      await supabase.from("profiles").delete().eq("user_id", user.id);
      await supabase.from("users").delete().eq("id", user.id);

      router.push("/users" as never);
    } catch (err) {
      console.error("Delete failed:", err);
      alert("Erreur lors de la suppression.");
    } finally {
      setActionLoading(false);
    }
  }, [user, profile, router, fetchUserData]);

  // ---- Render: Loading ------------------------------------------------------

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <ActivityIndicator size="large" color="#6366F1" />
        <Text className="text-gray-400 mt-3">Chargement du profil...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <Text className="text-gray-500 text-lg">Utilisateur introuvable.</Text>
        <Pressable
          onPress={() => router.push("/users" as never)}
          className="mt-4 bg-indigo-600 px-4 py-2 rounded-xl"
        >
          <Text className="text-white text-sm font-semibold">Retour aux utilisateurs</Text>
        </Pressable>
      </View>
    );
  }

  // ---- Render: Content ------------------------------------------------------

  return (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
      {/* Back button + title */}
      <View className="flex-row items-center gap-3 mb-6">
        <Pressable
          onPress={() => router.push("/users" as never)}
          accessibilityRole="button"
          accessibilityLabel="Retour aux utilisateurs"
          className="bg-gray-100 hover:bg-gray-200 rounded-lg px-3 py-1.5"
        >
          <Text className="text-sm text-gray-700">{"\u2190"} Retour</Text>
        </Pressable>
        <Text className="text-2xl font-bold text-gray-900">
          {profile?.display_name ?? user.email}
        </Text>
        <StatusBadge status={user.status} />
      </View>

      <View className="flex-row gap-6">
        {/* Left column: Profile card */}
        <View className="flex-1">
          <View className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
            <SectionTitle>Profil utilisateur</SectionTitle>

            {/* Avatar + basic info */}
            <View className="flex-row items-start gap-4 mb-4">
              {profile?.photo_url ? (
                <Image
                  source={{ uri: profile.photo_url }}
                  className="w-20 h-20 rounded-2xl"
                  accessibilityLabel={`Photo de ${profile.display_name}`}
                />
              ) : (
                <View className="w-20 h-20 rounded-2xl bg-gray-200 items-center justify-center">
                  <Text className="text-gray-500 text-2xl font-bold">
                    {(profile?.display_name ?? user.email).charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}

              <View className="flex-1">
                {editMode ? (
                  <View className="gap-2">
                    <TextInput
                      value={editName}
                      onChangeText={setEditName}
                      placeholder="Nom d'affichage"
                      accessibilityLabel="Nom d'affichage"
                      className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
                    />
                    <TextInput
                      value={editEmail}
                      onChangeText={setEditEmail}
                      placeholder="Email"
                      accessibilityLabel="Email"
                      className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
                    />
                    <TextInput
                      value={editBio}
                      onChangeText={setEditBio}
                      placeholder="Biographie"
                      multiline
                      accessibilityLabel="Biographie"
                      className="border border-gray-200 rounded-lg px-3 py-2 text-sm min-h-[60px]"
                      style={{ textAlignVertical: "top" }}
                    />
                  </View>
                ) : (
                  <View>
                    <Text className="text-lg font-semibold text-gray-900">
                      {profile?.display_name ?? "Sans nom"}
                    </Text>
                    <Text className="text-sm text-gray-500">{user.email}</Text>
                    {profile?.bio && (
                      <Text className="text-sm text-gray-600 mt-1">{profile.bio}</Text>
                    )}
                  </View>
                )}
              </View>
            </View>

            {/* Edit / Save buttons */}
            <View className="flex-row gap-2 mb-4">
              {editMode ? (
                <>
                  <Pressable
                    onPress={handleUpdateProfile}
                    disabled={actionLoading}
                    className="bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-lg disabled:opacity-50"
                  >
                    <Text className="text-white text-sm font-semibold">Sauvegarder</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setEditMode(false)}
                    className="bg-gray-100 hover:bg-gray-200 px-4 py-2 rounded-lg"
                  >
                    <Text className="text-gray-700 text-sm font-medium">Annuler</Text>
                  </Pressable>
                </>
              ) : (
                <Pressable
                  onPress={() => setEditMode(true)}
                  className="bg-gray-100 hover:bg-gray-200 px-4 py-2 rounded-lg"
                >
                  <Text className="text-gray-700 text-sm font-medium">Modifier le profil</Text>
                </Pressable>
              )}
            </View>

            {/* Detail fields */}
            <InfoRow label="ID" value={user.id} />
            <InfoRow label="Role" value={USER_ROLES.find((r) => r.value === user.role)?.label ?? user.role} />
            <InfoRow label="Statut" value={user.status} />
            <InfoRow label="Pronoms" value={profile?.pronouns} />
            <InfoRow label="Date de naissance" value={profile?.date_of_birth} />
            <InfoRow label="Adresse" value={profile?.address} />
            <InfoRow
              label="Services"
              value={profile?.selected_services?.join(", ") ?? null}
            />
            <InfoRow
              label="Inscription"
              value={new Date(user.created_at).toLocaleDateString("fr-FR", {
                day: "2-digit",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            />
            <InfoRow
              label="Accessibilite"
              value={
                profile?.accessibility_prefs
                  ? `Vision: ${profile.accessibility_prefs.vision_level}, Texte: ${profile.accessibility_prefs.text_size}`
                  : null
              }
            />
          </View>

          {/* Mission history */}
          <View className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
            <SectionTitle>Historique des missions ({missions.length})</SectionTitle>

            {missions.length === 0 ? (
              <Text className="text-gray-400 text-sm py-4">Aucune mission.</Text>
            ) : (
              <View>
                {/* Table header */}
                <View className="flex-row border-b border-gray-200 pb-2 mb-2">
                  <Text className="text-xs font-semibold text-gray-500 uppercase w-24">Statut</Text>
                  <Text className="text-xs font-semibold text-gray-500 uppercase flex-1">Description</Text>
                  <Text className="text-xs font-semibold text-gray-500 uppercase w-20">Urgent</Text>
                  <Text className="text-xs font-semibold text-gray-500 uppercase w-28">Date</Text>
                  <Text className="text-xs font-semibold text-gray-500 uppercase w-16">Role</Text>
                </View>

                {missions.map((m) => (
                  <Pressable
                    key={m.id}
                    onPress={() => router.push(`/missions/${m.id}` as never)}
                    className="flex-row items-center py-2.5 border-b border-gray-50 hover:bg-gray-50"
                  >
                    <View className="w-24">
                      <MissionStatusBadge status={m.status} />
                    </View>
                    <Text className="text-sm text-gray-700 flex-1" numberOfLines={1}>
                      {m.description}
                    </Text>
                    <View className="w-20">
                      {m.is_urgent && (
                        <View className="bg-red-100 px-2 py-0.5 rounded-full self-start">
                          <Text className="text-red-700 text-xs font-semibold">Urgent</Text>
                        </View>
                      )}
                    </View>
                    <Text className="text-xs text-gray-500 w-28">
                      {new Date(m.created_at).toLocaleDateString("fr-FR")}
                    </Text>
                    <Text className="text-xs text-gray-500 w-16">
                      {m.requester_id === user.id ? "Demandeur" : "Benevole"}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* Right column: Verifications + Admin actions */}
        <View className="w-96">
          {/* Verifications section */}
          <View className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
            <SectionTitle>Verifications d'identite</SectionTitle>

            {verifications.length === 0 ? (
              <Text className="text-gray-400 text-sm py-2">Aucune verification soumise.</Text>
            ) : (
              <View className="gap-3">
                {verifications.map((v) => (
                  <View
                    key={v.id}
                    className="border border-gray-100 rounded-xl p-3"
                  >
                    <View className="flex-row items-center justify-between mb-2">
                      <Text className="text-xs font-medium text-gray-500 uppercase">
                        {v.type === "liveness" ? "Liveness" : "Document ID"}
                      </Text>
                      <StatusBadge status={v.status} />
                    </View>

                    {/* Document thumbnails */}
                    <View className="flex-row gap-2 mb-2">
                      {v.document_url ? (
                        <Image
                          source={{ uri: v.document_url }}
                          className="w-24 h-16 rounded-lg"
                          resizeMode="cover"
                          accessibilityLabel="Document d'identite"
                        />
                      ) : (
                        <View className="w-24 h-16 rounded-lg bg-gray-100 items-center justify-center">
                          <Text className="text-gray-400 text-xs">Pas de doc</Text>
                        </View>
                      )}
                      {v.selfie_url ? (
                        <Image
                          source={{ uri: v.selfie_url }}
                          className="w-24 h-16 rounded-lg"
                          resizeMode="cover"
                          accessibilityLabel="Selfie"
                        />
                      ) : (
                        <View className="w-24 h-16 rounded-lg bg-gray-100 items-center justify-center">
                          <Text className="text-gray-400 text-xs">Pas de selfie</Text>
                        </View>
                      )}
                    </View>

                    {v.admin_notes && (
                      <Text className="text-xs text-gray-500 italic">
                        Notes: {v.admin_notes}
                      </Text>
                    )}

                    <Text className="text-xs text-gray-400 mt-1">
                      Soumis le {new Date(v.created_at).toLocaleDateString("fr-FR")}
                      {v.verified_at && ` — Traite le ${new Date(v.verified_at).toLocaleDateString("fr-FR")}`}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Admin actions */}
          <View className="bg-white rounded-2xl border border-gray-200 p-6">
            <SectionTitle>Actions administrateur</SectionTitle>

            {/* Admin notes */}
            <View className="mb-4">
              <Text className="text-xs font-medium text-gray-500 mb-1">Notes (pour verification)</Text>
              <TextInput
                value={adminNotes}
                onChangeText={setAdminNotes}
                placeholder="Notes administrateur..."
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={3}
                accessibilityLabel="Notes administrateur"
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 bg-gray-50 min-h-[80px]"
                style={{ textAlignVertical: "top" }}
              />
            </View>

            {/* Action buttons */}
            <View className="gap-2">
              {/* Verify / Reject */}
              {user.status === "pending" && (
                <View className="flex-row gap-2">
                  <Pressable
                    onPress={handleVerify}
                    disabled={actionLoading}
                    accessibilityRole="button"
                    accessibilityLabel="Verifier cet utilisateur"
                    className="flex-1 bg-green-600 hover:bg-green-700 rounded-xl py-2.5 items-center disabled:opacity-50"
                  >
                    <Text className="text-white text-sm font-semibold">Verifier</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleReject}
                    disabled={actionLoading || !adminNotes.trim()}
                    accessibilityRole="button"
                    accessibilityLabel="Rejeter la verification"
                    className="flex-1 bg-red-600 hover:bg-red-700 rounded-xl py-2.5 items-center disabled:opacity-50"
                  >
                    <Text className="text-white text-sm font-semibold">Rejeter</Text>
                  </Pressable>
                </View>
              )}

              {/* Suspend / Unsuspend */}
              {user.status === "verified" && (
                <Pressable
                  onPress={handleSuspend}
                  disabled={actionLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Suspendre cet utilisateur"
                  className="bg-amber-600 hover:bg-amber-700 rounded-xl py-2.5 items-center disabled:opacity-50"
                >
                  <Text className="text-white text-sm font-semibold">Suspendre</Text>
                </Pressable>
              )}

              {user.status === "suspended" && (
                <Pressable
                  onPress={handleUnsuspend}
                  disabled={actionLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Reactiver cet utilisateur"
                  className="bg-green-600 hover:bg-green-700 rounded-xl py-2.5 items-center disabled:opacity-50"
                >
                  <Text className="text-white text-sm font-semibold">Reactiver</Text>
                </Pressable>
              )}

              {/* Delete */}
              <Pressable
                onPress={handleDelete}
                disabled={actionLoading}
                accessibilityRole="button"
                accessibilityLabel="Supprimer definitivement cet utilisateur"
                className="bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl py-2.5 items-center mt-2 disabled:opacity-50"
              >
                <Text className="text-red-700 text-sm font-semibold">
                  Supprimer definitivement
                </Text>
              </Pressable>
            </View>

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
