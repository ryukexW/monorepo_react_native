import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Pressable,
  FlatList,
  AccessibilityInfo,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { COLORS } from "@voir-ensemble/shared";
import type { NotificationsRow } from "@voir-ensemble/shared";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Notification center
// ---------------------------------------------------------------------------

const NOTIFICATION_ICONS: Record<string, string> = {
  mission_request: "📩",
  mission_accepted: "✅",
  mission_started: "🚀",
  mission_completed: "🎉",
  mission_cancelled: "❌",
  mission_reminder: "⏰",
  new_message: "💬",
  verification_approved: "✅",
  verification_rejected: "❌",
  report_update: "📋",
  system: "ℹ️",
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [notifications, setNotifications] = useState<NotificationsRow[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      setNotifications(data ?? []);
    } catch {
      // Silently fail
    } finally {
      setIsLoading(false);
    }
  }, [user, supabase]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchNotifications();
    setIsRefreshing(false);
    AccessibilityInfo.announceForAccessibility("Notifications mises a jour.");
  }, [fetchNotifications]);

  const handleMarkRead = useCallback(
    async (notificationId: string) => {
      await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", notificationId);

      setNotifications((prev) =>
        prev.map((n) =>
          n.id === notificationId
            ? { ...n, read_at: new Date().toISOString() }
            : n,
        ),
      );
    },
    [supabase],
  );

  const handleMarkAllRead = useCallback(async () => {
    if (!user) return;

    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .is("read_at", null);

    setNotifications((prev) =>
      prev.map((n) => ({
        ...n,
        read_at: n.read_at ?? new Date().toISOString(),
      })),
    );

    AccessibilityInfo.announceForAccessibility(
      "Toutes les notifications marquees comme lues.",
    );
  }, [user, supabase]);

  const handleNotificationPress = useCallback(
    async (notification: NotificationsRow) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      // Mark as read
      if (!notification.read_at) {
        handleMarkRead(notification.id);
      }

      // Navigate based on notification type
      const data = notification.data as Record<string, unknown> | null;
      const missionId = data?.mission_id as string | undefined;

      switch (notification.type) {
        case "mission_request":
        case "mission_accepted":
        case "mission_started":
        case "mission_completed":
        case "mission_cancelled":
        case "mission_reminder":
          if (missionId) router.push(`/mission/${missionId}`);
          break;
        case "new_message":
          if (missionId) router.push(`/chat/${missionId}`);
          break;
        default:
          break;
      }
    },
    [router, handleMarkRead],
  );

  const handleAcceptMission = useCallback(
    async (notification: NotificationsRow) => {
      const data = notification.data as Record<string, unknown> | null;
      const missionId = data?.mission_id as string | undefined;
      if (!missionId || !user) return;

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await supabase
        .from("missions")
        .update({ status: "accepted", volunteer_id: user.id })
        .eq("id", missionId);

      AccessibilityInfo.announceForAccessibility("Mission acceptee.");
      handleMarkRead(notification.id);
      router.push(`/mission/${missionId}`);
    },
    [user, supabase, handleMarkRead, router],
  );

  const handleDeclineMission = useCallback(
    async (notification: NotificationsRow) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      handleMarkRead(notification.id);
      AccessibilityInfo.announceForAccessibility("Mission refusee.");
    },
    [handleMarkRead],
  );

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffMins < 1) return "A l'instant";
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `Il y a ${diffDays}j`;
    return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  };

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      {/* Header */}
      <View className="px-6 pt-6 pb-3 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <Pressable
            className="min-w-touch min-h-touch items-start justify-center mr-2"
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Retour"
          >
            <Text variant="label" className="text-beneficiary-500">
              ← Retour
            </Text>
          </Pressable>
        </View>
        <View className="flex-row items-center">
          <Text variant="heading" accessibilityRole="header">
            Notifications
          </Text>
          {unreadCount > 0 && (
            <View
              className="bg-danger-500 rounded-full w-6 h-6 items-center justify-center ml-2"
              accessible
              accessibilityLabel={`${unreadCount} non lue${unreadCount > 1 ? "s" : ""}`}
            >
              <Text variant="caption" className="text-white font-bold">
                {unreadCount}
              </Text>
            </View>
          )}
        </View>
        <View className="min-w-touch" />
      </View>

      {/* Mark all as read */}
      {unreadCount > 0 && (
        <View className="px-6 mb-2">
          <Pressable
            className="min-h-touch items-end justify-center"
            onPress={handleMarkAllRead}
            accessibilityRole="button"
            accessibilityLabel="Tout marquer comme lu"
          >
            <Text variant="body-sm" className="text-beneficiary-500">
              Tout marquer comme lu
            </Text>
          </Pressable>
        </View>
      )}

      {/* Notification list */}
      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerClassName="px-6 gap-2 pb-6"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.beneficiary[500]}
          />
        }
        ListEmptyComponent={
          <View className="items-center py-12">
            <Text variant="heading" className="mb-4">🔔</Text>
            <Text variant="body" className="text-neutral-500 text-center">
              {isLoading
                ? "Chargement..."
                : "Aucune notification pour le moment."}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isUnread = !item.read_at;
          const isMissionRequest = item.type === "mission_request";

          return (
            <Pressable
              className={`${cardBg} rounded-card p-4 border ${
                isUnread ? "border-beneficiary-300" : borderColor
              } ${isUnread ? (darkMode ? "bg-beneficiary-900/20" : "bg-beneficiary-50") : ""}`}
              onPress={() => handleNotificationPress(item)}
              accessibilityRole="button"
              accessibilityLabel={`${isUnread ? "Non lu. " : ""}${item.title}. ${item.body}. ${formatTime(item.created_at)}`}
            >
              <View className="flex-row items-start">
                <Text variant="subheading" className="mr-3">
                  {NOTIFICATION_ICONS[item.type] ?? "📌"}
                </Text>
                <View className="flex-1">
                  <View className="flex-row items-center justify-between mb-1">
                    <Text
                      variant="label"
                      className={isUnread ? "" : "text-neutral-500"}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    <Text variant="caption" className="text-neutral-400 ml-2">
                      {formatTime(item.created_at)}
                    </Text>
                  </View>
                  <Text
                    variant="body-sm"
                    className="text-neutral-500"
                    numberOfLines={2}
                  >
                    {item.body}
                  </Text>

                  {/* Inline actions for mission requests */}
                  {isMissionRequest && isUnread && (
                    <View className="flex-row gap-3 mt-3">
                      <Pressable
                        className="flex-1 min-h-touch rounded-button items-center justify-center bg-volunteer-500"
                        onPress={() => handleAcceptMission(item)}
                        accessibilityRole="button"
                        accessibilityLabel="Accepter la mission"
                      >
                        <Text variant="label" className="text-white">
                          Accepter
                        </Text>
                      </Pressable>
                      <Pressable
                        className={`flex-1 min-h-touch rounded-button items-center justify-center border ${borderColor}`}
                        onPress={() => handleDeclineMission(item)}
                        accessibilityRole="button"
                        accessibilityLabel="Refuser la mission"
                      >
                        <Text variant="label" className="text-neutral-500">
                          Refuser
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>

                {/* Unread dot */}
                {isUnread && (
                  <View className="w-2 h-2 rounded-full bg-beneficiary-500 mt-2 ml-2" />
                )}
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}
