import React, { useEffect, useState, useCallback } from "react";
import { View, Pressable, ScrollView, AccessibilityInfo, Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { Image } from "expo-image";
import { Audio } from "expo-av";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { SERVICE_CATEGORIES } from "@voir-ensemble/shared";
import type { ProfilesRow, UsersRow } from "@voir-ensemble/shared";
import { useAuth } from "../../_layout";

// ---------------------------------------------------------------------------
// User profile detail
// ---------------------------------------------------------------------------

interface UserProfile extends ProfilesRow {
  users: UsersRow;
}

export default function UserDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { supabase, user: currentUser } = useAuth();
  const { darkMode, audioAssistance } = useAccessibilityContext();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [missionCount, setMissionCount] = useState(0);

  useEffect(() => {
    if (!id) return;

    async function fetchProfile() {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("*, users(*)")
          .eq("user_id", id)
          .single();

        if (!error && data) {
          setProfile(data as unknown as UserProfile);
        }

        // Fetch completed missions count
        const { count } = await supabase
          .from("missions")
          .select("*", { count: "exact", head: true })
          .eq("volunteer_id", id)
          .eq("status", "completed");
        setMissionCount(count ?? 0);
      } catch {
        // Failed to fetch
      } finally {
        setIsLoading(false);
      }
    }

    fetchProfile();
  }, [id, supabase]);

  // Cleanup sound on unmount
  useEffect(() => {
    return () => {
      sound?.unloadAsync();
    };
  }, [sound]);

  const handlePlayAudio = useCallback(async () => {
    if (!profile?.voice_recording_url) return;

    try {
      if (isPlayingAudio && sound) {
        await sound.stopAsync();
        setIsPlayingAudio(false);
        return;
      }

      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: profile.voice_recording_url },
        { shouldPlay: true },
      );
      setSound(newSound);
      setIsPlayingAudio(true);
      AccessibilityInfo.announceForAccessibility("Lecture de la presentation audio.");

      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsPlayingAudio(false);
        }
      });
    } catch {
      Alert.alert("Erreur", "Impossible de lire l'enregistrement audio.");
    }
  }, [profile, isPlayingAudio, sound]);

  const handleMessage = useCallback(() => {
    if (!id) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Navigate to or create a chat with this user
    router.push(`/chat/${id}`);
  }, [id, router]);

  const handleReport = useCallback(() => {
    Alert.alert(
      "Signaler un probleme",
      "Etes-vous sur de vouloir signaler cet utilisateur ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Signaler",
          style: "destructive",
          onPress: async () => {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            AccessibilityInfo.announceForAccessibility("Signalement envoye.");
          },
        },
      ],
    );
  }, []);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  if (isLoading) {
    return (
      <SafeAreaView className={`flex-1 ${bgColor} items-center justify-center`}>
        <Text variant="body" className="text-neutral-500">
          Chargement...
        </Text>
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView className={`flex-1 ${bgColor} items-center justify-center px-6`}>
        <Text variant="subheading" className="text-center mb-4">
          Profil introuvable
        </Text>
        <Pressable
          className="min-h-touch px-6 rounded-button items-center justify-center bg-beneficiary-500"
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Text variant="label" className="text-white">
            Retour
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const isVolunteer = profile.users.role === "benevole";
  const isVerified = profile.users.status === "verified";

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

        {/* Profile header */}
        <View className="items-center px-6 mb-6">
          {/* Photo */}
          <View className="relative mb-4">
            {profile.photo_url ? (
              <Image
                source={{ uri: profile.photo_url }}
                style={{ width: 120, height: 120, borderRadius: 60 }}
                contentFit="cover"
                accessibilityLabel={`Photo de ${profile.display_name}`}
              />
            ) : (
              <View
                className={`w-[120px] h-[120px] rounded-full items-center justify-center ${
                  isVolunteer ? "bg-volunteer-100" : "bg-beneficiary-100"
                }`}
              >
                <Text
                  variant="heading"
                  className={isVolunteer ? "text-volunteer-600" : "text-beneficiary-600"}
                  style={{ fontSize: 40 }}
                >
                  {profile.display_name.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}

            {/* Role badge */}
            <View
              className={`absolute -bottom-1 -right-1 px-3 py-1 rounded-pill ${
                isVolunteer ? "bg-volunteer-500" : "bg-beneficiary-500"
              }`}
            >
              <Text variant="caption" className="text-white font-bold">
                {isVolunteer ? "Benevole" : "Beneficiaire"}
              </Text>
            </View>
          </View>

          <Text
            variant="heading"
            className="text-center"
            accessibilityRole="header"
          >
            {profile.display_name}
          </Text>

          {profile.pronouns && (
            <Text variant="body-sm" className="text-neutral-500">
              {profile.pronouns}
            </Text>
          )}

          {/* Verified badge */}
          {isVerified && (
            <View
              className="flex-row items-center mt-2 px-3 py-1 rounded-pill bg-success-50"
              accessible
              accessibilityLabel="Profil verifie"
            >
              <Text variant="caption" className="text-success-600 font-bold">
                Verifie
              </Text>
            </View>
          )}
        </View>

        {/* Stats (volunteer) */}
        {isVolunteer && (
          <View
            className={`${cardBg} mx-6 rounded-card p-4 flex-row mb-6 border ${borderColor}`}
            accessible
            accessibilityLabel={`${missionCount} missions completees`}
          >
            <View className="flex-1 items-center">
              <Text variant="heading" className="text-volunteer-500">
                {missionCount}
              </Text>
              <Text variant="caption" className="text-neutral-500">
                Missions
              </Text>
            </View>
            <View className={`w-px ${darkMode ? "bg-neutral-700" : "bg-neutral-200"}`} />
            <View className="flex-1 items-center">
              <Text variant="heading" className="text-volunteer-500">
                {missionCount}
              </Text>
              <Text variant="caption" className="text-neutral-500">
                Evaluations
              </Text>
            </View>
          </View>
        )}

        {/* Audio presentation */}
        {profile.voice_recording_url && (
          <View className="px-6 mb-6">
            <Pressable
              className={`${cardBg} rounded-card p-4 flex-row items-center border ${borderColor}`}
              onPress={handlePlayAudio}
              accessibilityRole="button"
              accessibilityLabel={
                isPlayingAudio
                  ? "Arreter la presentation audio"
                  : "Ecouter la presentation audio"
              }
            >
              <View
                className={`w-12 h-12 rounded-full items-center justify-center mr-3 ${
                  isPlayingAudio ? "bg-beneficiary-500" : "bg-beneficiary-100"
                }`}
              >
                <Text
                  variant="label"
                  className={isPlayingAudio ? "text-white" : "text-beneficiary-600"}
                >
                  {isPlayingAudio ? "■" : "▶"}
                </Text>
              </View>
              <View className="flex-1">
                <Text variant="label">Presentation audio</Text>
                <Text variant="caption" className="text-neutral-500">
                  {isPlayingAudio ? "Lecture en cours..." : "Appuyez pour ecouter"}
                </Text>
              </View>
            </Pressable>
          </View>
        )}

        {/* Bio */}
        {profile.bio && (
          <View className="px-6 mb-6">
            <Text variant="label" className="mb-2">
              A propos
            </Text>
            <Text variant="body" className="text-neutral-500 leading-6">
              {profile.bio}
            </Text>
          </View>
        )}

        {/* Services */}
        {profile.selected_services && profile.selected_services.length > 0 && (
          <View className="px-6 mb-6">
            <Text variant="label" className="mb-2">
              Services
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {profile.selected_services.map((serviceId) => {
                const cat = SERVICE_CATEGORIES.find((c) => c.id === serviceId);
                return cat ? (
                  <View
                    key={serviceId}
                    className={`px-3 py-2 rounded-pill ${
                      darkMode ? "bg-neutral-800" : "bg-neutral-100"
                    }`}
                    accessible
                    accessibilityLabel={cat.label}
                  >
                    <Text variant="body-sm">{cat.label}</Text>
                  </View>
                ) : null;
              })}
            </View>
          </View>
        )}

        {/* Actions */}
        <View className="px-6 gap-3">
          <Pressable
            className={`min-h-touch-lg rounded-button items-center justify-center ${
              isVolunteer ? "bg-volunteer-500" : "bg-beneficiary-500"
            }`}
            onPress={handleMessage}
            accessibilityRole="button"
            accessibilityLabel={`Envoyer un message a ${profile.display_name}`}
          >
            <Text variant="label" className="text-white">
              Envoyer un message
            </Text>
          </Pressable>

          <Pressable
            className="min-h-touch items-center justify-center"
            onPress={handleReport}
            accessibilityRole="button"
            accessibilityLabel="Signaler un probleme avec cet utilisateur"
          >
            <Text variant="body" className="text-danger-500">
              Signaler un probleme
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
