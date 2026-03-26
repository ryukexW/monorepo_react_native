import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  Pressable,
  ScrollView,
  Switch,
  AccessibilityInfo,
  Alert,
  Linking,
  Modal,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Audio } from "expo-av";
import { Image } from "expo-image";
import { Text } from "@voir-ensemble/ui/Text";
import {
  useAccessibilityContext,
  type TextSize,
} from "@voir-ensemble/ui/AccessibilityProvider";
import { COLORS, TEXT_SIZES, SERVICE_CATEGORIES } from "@voir-ensemble/shared";
import type { ProfilesRow } from "@voir-ensemble/shared";
import { useAuth } from "../../_layout";

// ---------------------------------------------------------------------------
// Own profile + settings
// ---------------------------------------------------------------------------

export default function ProfileScreen() {
  const router = useRouter();
  const { supabase, user, signOut, profile: rawProfile } = useAuth();
  const {
    darkMode,
    audioAssistance,
    textSize,
    toggleDarkMode,
    toggleAudioAssistance,
    setTextSize,
  } = useAccessibilityContext();

  const profile = rawProfile as unknown as ProfilesRow | null;
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);

  const isBeneficiary = user?.role === "malvoyant";
  const isVolunteer = user?.role === "benevole";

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
      AccessibilityInfo.announceForAccessibility("Lecture de votre presentation audio.");

      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsPlayingAudio(false);
        }
      });
    } catch {
      Alert.alert("Erreur", "Impossible de lire l'enregistrement.");
    }
  }, [profile, isPlayingAudio, sound]);

  const handleLogout = useCallback(async () => {
    setShowLogoutModal(false);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    AccessibilityInfo.announceForAccessibility("Deconnexion en cours.");
    await signOut();
  }, [signOut]);

  const handleDeactivate = useCallback(async () => {
    if (!user) return;
    setShowDeactivateModal(false);

    try {
      await supabase
        .from("users")
        .update({ status: "suspended" })
        .eq("id", user.id);

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      AccessibilityInfo.announceForAccessibility("Compte desactive.");
      await signOut();
    } catch {
      Alert.alert("Erreur", "Impossible de desactiver le compte.");
    }
  }, [user, supabase, signOut]);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`} edges={["top"]}>
      <ScrollView contentContainerClassName="pb-12">
        {/* Header */}
        <View className="px-6 pt-6 pb-4 flex-row items-center justify-between">
          <Text variant="heading" accessibilityRole="header">
            Mon profil
          </Text>
          <Pressable
            className="min-w-touch min-h-touch items-center justify-center"
            onPress={() => router.push("/notifications")}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <Text variant="label">🔔</Text>
          </Pressable>
        </View>

        {/* Profile card */}
        <View className={`${cardBg} mx-6 rounded-card p-5 items-center mb-6 border ${borderColor}`}>
          {/* Photo */}
          {profile?.photo_url ? (
            <Image
              source={{ uri: profile.photo_url }}
              style={{ width: 96, height: 96, borderRadius: 48 }}
              contentFit="cover"
              accessibilityLabel="Votre photo de profil"
            />
          ) : (
            <View
              className={`w-24 h-24 rounded-full items-center justify-center ${
                isBeneficiary ? "bg-beneficiary-100" : "bg-volunteer-100"
              }`}
            >
              <Text
                variant="heading"
                className={isBeneficiary ? "text-beneficiary-600" : "text-volunteer-600"}
                style={{ fontSize: 32 }}
              >
                {profile?.display_name?.charAt(0)?.toUpperCase() ?? "?"}
              </Text>
            </View>
          )}

          {/* Role badge */}
          <View
            className={`px-3 py-1 rounded-pill mt-3 ${
              isBeneficiary ? "bg-beneficiary-500" : "bg-volunteer-500"
            }`}
          >
            <Text variant="caption" className="text-white font-bold">
              {isBeneficiary ? "Beneficiaire" : "Benevole"}
            </Text>
          </View>

          <Text variant="subheading" className="mt-3">
            {profile?.display_name ?? "Utilisateur"}
          </Text>

          {profile?.pronouns && (
            <Text variant="body-sm" className="text-neutral-500">
              {profile.pronouns}
            </Text>
          )}

          {/* Edit button */}
          <Pressable
            className={`min-h-touch px-6 rounded-button items-center justify-center mt-4 border ${borderColor}`}
            onPress={() => router.push("/(tabs)/profile/edit")}
            accessibilityRole="button"
            accessibilityLabel="Modifier le profil"
          >
            <Text
              variant="label"
              className={isBeneficiary ? "text-beneficiary-500" : "text-volunteer-500"}
            >
              Modifier
            </Text>
          </Pressable>
        </View>

        {/* Audio presentation */}
        {profile?.voice_recording_url && (
          <View className="px-6 mb-6">
            <Pressable
              className={`${cardBg} rounded-card p-4 flex-row items-center border ${borderColor}`}
              onPress={handlePlayAudio}
              accessibilityRole="button"
              accessibilityLabel={
                isPlayingAudio
                  ? "Arreter la presentation audio"
                  : "Ecouter votre presentation audio"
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
              <View>
                <Text variant="label">Ma presentation audio</Text>
                <Text variant="caption" className="text-neutral-500">
                  {isPlayingAudio ? "Lecture en cours..." : "Appuyez pour ecouter"}
                </Text>
              </View>
            </Pressable>
          </View>
        )}

        {/* Accessibility controls */}
        <View className="px-6 mb-6">
          <Text variant="label" className="mb-3">
            Accessibilite
          </Text>

          {/* Text size */}
          <View
            className={`${cardBg} rounded-card p-4 mb-3 border ${borderColor}`}
          >
            <Text variant="body-sm" className="mb-2">
              Taille du texte
            </Text>
            <View
              className="flex-row gap-2"
              accessibilityRole="radiogroup"
              accessibilityLabel="Taille du texte"
            >
              {TEXT_SIZES.map((size) => (
                <Pressable
                  key={size.value}
                  className={`flex-1 min-h-touch rounded-button items-center justify-center ${
                    textSize === size.value
                      ? "bg-beneficiary-500"
                      : darkMode
                        ? "bg-neutral-700"
                        : "bg-neutral-100"
                  }`}
                  onPress={() => {
                    setTextSize(size.value as TextSize);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: textSize === size.value }}
                  accessibilityLabel={size.label}
                >
                  <Text
                    variant="caption"
                    className={textSize === size.value ? "text-white font-bold" : "text-neutral-500"}
                  >
                    {size.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Audio toggle */}
          <View
            className={`${cardBg} rounded-card p-4 flex-row items-center justify-between mb-3 border ${borderColor}`}
            accessible
            accessibilityRole="switch"
            accessibilityState={{ checked: audioAssistance }}
            accessibilityLabel={`Assistance audio. ${audioAssistance ? "Activee" : "Desactivee"}`}
          >
            <Text variant="body-sm">Assistance audio</Text>
            <Switch
              value={audioAssistance}
              onValueChange={() => {
                toggleAudioAssistance();
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
              trackColor={{ false: COLORS.border, true: COLORS.beneficiary[400] }}
              thumbColor={audioAssistance ? COLORS.beneficiary[500] : COLORS.white}
              accessibilityElementsHidden
            />
          </View>

          {/* Dark mode toggle */}
          <View
            className={`${cardBg} rounded-card p-4 flex-row items-center justify-between border ${borderColor}`}
            accessible
            accessibilityRole="switch"
            accessibilityState={{ checked: darkMode }}
            accessibilityLabel={`Mode sombre. ${darkMode ? "Active" : "Desactive"}`}
          >
            <Text variant="body-sm">Mode sombre</Text>
            <Switch
              value={darkMode}
              onValueChange={() => {
                toggleDarkMode();
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
              trackColor={{ false: COLORS.border, true: COLORS.beneficiary[400] }}
              thumbColor={darkMode ? COLORS.beneficiary[500] : COLORS.white}
              accessibilityElementsHidden
            />
          </View>
        </View>

        {/* Settings */}
        <View className="px-6 mb-6">
          <Text variant="label" className="mb-3">
            Parametres
          </Text>

          <Pressable
            className={`${cardBg} rounded-card p-4 flex-row items-center justify-between mb-3 border ${borderColor}`}
            onPress={() => Linking.openURL("https://voirensemble.fr/rgaa")}
            accessibilityRole="link"
            accessibilityLabel="Accessibilite RGAA. Lien externe"
          >
            <Text variant="body-sm">Accessibilite (RGAA)</Text>
            <Text variant="caption" className="text-neutral-400">→</Text>
          </Pressable>

          <Pressable
            className={`${cardBg} rounded-card p-4 flex-row items-center justify-between mb-3 border ${borderColor}`}
            onPress={() => Linking.openURL("https://voirensemble.fr/privacy")}
            accessibilityRole="link"
            accessibilityLabel="Politique de confidentialite. Lien externe"
          >
            <Text variant="body-sm">Politique de confidentialite</Text>
            <Text variant="caption" className="text-neutral-400">→</Text>
          </Pressable>

          <Pressable
            className={`${cardBg} rounded-card p-4 flex-row items-center justify-between border ${borderColor}`}
            onPress={() => Linking.openURL("https://voirensemble.fr/terms")}
            accessibilityRole="link"
            accessibilityLabel="Conditions d'utilisation. Lien externe"
          >
            <Text variant="body-sm">Conditions d'utilisation</Text>
            <Text variant="caption" className="text-neutral-400">→</Text>
          </Pressable>
        </View>

        {/* Danger zone */}
        <View className="px-6 mb-6">
          <Text variant="label" className="mb-3 text-danger-500">
            Zone de danger
          </Text>

          <Pressable
            className={`${cardBg} rounded-card p-4 items-center mb-3 border border-danger-200`}
            onPress={() => setShowDeactivateModal(true)}
            accessibilityRole="button"
            accessibilityLabel="Desactiver mon compte"
            accessibilityHint="Desactive temporairement votre compte"
          >
            <Text variant="label" className="text-danger-500">
              Desactiver mon compte
            </Text>
          </Pressable>

          <Pressable
            className="min-h-touch items-center justify-center"
            onPress={() => setShowLogoutModal(true)}
            accessibilityRole="button"
            accessibilityLabel="Se deconnecter"
          >
            <Text variant="body" className="text-danger-500">
              Se deconnecter
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Logout confirmation modal */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        accessibilityViewIsModal
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className={`${cardBg} rounded-card p-6 w-full`}>
            <Text variant="subheading" className="text-center mb-3">
              Se deconnecter ?
            </Text>
            <Text variant="body" className="text-center text-neutral-500 mb-6">
              Vous devrez vous reconnecter pour acceder a l'application.
            </Text>
            <View className="gap-3">
              <Pressable
                className="min-h-touch-lg rounded-button items-center justify-center bg-danger-500"
                onPress={handleLogout}
                accessibilityRole="button"
                accessibilityLabel="Confirmer la deconnexion"
              >
                <Text variant="label" className="text-white">
                  Se deconnecter
                </Text>
              </Pressable>
              <Pressable
                className="min-h-touch items-center justify-center"
                onPress={() => setShowLogoutModal(false)}
                accessibilityRole="button"
                accessibilityLabel="Annuler"
              >
                <Text variant="body" className="text-neutral-500">
                  Annuler
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Deactivate confirmation modal */}
      <Modal
        visible={showDeactivateModal}
        transparent
        animationType="fade"
        accessibilityViewIsModal
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className={`${cardBg} rounded-card p-6 w-full`}>
            <Text variant="subheading" className="text-center mb-3">
              Desactiver votre compte ?
            </Text>
            <Text variant="body" className="text-center text-neutral-500 mb-6">
              Votre compte sera temporairement desactive. Vous pourrez le
              reactiver en contactant le support.
            </Text>
            <View className="gap-3">
              <Pressable
                className="min-h-touch-lg rounded-button items-center justify-center bg-danger-500"
                onPress={handleDeactivate}
                accessibilityRole="button"
                accessibilityLabel="Confirmer la desactivation"
              >
                <Text variant="label" className="text-white">
                  Desactiver
                </Text>
              </Pressable>
              <Pressable
                className="min-h-touch items-center justify-center"
                onPress={() => setShowDeactivateModal(false)}
                accessibilityRole="button"
                accessibilityLabel="Annuler"
              >
                <Text variant="body" className="text-neutral-500">
                  Annuler
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
