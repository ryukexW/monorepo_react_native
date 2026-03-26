import React, { useCallback } from "react";
import { AccessibilityInfo } from "react-native";
import { Stack, type StackNavigationEventMap } from "expo-router";

// ---------------------------------------------------------------------------
// Auth layout -- Stack navigator, no header, screen reader announcements
// ---------------------------------------------------------------------------

export default function AuthLayout() {
  const handleTransitionEnd = useCallback(
    (e: StackNavigationEventMap["transitionEnd"]) => {
      // Announce the new screen to screen readers after navigation
      const routeName = e?.target?.split("-")?.[0] ?? "";
      const screenLabels: Record<string, string> = {
        login: "Ecran de connexion",
        register: "Ecran d'inscription",
        "verify-email": "Verification de l'email",
        "audio-guide": "Guide audio des gestes",
        "role-select": "Selection de votre role",
        "document-type": "Choix du type de document, etape 1 sur 3",
        "document-photo": "Photo du document, etape 2 sur 3",
        selfie: "Selfie de verification, etape 3 sur 3",
        charter: "Charte de la communaute",
        "profile-setup": "Configuration du profil",
        preferences: "Preferences d'accessibilite",
        services: "Selection des services",
        pending: "Compte en attente de validation",
      };
      const label = screenLabels[routeName];
      if (label) {
        AccessibilityInfo.announceForAccessibility(label);
      }
    },
    [],
  );

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        gestureEnabled: true,
        contentStyle: { backgroundColor: "#F9FAFB" },
      }}
      screenListeners={{
        transitionEnd: handleTransitionEnd,
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="verify-email" />
      <Stack.Screen name="audio-guide" />
      <Stack.Screen name="role-select" />
      <Stack.Screen name="identity" />
      <Stack.Screen name="charter" />
      <Stack.Screen name="profile-setup" />
      <Stack.Screen name="preferences" />
      <Stack.Screen name="services" />
      <Stack.Screen name="pending" />
    </Stack>
  );
}
