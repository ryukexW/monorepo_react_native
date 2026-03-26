import React, { useState, useRef, useCallback } from "react";
import { View, Pressable, AccessibilityInfo, Alert, Modal } from "react-native";
import { useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { useAuth } from "../../_layout";

// ---------------------------------------------------------------------------
// Step 3/3 -- Selfie capture in circular frame
// ---------------------------------------------------------------------------

export default function SelfieScreen() {
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [permission, requestPermission] = useCameraPermissions();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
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
          "Selfie capture. Verifiez et validez.",
        );
      }
    } catch {
      Alert.alert("Erreur", "Impossible de prendre le selfie.");
    }
  }, []);

  const handleRetake = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPhotoUri(null);
    AccessibilityInfo.announceForAccessibility("Reprendre le selfie.");
  }, []);

  const handleContinue = useCallback(async () => {
    if (!photoUri || !user) return;

    setIsUploading(true);
    try {
      const fileName = `${user.id}/selfie_${Date.now()}.jpg`;
      const response = await fetch(photoUri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from("verifications")
        .upload(fileName, blob, { contentType: "image/jpeg" });

      if (uploadError) {
        Alert.alert("Erreur", "Impossible de telecharger le selfie.");
        return;
      }

      const { data: urlData } = supabase.storage
        .from("verifications")
        .getPublicUrl(fileName);

      // Create liveness verification record
      await supabase.from("verifications").insert({
        user_id: user.id,
        type: "liveness",
        selfie_url: urlData.publicUrl,
      });

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      AccessibilityInfo.announceForAccessibility(
        "Verification d'identite terminee avec succes.",
      );
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        router.push("/(auth)/charter");
      }, 2000);
    } catch {
      Alert.alert("Erreur", "Impossible de sauvegarder. Veuillez reessayer.");
    } finally {
      setIsUploading(false);
    }
  }, [photoUri, user, supabase, router]);

  if (!permission?.granted) {
    return (
      <View className="flex-1 px-6 items-center justify-center">
        <Text variant="subheading" className="text-center mb-4">
          Acces a la camera requis
        </Text>
        <Text variant="body" className="text-center text-neutral-500 mb-6">
          Nous avons besoin de votre camera frontale pour prendre un selfie de verification.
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

  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";

  return (
    <View className="flex-1">
      {!photoUri ? (
        <View className="flex-1">
          {/* Instructions */}
          <View className="absolute top-0 left-0 right-0 z-10 bg-black/60 px-6 py-4">
            <Text variant="body" className="text-white text-center">
              Placez votre visage dans le cercle. Regardez droit vers la camera.
            </Text>
          </View>

          <CameraView
            ref={cameraRef}
            style={{ flex: 1 }}
            facing="front"
            mirror
            accessibilityLabel="Camera frontale pour selfie de verification"
          >
            {/* Circular frame overlay */}
            <View className="flex-1 items-center justify-center">
              <View className="w-64 h-64 rounded-full border-4 border-white/70" />
            </View>
          </CameraView>

          {/* Capture button */}
          <View className="absolute bottom-0 left-0 right-0 bg-black/60 py-6 items-center">
            <Pressable
              className="w-20 h-20 rounded-full border-4 border-white items-center justify-center bg-white/20"
              onPress={handleCapture}
              accessibilityRole="button"
              accessibilityLabel="Prendre le selfie"
              accessibilityHint="Appuyez pour capturer votre selfie"
            >
              <View className="w-16 h-16 rounded-full bg-white" />
            </Pressable>
          </View>
        </View>
      ) : (
        <View className="flex-1">
          {/* Preview in circular frame */}
          <View className="flex-1 items-center justify-center bg-neutral-900">
            <View className="w-64 h-64 rounded-full overflow-hidden border-4 border-white">
              <Image
                source={{ uri: photoUri }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
                accessibilityLabel="Apercu du selfie"
              />
            </View>
          </View>

          <View className={`px-6 py-6 gap-3 ${darkMode ? "bg-surface-dark" : "bg-white"}`}>
            <Pressable
              className={`min-h-touch-lg rounded-button items-center justify-center ${
                isUploading ? "bg-beneficiary-300" : "bg-beneficiary-500"
              }`}
              onPress={handleContinue}
              disabled={isUploading}
              accessibilityRole="button"
              accessibilityLabel={isUploading ? "Envoi en cours" : "Valider le selfie"}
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
              accessibilityLabel="Reprendre le selfie"
            >
              <Text variant="body" className="text-beneficiary-500">
                Reprendre
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Success modal */}
      <Modal
        visible={showSuccess}
        transparent
        animationType="fade"
        accessibilityViewIsModal
      >
        <View className="flex-1 items-center justify-center bg-black/50">
          <View className={`${cardBg} rounded-card p-8 mx-8 items-center`}>
            <View className="w-20 h-20 rounded-full bg-success-100 items-center justify-center mb-4">
              <Text variant="heading" className="text-success-600">
                OK
              </Text>
            </View>
            <Text
              variant="subheading"
              className="text-center mb-2"
              accessibilityRole="alert"
            >
              Verification terminee !
            </Text>
            <Text variant="body" className="text-center text-neutral-500">
              Vos documents ont ete soumis pour verification.
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}
