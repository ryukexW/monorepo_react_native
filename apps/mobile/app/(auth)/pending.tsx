import React, { useCallback, useEffect } from "react";
import { View, Pressable, AccessibilityInfo } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Pending account screen -- admin review in progress
// ---------------------------------------------------------------------------

export default function PendingScreen() {
  const { signOut, refreshUser } = useAuth();
  const { darkMode } = useAccessibilityContext();

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(
      "Votre compte est en cours de verification par notre equipe. Vous recevrez une notification quand votre compte sera valide.",
    );
  }, []);

  const handleRefresh = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    AccessibilityInfo.announceForAccessibility("Verification du statut...");
    await refreshUser();
  }, [refreshUser]);

  const handleLogout = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await signOut();
  }, [signOut]);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      <View className="flex-1 px-6 py-8 items-center justify-center">
        {/* Illustration placeholder */}
        <View className="w-24 h-24 rounded-full bg-warning-100 items-center justify-center mb-6">
          <Text variant="heading" className="text-warning-600">
            ⏳
          </Text>
        </View>

        <Text
          variant="heading"
          className="text-center mb-4"
          accessibilityRole="header"
        >
          Compte en cours de verification
        </Text>

        <Text
          variant="body"
          className="text-center text-neutral-500 mb-2 leading-6"
        >
          Votre compte est en cours de verification par notre equipe
          d'administration. Ce processus prend generalement entre 24 et 48
          heures.
        </Text>

        <Text
          variant="body"
          className="text-center text-neutral-500 mb-8 leading-6"
        >
          Vous recevrez une notification des que votre compte sera valide. En
          attendant, certaines fonctionnalites sont limitees.
        </Text>

        {/* What's being verified */}
        <View
          className={`${cardBg} rounded-card p-5 w-full mb-8`}
          accessible
          accessibilityLabel="Elements en cours de verification"
        >
          <Text variant="label" className="mb-3">
            En cours de verification :
          </Text>
          {[
            "Piece d'identite",
            "Selfie de verification",
            "Informations du profil",
          ].map((item, index) => (
            <View key={index} className="flex-row items-center mb-2">
              <View className="w-2 h-2 rounded-full bg-warning-500 mr-3" />
              <Text variant="body">{item}</Text>
            </View>
          ))}
        </View>

        {/* Actions */}
        <View className="w-full gap-3">
          <Pressable
            className="min-h-touch-lg rounded-button items-center justify-center bg-beneficiary-500"
            onPress={handleRefresh}
            accessibilityRole="button"
            accessibilityLabel="Verifier le statut de mon compte"
            accessibilityHint="Verifie si votre compte a ete approuve"
          >
            <Text variant="label" className="text-white">
              Verifier le statut
            </Text>
          </Pressable>

          <Pressable
            className="min-h-touch items-center justify-center"
            onPress={handleLogout}
            accessibilityRole="button"
            accessibilityLabel="Se deconnecter"
          >
            <Text variant="body" className="text-neutral-400">
              Se deconnecter
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
