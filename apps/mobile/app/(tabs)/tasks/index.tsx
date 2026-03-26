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
import { MISSION_STATUSES, COLORS } from "@voir-ensemble/shared";
import type { MissionsRow } from "@voir-ensemble/shared";
import { useAuth } from "../../_layout";
import MissionCard from "../../../components/MissionCard";

// ---------------------------------------------------------------------------
// Volunteer task dashboard
// ---------------------------------------------------------------------------

type FilterTab = "all" | "pending" | "in_progress";

const FILTER_TABS: { value: FilterTab; label: string }[] = [
  { value: "all", label: "Tout" },
  { value: "pending", label: "Non effectue" },
  { value: "in_progress", label: "En attente" },
];

export default function TasksScreen() {
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [missions, setMissions] = useState<MissionsRow[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMissions = useCallback(async () => {
    if (!user) return;

    try {
      let query = supabase
        .from("missions")
        .select("*")
        .eq("volunteer_id", user.id)
        .order("scheduled_at", { ascending: true });

      if (activeTab === "pending") {
        query = query.eq("status", "pending");
      } else if (activeTab === "in_progress") {
        query = query.in("status", ["accepted", "in_progress"]);
      } else {
        query = query.in("status", [
          "pending",
          "accepted",
          "in_progress",
          "completed",
        ]);
      }

      const { data } = await query;
      setMissions(data ?? []);
    } catch {
      // Silently fail
    } finally {
      setIsLoading(false);
    }
  }, [user, supabase, activeTab]);

  useEffect(() => {
    fetchMissions();
  }, [fetchMissions]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchMissions();
    setIsRefreshing(false);
    AccessibilityInfo.announceForAccessibility("Liste des missions mise a jour.");
  }, [fetchMissions]);

  const handleTabChange = useCallback(
    async (tab: FilterTab) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setActiveTab(tab);
      const tabInfo = FILTER_TABS.find((t) => t.value === tab);
      AccessibilityInfo.announceForAccessibility(
        `Filtre: ${tabInfo?.label ?? tab}`,
      );
    },
    [],
  );

  // Get the next upcoming mission for the elevated card
  const upcomingMission = missions.find(
    (m) => m.status === "accepted" || m.status === "in_progress",
  );
  const otherMissions = missions.filter((m) => m.id !== upcomingMission?.id);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  const getStatusPill = (status: string) => {
    const info = MISSION_STATUSES.find((s) => s.value === status);
    const colorMap: Record<string, string> = {
      pending: "bg-warning-100 text-warning-700",
      accepted: "bg-volunteer-100 text-volunteer-700",
      in_progress: "bg-success-100 text-success-700",
      completed: "bg-neutral-100 text-neutral-600",
      cancelled: "bg-danger-100 text-danger-700",
    };
    const colors = colorMap[status] ?? "bg-neutral-100 text-neutral-600";
    return { label: info?.label ?? status, colors };
  };

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`} edges={["top"]}>
      {/* Greeting header */}
      <View className="px-6 pt-6 pb-4" accessible accessibilityRole="header">
        <Text variant="heading" className="mb-1">
          Mes missions
        </Text>
        <Text variant="body" className="text-neutral-500">
          Bonjour ! Voici vos missions en cours et a venir.
        </Text>
      </View>

      {/* Upcoming mission card (elevated) */}
      {upcomingMission && (
        <View className="px-6 mb-4">
          <Text variant="label" className="mb-2 text-volunteer-500">
            Prochaine mission
          </Text>
          <Pressable
            className={`${cardBg} rounded-card p-5 border-2 border-volunteer-500 shadow-card`}
            onPress={() => router.push(`/mission/${upcomingMission.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`Prochaine mission: ${upcomingMission.description.substring(0, 60)}. Statut: ${getStatusPill(upcomingMission.status).label}`}
          >
            <View className="flex-row items-center justify-between mb-2">
              <View
                className={`px-3 py-1 rounded-pill ${getStatusPill(upcomingMission.status).colors}`}
              >
                <Text variant="caption" className="font-bold">
                  {getStatusPill(upcomingMission.status).label}
                </Text>
              </View>
              {upcomingMission.scheduled_at && (
                <Text variant="caption" className="text-neutral-500">
                  {new Date(upcomingMission.scheduled_at).toLocaleDateString(
                    "fr-FR",
                    { day: "numeric", month: "short" },
                  )}
                </Text>
              )}
            </View>
            <Text variant="body" numberOfLines={2} className="mb-2">
              {upcomingMission.description}
            </Text>
            {upcomingMission.scheduled_time_start && (
              <Text variant="body-sm" className="text-neutral-500">
                {upcomingMission.scheduled_time_start} -{" "}
                {upcomingMission.scheduled_time_end}
              </Text>
            )}
          </Pressable>
        </View>
      )}

      {/* Filter tabs */}
      <View
        className={`flex-row mx-6 rounded-button p-1 mb-4 ${darkMode ? "bg-neutral-800" : "bg-neutral-100"}`}
        accessibilityRole="tablist"
        accessibilityLabel="Filtrer les missions"
      >
        {FILTER_TABS.map((tab) => (
          <Pressable
            key={tab.value}
            className={`flex-1 min-h-touch rounded-button items-center justify-center ${
              activeTab === tab.value ? "bg-volunteer-500" : ""
            }`}
            onPress={() => handleTabChange(tab.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === tab.value }}
            accessibilityLabel={tab.label}
          >
            <Text
              variant="label"
              className={activeTab === tab.value ? "text-white" : "text-neutral-500"}
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Mission list */}
      <FlatList
        data={otherMissions}
        keyExtractor={(item) => item.id}
        contentContainerClassName="px-6 pb-6 gap-3"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.volunteer[500]}
          />
        }
        ListEmptyComponent={
          <View className="items-center py-12">
            <Text variant="body" className="text-neutral-500 text-center">
              {isLoading
                ? "Chargement..."
                : "Aucune mission trouvee pour ce filtre."}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <MissionCard
            mission={item}
            onPress={() => router.push(`/mission/${item.id}`)}
          />
        )}
      />
    </SafeAreaView>
  );
}
