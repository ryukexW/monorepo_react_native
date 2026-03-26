import React, { useState, useRef, useCallback } from "react";
import { View, Pressable, AccessibilityInfo, Alert } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { useAuth } from "../../_layout";

// ---------------------------------------------------------------------------
// Step 2/3 -- Document photo capture
// ---------------------------------------------------------------------------

export default function DocumentPhotoScreen() {
  const router = useRouter();
  const { documentType } = useLocalSearchParams<{ documentType: string }>();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [permission, requestPermission] = useCameraPermissions();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  const handleCapture = useCallback(async () => {
    if (!cameraRef.current) return;

    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
      });
      if (photo?.uri) {
        setPhotoUri(photo.uri);
        AccessibilityInfo.announceForAccessibility(
          "Photo capturee. Verifiez le resultat et continuez ou reprenez la photo.",
        );
      }
    } catch {
      Alert.alert("Erreur", "Impossible de prendre la photo. Veuillez reessayer.");
      AccessibilityInfo.announceForAccessibility("Erreur de capture.");
    }
  }, []);

  const handleRetake = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPhotoUri(null);
    AccessibilityInfo.announceForAccessibility("Reprendre la photo.");
  }, []);

  const handleContinue = useCallback(async () => {
    if (!photoUri || !user) return;

    setIsUploading(true);
    try {
      // Upload document photo to storage
      const fileName = `${user.id}/document_${Date.now()}.jpg`;
      const response = await fetch(photoUri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from("verifications")
        .upload(fileName, blob, { contentType: "image/jpeg" });

      if (uploadError) {
        Alert.alert("Erreur", "Impossible de telecharger la photo.");
        return;
      }

      const { data: urlData } = supabase.storage
        .from("verifications")
        .getPublicUrl(fileName);

      // Create verification record
      await supabase.from("verifications").insert({
        user_id: user.id,
        type: "id_document",
        document_url: urlData.publicUrl,
      });

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      AccessibilityInfo.announceForAccessibility("Document enregistre.");
      router.push("/(auth)/identity/selfie");
    } catch {
      Alert.alert("Erreur", "Impossible de sauvegarder. Veuillez reessayer.");
    } finally {
      setIsUploading(false);
    }
  }, [photoUri, user, supabase, router]);

  // Permission not granted yet
  if (!permission?.granted) {
    return (
      <View className="flex-1 px-6 items-center justify-center">
        <Text variant="subheading" className="text-center mb-4">
          Acces a la camera requis
        </Text>
        <Text variant="body" className="text-center text-neutral-500 mb-6">
          Nous avons besoin de votre camera pour photographier votre piece d'identite.
        </Text>
        <Pressable
          className="min-h-touch-lg px-8 rounded-button items-center justify-center bg-beneficiary-500"
          onPress={requestPermission}
          accessibilityRole="button"
          accessibilityLabel="Autoriser l'acces a la camera"
        >
          <Text variant="label" className="text-white">
            Autoriser la camera
          </Text>
        </Pressable>
      </View>
    );
  }

  const docLabel = documentType === "passport" ? "passeport" : "carte d'identite";

  return (
    <View className="flex-1">
      {!photoUri ? (
        // Camera view
        <View className="flex-1">
          {/* Tips overlay */}
          <View className="absolute top-0 left-0 right-0 z-10 bg-black/60 px-6 py-4">
            <Text
              variant="body"
              className="text-white text-center"
              accessibilityRole="text"
            >
              Placez votre {docLabel} dans le cadre. Assurez-vous que le document est bien eclaire et lisible.
            </Text>
          </View>

          <CameraView
            ref={cameraRef}
            style={{ flex: 1 }}
            facing="back"
            accessibilityLabel={`Camera pour photographier votre ${docLabel}`}
          >
            {/* Document frame overlay */}
            <View className="flex-1 items-center justify-center">
              <View className="w-[85%] aspect-[1.586] border-2 border-white/60 rounded-card" />
            </View>
          </CameraView>

          {/* Capture button */}
          <View className="absolute bottom-0 left-0 right-0 bg-black/60 py-6 items-center">
            <Pressable
              className="w-20 h-20 rounded-full border-4 border-white items-center justify-center bg-white/20"
              onPress={handleCapture}
              accessibilityRole="button"
              accessibilityLabel="Prendre la photo du document"
              accessibilityHint="Appuyez pour capturer la photo"
            >
              <View className="w-16 h-16 rounded-full bg-white" />
            </Pressable>
          </View>
        </View>
      ) : (
        // Preview
        <View className="flex-1">
          <Image
            source={{ uri: photoUri }}
            style={{ flex: 1 }}
            contentFit="contain"
            accessibilityLabel="Apercu de la photo du document"
          />

          <View className={`px-6 py-6 gap-3 ${darkMode ? "bg-surface-dark" : "bg-white"}`}>
            <Pressable
              className={`min-h-touch-lg rounded-button items-center justify-center ${
                isUploading ? "bg-beneficiary-300" : "bg-beneficiary-500"
              }`}
              onPress={handleContinue}
              disabled={isUploading}
              accessibilityRole="button"
              accessibilityLabel={isUploading ? "Envoi en cours" : "Valider et continuer"}
              accessibilityState={{ busy: isUploading }}
            >
              <Text variant="label" className="text-white">
                {isUploading ? "Envoi en cours..." : "Valider"}
              </Text>
            </Pressable>

            <Pressable
              className="min-h-touch items-center justify-center"
              onPress={handleRetake}
              disabled={isUploading}
              accessibilityRole="button"
              accessibilityLabel="Reprendre la photo"
            >
              <Text variant="body" className="text-beneficiary-500">
                Reprendre
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
