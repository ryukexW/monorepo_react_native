import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import {
  MISSION_STATUSES,
  type MissionStatus,
} from "@voir-ensemble/shared";
import { getAdminSupabase } from "../_layout";
import { StatsCard } from "../../components/StatsCard";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface DashboardStats {
  totalUsers: number;
  beneficiaries: number;
  volunteers: number;
  admins: number;
  activeMissions: number;
  pendingMissions: number;
  completedMissions: number;
  cancelledMissions: number;
  pendingVerifications: number;
  successRate: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DashboardScreen() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // ---- Fetch aggregated stats -----------------------------------------------

  useEffect(() => {
    async function fetchStats() {
      setLoading(true);
      try {
        const supabase = getAdminSupabase();

        // Run all count queries in parallel
        const [
          usersResult,
          beneficiariesResult,
          volunteersResult,
          adminsResult,
          activeMissionsResult,
          pendingMissionsResult,
          completedMissionsResult,
          cancelledMissionsResult,
          pendingVerificationsResult,
        ] = await Promise.all([
          supabase.from("users").select("id", { count: "exact", head: true }),
          supabase.from("users").select("id", { count: "exact", head: true }).eq("role", "malvoyant"),
          supabase.from("users").select("id", { count: "exact", head: true }).eq("role", "benevole"),
          supabase.from("users").select("id", { count: "exact", head: true }).eq("role", "admin"),
          supabase
            .from("missions")
            .select("id", { count: "exact", head: true })
            .in("status", ["accepted", "in_progress"]),
          supabase
            .from("missions")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending"),
          supabase
            .from("missions")
            .select("id", { count: "exact", head: true })
            .eq("status", "completed"),
          supabase
            .from("missions")
            .select("id", { count: "exact", head: true })
            .eq("status", "cancelled"),
          supabase
            .from("verifications")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending"),
        ]);

        const completed = completedMissionsResult.count ?? 0;
        const cancelled = cancelledMissionsResult.count ?? 0;
        const totalFinished = completed + cancelled;
        const successRate = totalFinished > 0 ? Math.round((completed / totalFinished) * 100) : 0;

        setStats({
          totalUsers: usersResult.count ?? 0,
          beneficiaries: beneficiariesResult.count ?? 0,
          volunteers: volunteersResult.count ?? 0,
          admins: adminsResult.count ?? 0,
          activeMissions: activeMissionsResult.count ?? 0,
          pendingMissions: pendingMissionsResult.count ?? 0,
          completedMissions: completed,
          cancelledMissions: cancelled,
          pendingVerifications: pendingVerificationsResult.count ?? 0,
          successRate,
        });
      } catch (err) {
        console.error("Failed to fetch dashboard stats:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
    // Refresh every 60 seconds
    const interval = setInterval(fetchStats, 60_000);
    return () => clearInterval(interval);
  }, []);

  // ---- CSV export -----------------------------------------------------------

  const handleExportCSV = useCallback(async () => {
    setExporting(true);
    try {
      const supabase = getAdminSupabase();

      // Fetch missions for CSV
      const { data: missions } = await supabase
        .from("missions")
        .select("id, status, is_urgent, scheduled_at, description, created_at, requester_id, volunteer_id")
        .order("created_at", { ascending: false })
        .limit(5000);

      if (!missions || missions.length === 0) {
        alert("Aucune donnee a exporter.");
        return;
      }

      // Build CSV content
      const headers = [
        "ID",
        "Statut",
        "Urgent",
        "Date prevue",
        "Description",
        "Date creation",
        "ID demandeur",
        "ID benevole",
      ];

      const rows = missions.map((m) => [
        m.id,
        m.status,
        m.is_urgent ? "Oui" : "Non",
        m.scheduled_at ?? "",
        `"${(m.description ?? "").replace(/"/g, '""')}"`,
        m.created_at,
        m.requester_id,
        m.volunteer_id ?? "",
      ]);

      const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

      // Trigger download in browser
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `missions_export_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("CSV export failed:", err);
      alert("Erreur lors de l'export CSV.");
    } finally {
      setExporting(false);
    }
  }, []);

  // ---- Render ---------------------------------------------------------------

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <ActivityIndicator size="large" color="#6366F1" />
        <Text className="text-gray-400 mt-3">Chargement du tableau de bord...</Text>
      </View>
    );
  }

  const s = stats!;

  return (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
      {/* Page title + actions */}
      <View className="flex-row items-center justify-between mb-6">
        <View>
          <Text className="text-2xl font-bold text-gray-900">Tableau de bord</Text>
          <Text className="text-sm text-gray-500 mt-1">
            Vue d'ensemble de la plateforme Voir Ensemble
          </Text>
        </View>

        <Pressable
          onPress={handleExportCSV}
          disabled={exporting}
          accessibilityRole="button"
          accessibilityLabel="Exporter les missions en CSV"
          className="flex-row items-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 active:bg-gray-100 rounded-xl px-4 py-2.5 disabled:opacity-50"
        >
          {exporting ? (
            <ActivityIndicator size="small" color="#6366F1" />
          ) : (
            <Text className="text-base" accessibilityElementsHidden>{"\uD83D\uDCE5"}</Text>
          )}
          <Text className="text-sm font-medium text-gray-700">
            {exporting ? "Export en cours..." : "Exporter CSV"}
          </Text>
        </Pressable>
      </View>

      {/* KPI stat cards grid */}
      <View className="flex-row flex-wrap gap-4 mb-8">
        <View className="flex-1 min-w-[200px]">
          <StatsCard
            label="Utilisateurs totaux"
            value={s.totalUsers}
            subtitle={`${s.beneficiaries} beneficiaires, ${s.volunteers} benevoles`}
            color="blue"
            onPress={() => router.push("/users" as never)}
          />
        </View>

        <View className="flex-1 min-w-[200px]">
          <StatsCard
            label="Missions actives"
            value={s.activeMissions}
            subtitle="En cours ou acceptees"
            color="purple"
            onPress={() => router.push("/missions" as never)}
          />
        </View>

        <View className="flex-1 min-w-[200px]">
          <StatsCard
            label="Verifications en attente"
            value={s.pendingVerifications}
            subtitle="A traiter"
            color="yellow"
            onPress={() => router.push("/users" as never)}
          />
        </View>
      </View>

      <View className="flex-row flex-wrap gap-4 mb-8">
        <View className="flex-1 min-w-[200px]">
          <StatsCard
            label="Missions terminees"
            value={s.completedMissions}
            subtitle={`Taux de reussite: ${s.successRate}%`}
            trend={{
              direction: s.successRate >= 80 ? "up" : s.successRate >= 50 ? "neutral" : "down",
              text: `${s.successRate}%`,
            }}
            color="green"
          />
        </View>

        <View className="flex-1 min-w-[200px]">
          <StatsCard
            label="Missions en attente"
            value={s.pendingMissions}
            subtitle="En recherche de benevole"
            color="orange"
            onPress={() => router.push("/missions" as never)}
          />
        </View>

        <View className="flex-1 min-w-[200px]">
          <StatsCard
            label="Missions annulees"
            value={s.cancelledMissions}
            color="red"
          />
        </View>
      </View>

      {/* Charts placeholder section */}
      <View className="mb-8">
        <Text className="text-lg font-semibold text-gray-900 mb-4">
          Tendances
        </Text>

        <View className="flex-row gap-4">
          {/* Missions over time chart placeholder */}
          <View className="flex-1 bg-white rounded-2xl border border-gray-200 p-6 min-h-[300px]">
            <Text className="text-sm font-medium text-gray-500 mb-2">
              Missions par semaine
            </Text>
            <View className="flex-1 items-center justify-center">
              <Text className="text-gray-300 text-sm">{"\uD83D\uDCCA"} Graphique a venir</Text>
              <Text className="text-gray-400 text-xs mt-1">
                Integration chart library (Victory / Recharts)
              </Text>
            </View>
          </View>

          {/* User growth chart placeholder */}
          <View className="flex-1 bg-white rounded-2xl border border-gray-200 p-6 min-h-[300px]">
            <Text className="text-sm font-medium text-gray-500 mb-2">
              Croissance des utilisateurs
            </Text>
            <View className="flex-1 items-center justify-center">
              <Text className="text-gray-300 text-sm">{"\uD83D\uDCC8"} Graphique a venir</Text>
              <Text className="text-gray-400 text-xs mt-1">
                Integration chart library (Victory / Recharts)
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Quick stats breakdown */}
      <View className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
        <Text className="text-lg font-semibold text-gray-900 mb-4">
          Repartition des utilisateurs
        </Text>

        <View className="flex-row gap-6">
          <View className="flex-1">
            <Text className="text-sm text-gray-500 mb-1">Beneficiaires (malvoyants)</Text>
            <View className="flex-row items-center gap-2">
              <View className="flex-1 bg-gray-100 rounded-full h-3">
                <View
                  className="bg-orange-500 rounded-full h-3"
                  style={{
                    width: s.totalUsers > 0
                      ? `${Math.round((s.beneficiaries / s.totalUsers) * 100)}%`
                      : "0%",
                  }}
                />
              </View>
              <Text className="text-sm font-semibold text-gray-700 w-12 text-right">
                {s.beneficiaries}
              </Text>
            </View>
          </View>

          <View className="flex-1">
            <Text className="text-sm text-gray-500 mb-1">Benevoles</Text>
            <View className="flex-row items-center gap-2">
              <View className="flex-1 bg-gray-100 rounded-full h-3">
                <View
                  className="bg-purple-500 rounded-full h-3"
                  style={{
                    width: s.totalUsers > 0
                      ? `${Math.round((s.volunteers / s.totalUsers) * 100)}%`
                      : "0%",
                  }}
                />
              </View>
              <Text className="text-sm font-semibold text-gray-700 w-12 text-right">
                {s.volunteers}
              </Text>
            </View>
          </View>

          <View className="flex-1">
            <Text className="text-sm text-gray-500 mb-1">Administrateurs</Text>
            <View className="flex-row items-center gap-2">
              <View className="flex-1 bg-gray-100 rounded-full h-3">
                <View
                  className="bg-indigo-500 rounded-full h-3"
                  style={{
                    width: s.totalUsers > 0
                      ? `${Math.round((s.admins / s.totalUsers) * 100)}%`
                      : "0%",
                  }}
                />
              </View>
              <Text className="text-sm font-semibold text-gray-700 w-12 text-right">
                {s.admins}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Mission status breakdown */}
      <View className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
        <Text className="text-lg font-semibold text-gray-900 mb-4">
          Repartition des missions par statut
        </Text>

        <View className="flex-row flex-wrap gap-3">
          {MISSION_STATUSES.map((ms) => {
            const countMap: Record<MissionStatus, number> = {
              pending: s.pendingMissions,
              accepted: 0,
              in_progress: s.activeMissions,
              completed: s.completedMissions,
              cancelled: s.cancelledMissions,
              conflict_declined: 0,
            };
            const count = countMap[ms.value] ?? 0;

            const colorMap: Record<MissionStatus, string> = {
              pending: "bg-amber-100 text-amber-700",
              accepted: "bg-blue-100 text-blue-700",
              in_progress: "bg-purple-100 text-purple-700",
              completed: "bg-green-100 text-green-700",
              cancelled: "bg-red-100 text-red-700",
              conflict_declined: "bg-gray-100 text-gray-700",
            };

            return (
              <View
                key={ms.value}
                className={`px-4 py-2 rounded-xl ${colorMap[ms.value]}`}
                accessibilityLabel={`${ms.label}: ${count}`}
              >
                <Text className="text-xs font-medium">{ms.label}</Text>
                <Text className="text-lg font-bold">{count}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}
