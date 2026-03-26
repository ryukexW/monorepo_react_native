import React, { useState, useRef, useCallback, useEffect } from "react";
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
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@voir-ensemble/shared";
import type { ProfilesRow } from "@voir-ensemble/shared";
import { useAuth } from "../../_layout";

// ---------------------------------------------------------------------------
// Edit profile form
// ---------------------------------------------------------------------------

export default function EditProfileScreen() {
  const router = useRouter();
  const { supabase, user, profile: rawProfile, refreshUser } = useAuth();
  const { darkMode } = useAccessibilityContext();
  const profile = rawProfile as unknown as ProfilesRow | null;

  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(profile?.date_of_birth ?? "");
  const [address, setAddress] = useState(profile?.address ?? "");
  const [photoUri, setPhotoUri] = useState<string | null>(profile?.photo_url ?? null);
  const [selectedServices, setSelectedServices] = useState<Set<string>>(
    new Set(profile?.selected_services ?? []),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const bioRef = useRef<TextInput>(null);
  const dobRef = useRef<TextInput>(null);
  const addressRef = useRef<TextInput>(null);

  const handlePickPhoto = useCallback(async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setPhotoUri(result.assets[0].uri);
        AccessibilityInfo.announceForAccessibility("Photo selectionnee.");
      }
    } catch {
      Alert.alert("Erreur", "Impossible de selectionner une photo.");
    }
  }, []);

  const toggleService = useCallback((id: string) => {
    setSelectedServices((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 6) {
        next.add(id);
      } else {
        AccessibilityInfo.announceForAccessibility(
          "Maximum 6 services selectionnes.",
        );
      }
      return next;
    });
  }, []);

  const handleSave = useCallback(async () => {
    if (!user || !displayName.trim()) {
      AccessibilityInfo.announceForAccessibility("Le nom est requis.");
      return;
    }

    setIsSubmitting(true);
    try {
      let uploadedPhotoUrl = profile?.photo_url ?? null;

      // Upload new photo if changed
      if (photoUri && photoUri !== profile?.photo_url) {
        const fileName = `${user.id}/photo_${Date.now()}.jpg`;
        const response = await fetch(photoUri);
        const blob = await response.blob();
        const { error: uploadError } = await supabase.storage
          .from("profiles")
          .upload(fileName, blob, { contentType: "image/jpeg" });

        if (!uploadError) {
          const { data } = supabase.storage
            .from("profiles")
            .getPublicUrl(fileName);
          uploadedPhotoUrl = data.publicUrl;
        }
      }

      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: displayName.trim(),
          bio: bio.trim() || null,
          date_of_birth: dateOfBirth || null,
          address: address.trim() || null,
          photo_url: uploadedPhotoUrl,
          selected_services: Array.from(selectedServices) as ServiceCategory[],
        })
        .eq("user_id", user.id);

      if (error) {
        Alert.alert("Erreur", "Impossible de sauvegarder les modifications.");
        return;
      }

      await refreshUser();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      AccessibilityInfo.announceForAccessibility("Profil mis a jour.");
      router.back();
    } catch {
      Alert.alert("Erreur", "Veuillez reessayer.");
    } finally {
      setIsSubmitting(false);
    }
  }, [
    user,
    displayName,
    bio,
    dateOfBirth,
    address,
    photoUri,
    selectedServices,
    profile,
    supabase,
    refreshUser,
    router,
  ]);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const inputBg = darkMode ? "bg-neutral-800" : "bg-neutral-50";
  const inputText = darkMode ? "text-neutral-100" : "text-neutral-900";
  const inputBorder = darkMode ? "border-neutral-700" : "border-neutral-200";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="px-6 py-6 pb-12"
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View className="flex-row items-center justify-between mb-6">
            <Pressable
              className="min-w-touch min-h-touch items-start justify-center"
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Annuler et retour"
            >
              <Text variant="label" className="text-neutral-500">
                Annuler
              </Text>
            </Pressable>
            <Text variant="subheading" accessibilityRole="header">
              Modifier le profil
            </Text>
            <Pressable
              className="min-w-touch min-h-touch items-end justify-center"
              onPress={handleSave}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Sauvegarder les modifications"
              accessibilityState={{ busy: isSubmitting }}
            >
              <Text
                variant="label"
                className={isSubmitting ? "text-neutral-400" : "text-beneficiary-500"}
              >
                {isSubmitting ? "..." : "Enregistrer"}
              </Text>
            </Pressable>
          </View>

          {/* Photo */}
          <Pressable
            className="items-center mb-6"
            onPress={handlePickPhoto}
            accessibilityRole="button"
            accessibilityLabel="Changer la photo de profil"
          >
            {photoUri ? (
              <Image
                source={{ uri: photoUri }}
                style={{ width: 96, height: 96, borderRadius: 48 }}
                contentFit="cover"
              />
            ) : (
              <View
                className={`w-24 h-24 rounded-full items-center justify-center ${
                  darkMode ? "bg-neutral-700" : "bg-neutral-200"
                }`}
              >
                <Text variant="heading" className="text-neutral-400">
                  +
                </Text>
              </View>
            )}
            <Text variant="body-sm" className="text-beneficiary-500 mt-2">
              Changer la photo
            </Text>
          </Pressable>

          {/* Name */}
          <View className="mb-4">
            <Text variant="label" className="mb-2" nativeID="edit-name-label">
              Nom d'affichage
            </Text>
            <TextInput
              className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Votre nom"
              placeholderTextColor="#A3A3A3"
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => bioRef.current?.focus()}
              accessibilityLabel="Nom d'affichage"
              accessibilityLabelledBy="edit-name-label"
            />
          </View>

          {/* Bio */}
          <View className="mb-4">
            <Text variant="label" className="mb-2" nativeID="edit-bio-label">
              Presentation
            </Text>
            <TextInput
              ref={bioRef}
              className={`min-h-[100px] px-4 py-3 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
              value={bio}
              onChangeText={setBio}
              placeholder="Quelques mots sur vous..."
              placeholderTextColor="#A3A3A3"
              multiline
              textAlignVertical="top"
              maxLength={500}
              returnKeyType="next"
              onSubmitEditing={() => dobRef.current?.focus()}
              accessibilityLabel="Presentation"
              accessibilityLabelledBy="edit-bio-label"
            />
            <Text variant="caption" className="text-neutral-400 mt-1 text-right">
              {bio.length}/500
            </Text>
          </View>

          {/* Date of birth */}
          <View className="mb-4">
            <Text variant="label" className="mb-2" nativeID="edit-dob-label">
              Date de naissance
            </Text>
            <TextInput
              ref={dobRef}
              className={`min-h-touch px-4 rounded-input border ${inputBorder} ${inputBg} ${inputText} text-body`}
              value={dateOfBirth}
              onChangeText={setDateOfBirth}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#A3A3A3"
              keyboardType="numbers-and-punctuation"
              returnKeyType="next"
              onSubmitEditing={() => addressRef.current?.focus()}
              accessibilityLabel="Date de naissance"
              accessibilityHint="Format annee-mois-jour"
              accessibilityLabelledBy="edit-dob-label"
            />
          </View>

          {/* Address */}
          <View className="mb-6">
            <Text variant="label" className="mb-2" nativeID="edit-address-label">
              Adresse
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
              accessibilityLabelledBy="edit-address-label"
            />
          </View>

          {/* Services */}
          <View className="mb-6">
            <Text variant="label" className="mb-3">
              Services ({selectedServices.size}/6)
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {SERVICE_CATEGORIES.map((cat) => {
                const isSelected = selectedServices.has(cat.id);
                return (
                  <Pressable
                    key={cat.id}
                    className={`px-4 py-2 rounded-pill border ${
                      isSelected
                        ? "bg-beneficiary-500 border-beneficiary-500"
                        : `${cardBg} ${borderColor}`
                    }`}
                    onPress={() => toggleService(cat.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected }}
                    accessibilityLabel={cat.label}
                  >
                    <Text
                      variant="body-sm"
                      className={isSelected ? "text-white" : ""}
                    >
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Save button */}
          <Pressable
            className={`min-h-touch-lg rounded-button items-center justify-center ${
              isSubmitting ? "bg-beneficiary-300" : "bg-beneficiary-500"
            }`}
            onPress={handleSave}
            disabled={isSubmitting}
            accessibilityRole="button"
            accessibilityLabel={isSubmitting ? "Sauvegarde en cours" : "Enregistrer les modifications"}
            accessibilityState={{ busy: isSubmitting }}
          >
            <Text variant="label" className="text-white">
              {isSubmitting ? "Sauvegarde..." : "Enregistrer"}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
