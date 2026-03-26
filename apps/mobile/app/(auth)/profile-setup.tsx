import React, { useState, useRef, useCallback } from "react";
import {
  View,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  AccessibilityInfo,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Audio } from "expo-av";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Profile setup -- Text form OR voice recording (dual mode)
// ---------------------------------------------------------------------------

type InputMode = "text" | "record";

export default function ProfileSetupScreen() {
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [mode, setMode] = useState<InputMode>("text");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [address, setAddress] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Voice recording state
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const durationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const bioRef = useRef<TextInput>(null);
  const addressRef = useRef<TextInput>(null);

  // -- Recording handlers ---------------------------------------------------

  const startRecording = useCallback(async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission requise", "Autorisez le microphone pour enregistrer.");
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      setRecording(newRecording);
      setIsRecording(true);
      setRecordingDuration(0);
      setRecordingUri(null);

      durationIntervalRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);

      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      AccessibilityInfo.announceForAccessibility(
        "Enregistrement en cours. Presentez-vous.",
      );
    } catch {
      Alert.alert("Erreur", "Impossible de demarrer l'enregistrement.");
    }
  }, []);

  const stopRecording = useCallback(async () => {
    if (!recording) return;

    try {
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
        durationIntervalRef.current = null;
      }

      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);
      setIsRecording(false);
      if (uri) {
        setRecordingUri(uri);
        AccessibilityInfo.announceForAccessibility(
          `Enregistrement termine. Duree: ${recordingDuration} secondes.`,
        );
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Erreur", "Impossible d'arreter l'enregistrement.");
    }
  }, [recording, recordingDuration]);

  const handleDeleteRecording = useCallback(() => {
    setRecordingUri(null);
    setRecordingDuration(0);
    AccessibilityInfo.announceForAccessibility("Enregistrement supprime.");
  }, []);

  // -- Submit handler -------------------------------------------------------

  const handleSubmit = useCallback(async () => {
    if (!user) return;

    if (mode === "text" && !displayName.trim()) {
      AccessibilityInfo.announceForAccessibility("Le nom est requis.");
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setIsSubmitting(true);
    try {
      let voiceUrl: string | null = null;

      // Upload voice recording if present
      if (recordingUri) {
        const fileName = `${user.id}/voice_${Date.now()}.m4a`;
        const response = await fetch(recordingUri);
        const blob = await response.blob();
        const { error: uploadError } = await supabase.storage
          .from("profiles")
          .upload(fileName, blob, { contentType: "audio/m4a" });

        if (!uploadError) {
          const { data } = supabase.storage
            .from("profiles")
            .getPublicUrl(fileName);
          voiceUrl = data.publicUrl;
        }
      }

      const { error } = await supabase
        .from("profiles")
        .upsert({
          user_id: user.id,
          display_name: displayName.trim() || user.email.split("@")[0] || "Utilisateur",
          bio: bio.trim() || null,
          address: address.trim() || null,
          voice_recording_url: voiceUrl,
        });

      if (error) {
        Alert.alert("Erreur", "Impossible de sauvegarder le profil.");
        return;
      }

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      AccessibilityInfo.announceForAccessibility("Profil enregistre.");
      router.push("/(auth)/preferences");
    } catch {
      Alert.alert("Erreur", "Veuillez reessayer.");
    } finally {
      setIsSubmitting(false);
    }
  }, [mode, displayName, bio, address, recordingUri, user, supabase, router]);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const inputBg = darkMode ? "bg-neutral-800" : "bg-neutral-50";
  const inputText = darkMode ? "text-neutral-100" : "text-neutral-900";
  const inputBorder = darkMode ? "border-neutral-700" : "border-neutral-200";

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 py-8"
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View className="mb-6" accessible accessibilityRole="header">
            <Text variant="heading" className="mb-2">
              Configurez votre profil
            </Text>
            <Text variant="body" className="text-neutral-500">
              Presentez-vous aux autres membres de la communaute
            </Text>
          </View>

          {/* Mode toggle */}
          <View
            className={`flex-row rounded-button p-1 mb-6 ${darkMode ? "bg-neutral-800" : "bg-neutral-100"}`}
            accessibilityRole="tablist"
            accessibilityLabel="Choisir le mode de saisie"
          >
            <Pressable
              className={`flex-1 min-h-touch rounded-button items-center justify-center ${
                mode === "text" ? "bg-beneficiary-500" : ""
              }`}
              onPress={() => {
                setMode("text");
                AccessibilityInfo.announceForAccessibility("Mode texte selectionne.");
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === "text" }}
              accessibilityLabel="Entrer les informations en texte"
            >
              <Text
                variant="label"
                className={mode === "text" ? "text-white" : "text-neutral-500"}
              >
                Entrer
              </Text>
            </Pressable>
            <Pressable
              className={`flex-1 min-h-touch rounded-button items-center justify-center ${
                mode === "record" ? "bg-beneficiary-500" : ""
              }`}
              onPress={() => {
                setMode("record");
                AccessibilityInfo.announceForAccessibility("Mode enregistrement vocal selectionne.");
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === "record" }}
              accessibilityLabel="Enregistrer une presentation vocale"
            >
              <Text
                variant="label"
                className={mode === "record" ? "text-white" : "text-neutral-500"}
              >
                Enregistrement
              </Text>
            </Pressable>
          </View>

          {mode === "text" ? (
            // -- Text form mode -------------------------------------------------
            <View className="gap-4">
              <View>
                <Text variant="label" className="mb-2" nativeID="display-name-label">
                  Nom d'affichage
                </Text>
                <TextInput
                  className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="Comment souhaitez-vous etre appele(e) ?"
                  placeholderTextColor="#A3A3A3"
                  autoCapitalize="words"
                  returnKeyType="next"
                  onSubmitEditing={() => bioRef.current?.focus()}
                  accessibilityLabel="Nom d'affichage"
                  accessibilityLabelledBy="display-name-label"
                  editable={!isSubmitting}
                />
              </View>

              <View>
                <Text variant="label" className="mb-2" nativeID="bio-label">
                  Presentation (optionnel)
                </Text>
                <TextInput
                  ref={bioRef}
                  className={`min-h-[100px] px-4 py-3 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
                  value={bio}
                  onChangeText={setBio}
                  placeholder="Parlez de vous en quelques mots..."
                  placeholderTextColor="#A3A3A3"
                  multiline
                  textAlignVertical="top"
                  maxLength={500}
                  returnKeyType="next"
                  onSubmitEditing={() => addressRef.current?.focus()}
                  accessibilityLabel="Presentation"
                  accessibilityHint="Optionnel. Maximum 500 caracteres."
                  accessibilityLabelledBy="bio-label"
                  editable={!isSubmitting}
                />
                <Text variant="caption" className="text-neutral-400 mt-1 text-right">
                  {bio.length}/500
                </Text>
              </View>

              <View>
                <Text variant="label" className="mb-2" nativeID="address-label">
                  Adresse (optionnel)
                </Text>
                <TextInput
                  ref={addressRef}
                  className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Votre ville ou quartier"
                  placeholderTextColor="#A3A3A3"
                  autoCapitalize="words"
                  returnKeyType="done"
                  accessibilityLabel="Adresse"
                  accessibilityHint="Optionnel. Votre ville ou quartier."
                  accessibilityLabelledBy="address-label"
                  editable={!isSubmitting}
                />
              </View>
            </View>
          ) : (
            // -- Voice recording mode -------------------------------------------
            <View className={`${cardBg} rounded-card p-6 items-center`}>
              <Text variant="subheading" className="text-center mb-2">
                Presentation vocale
              </Text>
              <Text variant="body" className="text-center text-neutral-500 mb-6">
                Enregistrez un court message pour vous presenter aux autres
                membres.
              </Text>

              {/* Recording controls */}
              {!recordingUri ? (
                <View className="items-center">
                  <Pressable
                    className={`w-24 h-24 rounded-full items-center justify-center ${
                      isRecording ? "bg-danger-500" : "bg-beneficiary-500"
                    }`}
                    onPress={isRecording ? stopRecording : startRecording}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isRecording
                        ? `Arreter l'enregistrement. Duree: ${formatDuration(recordingDuration)}`
                        : "Demarrer l'enregistrement vocal"
                    }
                    accessibilityState={{ busy: isRecording }}
                  >
                    <Text variant="heading" className="text-white">
                      {isRecording ? "■" : "●"}
                    </Text>
                  </Pressable>
                  {isRecording && (
                    <Text
                      variant="subheading"
                      className="text-danger-500 mt-4"
                      accessibilityLiveRegion="polite"
                    >
                      {formatDuration(recordingDuration)}
                    </Text>
                  )}
                  <Text variant="caption" className="text-neutral-400 mt-2">
                    {isRecording
                      ? "Appuyez pour arreter"
                      : "Appuyez pour enregistrer"}
                  </Text>
                </View>
              ) : (
                <View className="items-center w-full">
                  <View className="bg-success-50 rounded-card p-4 w-full items-center mb-4">
                    <Text variant="label" className="text-success-600 mb-1">
                      Enregistrement sauvegarde
                    </Text>
                    <Text variant="body" className="text-neutral-500">
                      Duree : {formatDuration(recordingDuration)}
                    </Text>
                  </View>
                  <Pressable
                    className="min-h-touch items-center justify-center"
                    onPress={handleDeleteRecording}
                    accessibilityRole="button"
                    accessibilityLabel="Supprimer l'enregistrement et recommencer"
                  >
                    <Text variant="body" className="text-danger-500">
                      Supprimer et recommencer
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}

          {/* Name field is always needed */}
          {mode === "record" && (
            <View className="mt-6">
              <Text variant="label" className="mb-2" nativeID="display-name-record-label">
                Nom d'affichage
              </Text>
              <TextInput
                className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Comment souhaitez-vous etre appele(e) ?"
                placeholderTextColor="#A3A3A3"
                autoCapitalize="words"
                accessibilityLabel="Nom d'affichage"
                accessibilityLabelledBy="display-name-record-label"
                editable={!isSubmitting}
              />
            </View>
          )}

          {/* Submit */}
          <View className="mt-8">
            <Pressable
              className={`min-h-touch-lg rounded-button items-center justify-center ${
                isSubmitting ? "bg-beneficiary-300" : "bg-beneficiary-500"
              }`}
              onPress={handleSubmit}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel={isSubmitting ? "Enregistrement en cours" : "Sauvegarder et continuer"}
              accessibilityState={{ busy: isSubmitting }}
            >
              <Text variant="label" className="text-white">
                {isSubmitting ? "Sauvegarde..." : "Continuer"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
