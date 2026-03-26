import React, { useCallback, useState } from "react";
import { Image, Pressable, View, AccessibilityInfo } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UploadZoneProps {
  /** Called with the selected image URI. */
  onImageSelected: (uri: string) => void;
  /** Current image URI (for preview). */
  imageUri?: string | null;
  /** Placeholder label. */
  placeholder?: string;
  /** Allow camera capture. Defaults to true. */
  allowCamera?: boolean;
  /** Allow gallery selection. Defaults to true. */
  allowGallery?: boolean;
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function UploadZone({
  onImageSelected,
  imageUri,
  placeholder = "Ajouter une photo",
  allowCamera = true,
  allowGallery = true,
  className = "",
}: UploadZoneProps) {
  const { darkMode } = useAccessibilityContext();
  const [showOptions, setShowOptions] = useState(false);

  const requestCameraPermission = useCallback(async (): Promise<boolean> => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      AccessibilityInfo.announceForAccessibility(
        "Permission camera requise pour prendre une photo",
      );
      return false;
    }
    return true;
  }, []);

  const requestGalleryPermission = useCallback(async (): Promise<boolean> => {
    const { status } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      AccessibilityInfo.announceForAccessibility(
        "Permission galerie requise pour selectionner une photo",
      );
      return false;
    }
    return true;
  }, []);

  const pickFromCamera = useCallback(async () => {
    setShowOptions(false);
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      onImageSelected(result.assets[0].uri);
    }
  }, [requestCameraPermission, onImageSelected]);

  const pickFromGallery = useCallback(async () => {
    setShowOptions(false);
    const hasPermission = await requestGalleryPermission();
    if (!hasPermission) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      onImageSelected(result.assets[0].uri);
    }
  }, [requestGalleryPermission, onImageSelected]);

  const handlePress = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    if (allowCamera && allowGallery) {
      setShowOptions(true);
    } else if (allowCamera) {
      pickFromCamera();
    } else if (allowGallery) {
      pickFromGallery();
    }
  }, [allowCamera, allowGallery, pickFromCamera, pickFromGallery]);

  const borderColor = darkMode ? "border-neutral-600" : "border-neutral-300";
  const bgColor = darkMode ? "bg-surface-dark-card" : "bg-neutral-50";

  return (
    <View className={className}>
      {/* Main upload zone */}
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={imageUri ? "Changer la photo" : placeholder}
        accessibilityHint="Appuyez pour selectionner ou prendre une photo"
        className={`rounded-card border-2 border-dashed ${borderColor} ${bgColor} min-h-[140px] items-center justify-center overflow-hidden`}
      >
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            className="w-full h-[200px]"
            resizeMode="cover"
            accessibilityLabel="Photo selectionnee"
          />
        ) : (
          <View className="items-center py-6">
            <Text
              variant="heading"
              className={darkMode ? "text-neutral-500" : "text-neutral-400"}
              accessibilityElementsHidden
            >
              {"\u{1F4F7}"}
            </Text>
            <Text
              variant="body-sm"
              className={`mt-2 ${darkMode ? "text-neutral-400" : "text-neutral-500"}`}
            >
              {placeholder}
            </Text>
          </View>
        )}
      </Pressable>

      {/* Source picker options */}
      {showOptions && (
        <View
          className="flex-row gap-3 mt-3"
          accessibilityRole="menu"
          accessibilityLabel="Choisir une source"
        >
          {allowCamera && (
            <Pressable
              onPress={pickFromCamera}
              accessibilityRole="menuitem"
              accessibilityLabel="Prendre une photo avec la camera"
              className={`flex-1 min-h-touch items-center justify-center rounded-button py-3 ${
                darkMode ? "bg-neutral-700" : "bg-neutral-100"
              }`}
            >
              <Text variant="body-sm" className="font-medium">
                {"\u{1F4F8}"} Camera
              </Text>
            </Pressable>
          )}
          {allowGallery && (
            <Pressable
              onPress={pickFromGallery}
              accessibilityRole="menuitem"
              accessibilityLabel="Choisir depuis la galerie"
              className={`flex-1 min-h-touch items-center justify-center rounded-button py-3 ${
                darkMode ? "bg-neutral-700" : "bg-neutral-100"
              }`}
            >
              <Text variant="body-sm" className="font-medium">
                {"\u{1F5BC}"} Galerie
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}
