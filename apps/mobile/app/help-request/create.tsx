import React, { useState, useCallback, useRef } from "react";
import {
  View,
  Pressable,
  ScrollView,
  TextInput,
  Switch,
  KeyboardAvoidingView,
  Platform,
  AccessibilityInfo,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { Audio } from "expo-av";
import { Image } from "expo-image";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { SERVICE_CATEGORIES, COLORS } from "@voir-ensemble/shared";
import type { ServiceCategory } from "@voir-ensemble/shared";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Help request creation -- multi-step form
// ---------------------------------------------------------------------------

type Step = "category" | "input-method" | "form" | "summary";
type InputMethod = "text" | "voice";

interface FormData {
  serviceCategory: ServiceCategory | null;
  inputMethod: InputMethod;
  description: string;
  voiceUri: string | null;
  date: string;
  timeStart: string;
  timeEnd: string;
  location: { lat: number; lng: number } | null;
  locationLabel: string;
  photoUri: string | null;
  notes: string;
  isUrgent: boolean;
}

const INITIAL_FORM: FormData = {
  serviceCategory: null,
  inputMethod: "text",
  description: "",
  voiceUri: null,
  date: "",
  timeStart: "",
  timeEnd: "",
  location: null,
  locationLabel: "",
  photoUri: null,
  notes: "",
  isUrgent: false,
};

export default function CreateHelpRequestScreen() {
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [step, setStep] = useState<Step>("category");
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const durationRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const descriptionRef = useRef<TextInput>(null);
  const notesRef = useRef<TextInput>(null);

  const update = useCallback(
    (updates: Partial<FormData>) => {
      setForm((prev) => ({ ...prev, ...updates }));
    },
    [],
  );

  // Step navigation
  const goNext = useCallback(
    async (nextStep: Step) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setStep(nextStep);
      const labels: Record<Step, string> = {
        category: "Selection de la categorie",
        "input-method": "Choix du mode de saisie",
        form: "Formulaire de demande",
        summary: "Resume de la demande",
      };
      AccessibilityInfo.announceForAccessibility(labels[nextStep]);
    },
    [],
  );

  const goBack = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const stepOrder: Step[] = ["category", "input-method", "form", "summary"];
    const currentIndex = stepOrder.indexOf(step);
    if (currentIndex === 0) {
      router.back();
    } else {
      setStep(stepOrder[currentIndex - 1]!);
    }
  }, [step, router]);

  // Location fetch
  const handleGetLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission requise", "Autorisez la localisation.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      update({
        location: {
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
        },
        locationLabel: `${loc.coords.latitude.toFixed(4)}, ${loc.coords.longitude.toFixed(4)}`,
      });
      AccessibilityInfo.announceForAccessibility("Position detectee.");
    } catch {
      Alert.alert("Erreur", "Impossible de detecter la position.");
    }
  }, [update]);

  // Photo picker
  const handlePickPhoto = useCallback(async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) {
        update({ photoUri: result.assets[0].uri });
        AccessibilityInfo.announceForAccessibility("Photo ajoutee.");
      }
    } catch {
      Alert.alert("Erreur", "Impossible de selectionner une photo.");
    }
  }, [update]);

  // Voice recording
  const startRecording = useCallback(async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) return;

      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      setRecording(rec);
      setIsRecording(true);
      setRecordingDuration(0);
      durationRef.current = setInterval(() => setRecordingDuration((p) => p + 1), 1000);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      AccessibilityInfo.announceForAccessibility("Enregistrement en cours. Decrivez votre besoin.");
    } catch {
      Alert.alert("Erreur", "Impossible de demarrer l'enregistrement.");
    }
  }, []);

  const stopRecording = useCallback(async () => {
    if (!recording) return;
    if (durationRef.current) clearInterval(durationRef.current);
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    setRecording(null);
    setIsRecording(false);
    if (uri) {
      update({ voiceUri: uri });
      AccessibilityInfo.announceForAccessibility("Enregistrement sauvegarde.");
    }
  }, [recording, update]);

  // Submit
  const handleSubmit = useCallback(async () => {
    if (!user || !form.serviceCategory || !form.location) return;

    setIsSubmitting(true);
    try {
      let photoUrl: string | null = null;
      let voiceUrl: string | null = null;

      if (form.photoUri) {
        const fileName = `${user.id}/help_photo_${Date.now()}.jpg`;
        const response = await fetch(form.photoUri);
        const blob = await response.blob();
        await supabase.storage.from("missions").upload(fileName, blob, { contentType: "image/jpeg" });
        const { data } = supabase.storage.from("missions").getPublicUrl(fileName);
        photoUrl = data.publicUrl;
      }

      if (form.voiceUri) {
        const fileName = `${user.id}/help_voice_${Date.now()}.m4a`;
        const response = await fetch(form.voiceUri);
        const blob = await response.blob();
        await supabase.storage.from("missions").upload(fileName, blob, { contentType: "audio/m4a" });
        const { data } = supabase.storage.from("missions").getPublicUrl(fileName);
        voiceUrl = data.publicUrl;
      }

      const meetingPoint = JSON.stringify({
        type: "Point",
        coordinates: [form.location.lng, form.location.lat],
      });

      const { error } = await supabase.from("missions").insert({
        requester_id: user.id,
        description: form.description || "Demande d'aide vocale",
        meeting_point: meetingPoint,
        scheduled_at: form.date || null,
        scheduled_time_start: form.timeStart || null,
        scheduled_time_end: form.timeEnd || null,
        notes: form.notes || null,
        photo_url: photoUrl,
        voice_recording_url: voiceUrl,
        is_urgent: form.isUrgent,
        urgent_expires_at: form.isUrgent
          ? new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
          : null,
      });

      if (error) {
        Alert.alert("Erreur", "Impossible de creer la demande.");
        return;
      }

      // Link service category
      // (would need mission ID from insert, simplified here)

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      AccessibilityInfo.announceForAccessibility(
        "Demande d'aide creee avec succes. Les benevoles proches seront notifies.",
      );
      router.back();
    } catch {
      Alert.alert("Erreur", "Veuillez reessayer.");
    } finally {
      setIsSubmitting(false);
    }
  }, [form, user, supabase, router]);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const inputBg = darkMode ? "bg-neutral-800" : "bg-neutral-50";
  const inputTextColor = darkMode ? "text-neutral-100" : "text-neutral-900";
  const inputBorder = darkMode ? "border-neutral-700" : "border-neutral-200";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  const formatDuration = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;

  // Progress
  const steps: Step[] = ["category", "input-method", "form", "summary"];
  const stepIndex = steps.indexOf(step);

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      {/* Header */}
      <View className="px-4 py-3 flex-row items-center">
        <Pressable
          className="min-w-touch min-h-touch items-start justify-center"
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Text variant="label" className="text-beneficiary-500">
            ← Retour
          </Text>
        </Pressable>
        <View className="flex-1 items-center">
          <Text variant="subheading" accessibilityRole="header">
            Nouvelle demande
          </Text>
        </View>
        <View className="min-w-touch" />
      </View>

      {/* Progress */}
      <View
        className="px-6 mb-4"
        accessible
        accessibilityLabel={`Etape ${stepIndex + 1} sur ${steps.length}`}
      >
        <View className="flex-row gap-2">
          {steps.map((_, i) => (
            <View
              key={i}
              className={`flex-1 h-1.5 rounded-full ${
                i <= stepIndex ? "bg-beneficiary-500" : darkMode ? "bg-neutral-700" : "bg-neutral-200"
              }`}
            />
          ))}
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pb-8"
          keyboardShouldPersistTaps="handled"
        >
          {/* STEP: Category */}
          {step === "category" && (
            <View>
              <Text variant="heading" className="mb-2">
                Type de service
              </Text>
              <Text variant="body" className="text-neutral-500 mb-6">
                De quel type d'aide avez-vous besoin ?
              </Text>
              <View className="flex-row flex-wrap gap-3">
                {SERVICE_CATEGORIES.map((cat) => {
                  const isSelected = form.serviceCategory === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      className={`w-[48%] rounded-card border-2 p-4 items-center ${
                        isSelected
                          ? "bg-beneficiary-50 border-beneficiary-500"
                          : `${cardBg} ${borderColor}`
                      }`}
                      onPress={() => {
                        update({ serviceCategory: cat.id as ServiceCategory });
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSelected }}
                      accessibilityLabel={cat.label}
                    >
                      <View
                        className={`w-12 h-12 rounded-full items-center justify-center mb-2 ${
                          isSelected ? "bg-beneficiary-100" : darkMode ? "bg-neutral-700" : "bg-neutral-100"
                        }`}
                      >
                        <Text variant="subheading" className={isSelected ? "text-beneficiary-600" : "text-neutral-500"}>
                          {cat.icon === "car" ? "🚗" : cat.icon === "book-open" ? "📖" : cat.icon === "music" ? "🎵" : cat.icon === "heart" ? "💛" : cat.icon === "activity" ? "⚽" : "💻"}
                        </Text>
                      </View>
                      <Text variant="label" className={`text-center ${isSelected ? "text-beneficiary-600" : ""}`}>
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View className="mt-8">
                <Pressable
                  className={`min-h-touch-lg rounded-button items-center justify-center ${
                    form.serviceCategory ? "bg-beneficiary-500" : "bg-neutral-300"
                  }`}
                  onPress={() => goNext("input-method")}
                  disabled={!form.serviceCategory}
                  accessibilityRole="button"
                  accessibilityLabel="Continuer"
                  accessibilityState={{ disabled: !form.serviceCategory }}
                >
                  <Text variant="label" className="text-white">Continuer</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* STEP: Input method */}
          {step === "input-method" && (
            <View>
              <Text variant="heading" className="mb-2">
                Comment decrire votre besoin ?
              </Text>
              <Text variant="body" className="text-neutral-500 mb-6">
                Choisissez votre mode de saisie prefere
              </Text>
              <View className="gap-4">
                <Pressable
                  className={`${cardBg} rounded-card border-2 p-6 items-center ${
                    form.inputMethod === "voice" ? "border-beneficiary-500 bg-beneficiary-50" : borderColor
                  }`}
                  onPress={() => {
                    update({ inputMethod: "voice" });
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: form.inputMethod === "voice" }}
                  accessibilityLabel="Decrire par la voix"
                >
                  <Text variant="heading" className="mb-2">🎤</Text>
                  <Text variant="subheading">Enregistrement vocal</Text>
                  <Text variant="body-sm" className="text-neutral-500 text-center mt-1">
                    Decrivez votre besoin en parlant
                  </Text>
                </Pressable>
                <Pressable
                  className={`${cardBg} rounded-card border-2 p-6 items-center ${
                    form.inputMethod === "text" ? "border-beneficiary-500 bg-beneficiary-50" : borderColor
                  }`}
                  onPress={() => {
                    update({ inputMethod: "text" });
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: form.inputMethod === "text" }}
                  accessibilityLabel="Decrire par ecrit"
                >
                  <Text variant="heading" className="mb-2">✍️</Text>
                  <Text variant="subheading">Saisie texte</Text>
                  <Text variant="body-sm" className="text-neutral-500 text-center mt-1">
                    Ecrivez votre demande
                  </Text>
                </Pressable>
              </View>
              <View className="mt-8">
                <Pressable
                  className="min-h-touch-lg rounded-button items-center justify-center bg-beneficiary-500"
                  onPress={() => goNext("form")}
                  accessibilityRole="button"
                  accessibilityLabel="Continuer"
                >
                  <Text variant="label" className="text-white">Continuer</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* STEP: Form */}
          {step === "form" && (
            <View>
              <Text variant="heading" className="mb-6">
                Details de la demande
              </Text>

              {/* Voice or text description */}
              {form.inputMethod === "voice" ? (
                <View className={`${cardBg} rounded-card p-6 items-center mb-4 border ${borderColor}`}>
                  {!form.voiceUri ? (
                    <>
                      <Pressable
                        className={`w-20 h-20 rounded-full items-center justify-center ${isRecording ? "bg-danger-500" : "bg-beneficiary-500"}`}
                        onPress={isRecording ? stopRecording : startRecording}
                        accessibilityRole="button"
                        accessibilityLabel={isRecording ? "Arreter l'enregistrement" : "Commencer l'enregistrement"}
                      >
                        <Text variant="heading" className="text-white">{isRecording ? "■" : "●"}</Text>
                      </Pressable>
                      {isRecording && (
                        <Text variant="subheading" className="text-danger-500 mt-3">{formatDuration(recordingDuration)}</Text>
                      )}
                    </>
                  ) : (
                    <View className="items-center w-full">
                      <View className="bg-success-50 rounded-card p-3 w-full items-center mb-3">
                        <Text variant="label" className="text-success-600">Enregistrement pret</Text>
                      </View>
                      <Pressable
                        onPress={() => update({ voiceUri: null })}
                        accessibilityRole="button"
                        accessibilityLabel="Supprimer et recommencer"
                      >
                        <Text variant="body-sm" className="text-danger-500">Recommencer</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ) : (
                <View className="mb-4">
                  <Text variant="label" className="mb-2">Description</Text>
                  <TextInput
                    ref={descriptionRef}
                    className={`min-h-[120px] px-4 py-3 rounded-input border ${inputBorder} ${inputBg} ${inputTextColor} text-body`}
                    value={form.description}
                    onChangeText={(v) => update({ description: v })}
                    placeholder="Decrivez votre besoin en detail..."
                    placeholderTextColor="#A3A3A3"
                    multiline
                    textAlignVertical="top"
                    maxLength={2000}
                    accessibilityLabel="Description de la demande"
                  />
                  <Text variant="caption" className="text-neutral-400 mt-1 text-right">{form.description.length}/2000</Text>
                </View>
              )}

              {/* Date */}
              <View className="mb-4">
                <Text variant="label" className="mb-2">Date</Text>
                <TextInput
                  className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputTextColor} text-body`}
                  value={form.date}
                  onChangeText={(v) => update({ date: v })}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#A3A3A3"
                  keyboardType="numbers-and-punctuation"
                  accessibilityLabel="Date de la mission"
                  accessibilityHint="Format annee-mois-jour"
                />
              </View>

              {/* Time */}
              <View className="flex-row gap-3 mb-4">
                <View className="flex-1">
                  <Text variant="label" className="mb-2">Heure debut</Text>
                  <TextInput
                    className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputTextColor} text-body`}
                    value={form.timeStart}
                    onChangeText={(v) => update({ timeStart: v })}
                    placeholder="HH:MM"
                    placeholderTextColor="#A3A3A3"
                    keyboardType="numbers-and-punctuation"
                    accessibilityLabel="Heure de debut"
                  />
                </View>
                <View className="flex-1">
                  <Text variant="label" className="mb-2">Heure fin</Text>
                  <TextInput
                    className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputTextColor} text-body`}
                    value={form.timeEnd}
                    onChangeText={(v) => update({ timeEnd: v })}
                    placeholder="HH:MM"
                    placeholderTextColor="#A3A3A3"
                    keyboardType="numbers-and-punctuation"
                    accessibilityLabel="Heure de fin"
                  />
                </View>
              </View>

              {/* Location */}
              <View className="mb-4">
                <Text variant="label" className="mb-2">Lieu</Text>
                <Pressable
                  className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} flex-row items-center justify-between`}
                  onPress={handleGetLocation}
                  accessibilityRole="button"
                  accessibilityLabel={form.locationLabel ? `Position: ${form.locationLabel}` : "Detecter ma position"}
                >
                  <Text variant="body" className={form.locationLabel ? inputTextColor : "text-neutral-400"}>
                    {form.locationLabel || "Detecter ma position"}
                  </Text>
                  <Text variant="caption" className="text-beneficiary-500">📍</Text>
                </Pressable>
              </View>

              {/* Photo */}
              <View className="mb-4">
                <Text variant="label" className="mb-2">Photo (optionnel)</Text>
                <Pressable
                  className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} flex-row items-center justify-center`}
                  onPress={handlePickPhoto}
                  accessibilityRole="button"
                  accessibilityLabel={form.photoUri ? "Changer la photo" : "Ajouter une photo"}
                >
                  <Text variant="body" className="text-beneficiary-500">
                    {form.photoUri ? "Photo ajoutee - Changer" : "+ Ajouter une photo"}
                  </Text>
                </Pressable>
              </View>

              {/* Urgency toggle */}
              <View
                className={`${cardBg} rounded-card p-4 flex-row items-center justify-between mb-4 border ${borderColor}`}
                accessible
                accessibilityRole="switch"
                accessibilityState={{ checked: form.isUrgent }}
                accessibilityLabel={`Demande urgente. ${form.isUrgent ? "Activee" : "Desactivee"}`}
              >
                <View className="flex-1 mr-4">
                  <Text variant="label" className="text-danger-600">Demande urgente</Text>
                  <Text variant="caption" className="text-neutral-500 mt-1">
                    Les benevoles proches seront notifies immediatement
                  </Text>
                </View>
                <Switch
                  value={form.isUrgent}
                  onValueChange={(v) => update({ isUrgent: v })}
                  trackColor={{ false: COLORS.border, true: "#FCA5A5" }}
                  thumbColor={form.isUrgent ? COLORS.destructive : COLORS.white}
                  accessibilityElementsHidden
                />
              </View>

              {/* Notes */}
              <View className="mb-6">
                <Text variant="label" className="mb-2">Notes (optionnel)</Text>
                <TextInput
                  ref={notesRef}
                  className={`min-h-[80px] px-4 py-3 rounded-input border ${inputBorder} ${inputBg} ${inputTextColor} text-body`}
                  value={form.notes}
                  onChangeText={(v) => update({ notes: v })}
                  placeholder="Informations supplementaires..."
                  placeholderTextColor="#A3A3A3"
                  multiline
                  textAlignVertical="top"
                  maxLength={1000}
                  accessibilityLabel="Notes supplementaires"
                />
              </View>

              <Pressable
                className="min-h-touch-lg rounded-button items-center justify-center bg-beneficiary-500"
                onPress={() => goNext("summary")}
                accessibilityRole="button"
                accessibilityLabel="Voir le resume"
              >
                <Text variant="label" className="text-white">Voir le resume</Text>
              </Pressable>
            </View>
          )}

          {/* STEP: Summary */}
          {step === "summary" && (
            <View>
              <Text variant="heading" className="mb-6">
                Resume de la demande
              </Text>

              <View className={`${cardBg} rounded-card p-5 mb-6 border ${borderColor}`}>
                <View className="mb-4">
                  <Text variant="caption" className="text-neutral-400 mb-1">Categorie</Text>
                  <Text variant="body">
                    {SERVICE_CATEGORIES.find((c) => c.id === form.serviceCategory)?.label ?? "-"}
                  </Text>
                </View>

                <View className="mb-4">
                  <Text variant="caption" className="text-neutral-400 mb-1">Description</Text>
                  <Text variant="body" className="text-neutral-500">
                    {form.description || (form.voiceUri ? "Description vocale enregistree" : "-")}
                  </Text>
                </View>

                {form.date && (
                  <View className="mb-4">
                    <Text variant="caption" className="text-neutral-400 mb-1">Date et heure</Text>
                    <Text variant="body">{form.date} {form.timeStart} - {form.timeEnd}</Text>
                  </View>
                )}

                {form.locationLabel && (
                  <View className="mb-4">
                    <Text variant="caption" className="text-neutral-400 mb-1">Lieu</Text>
                    <Text variant="body">{form.locationLabel}</Text>
                  </View>
                )}

                {form.isUrgent && (
                  <View className="bg-danger-50 rounded-button p-3 mt-2">
                    <Text variant="label" className="text-danger-600 text-center">
                      Demande urgente
                    </Text>
                  </View>
                )}
              </View>

              <View className="gap-3">
                <Pressable
                  className={`min-h-touch-lg rounded-button items-center justify-center ${
                    isSubmitting ? "bg-beneficiary-300" : "bg-beneficiary-500"
                  }`}
                  onPress={handleSubmit}
                  disabled={isSubmitting}
                  accessibilityRole="button"
                  accessibilityLabel={isSubmitting ? "Envoi en cours" : "Envoyer la demande d'aide"}
                  accessibilityState={{ busy: isSubmitting }}
                >
                  <Text variant="label" className="text-white">
                    {isSubmitting ? "Envoi en cours..." : "Envoyer la demande"}
                  </Text>
                </Pressable>

                <Pressable
                  className="min-h-touch items-center justify-center"
                  onPress={() => setStep("form")}
                  disabled={isSubmitting}
                  accessibilityRole="button"
                  accessibilityLabel="Modifier la demande"
                >
                  <Text variant="body" className="text-neutral-500">
                    Modifier
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
