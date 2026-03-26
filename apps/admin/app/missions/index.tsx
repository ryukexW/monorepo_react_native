import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import {
  MISSION_STATUSES,
  type MissionsRow,
  type MissionStatus,
} from "@voir-ensemble/shared";
import { getAdminSupabase } from "../_layout";
import { DataTable, type ColumnDef } from "../../components/DataTable";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface MissionWithNames extends MissionsRow {
  requester_name: string | null;
  requester_email: string;
  volunteer_name: string | null;
  volunteer_email: string | null;
  service_labels: string[];
}

type StatusFilter = "all" | MissionStatus;
type UrgencyFilter = "all" | "urgent" | "normal";

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function MissionStatusBadge({ status }: { status: MissionStatus }) {
  const colorMap: Record<MissionStatus, { bg: string; text: string }> = {
    pending:            { bg: "bg-amber-100",   text: "text-amber-700" },
    accepted:           { bg: "bg-blue-100",    text: "text-blue-700" },
    in_progress:        { bg: "bg-purple-100",  text: "text-purple-700" },
    completed:          { bg: "bg-green-100",   text: "text-green-700" },
    cancelled:          { bg: "bg-red-100",     text: "text-red-700" },
    conflict_declined:  { bg: "bg-gray-100",    text: "text-gray-600" },
  };
  const style = colorMap[status] ?? colorMap.pending;
  const label = MISSION_STATUSES.find((m) => m.value === status)?.label ?? status;

  return (
    <View className={`${style.bg} px-2.5 py-0.5 rounded-full self-start`}>
      <Text className={`${style.text} text-xs font-semibold`}>{label}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function MissionsScreen() {
  const router = useRouter();

  // ---- State ----------------------------------------------------------------

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [missions, setMissions] = useState<MissionWithNames[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // ---- Fetch missions -------------------------------------------------------

  const fetchMissions = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = getAdminSupabase();

      // Build the query - we join users + profiles for names
      let query = supabase
        .from("missions")
        .select(
          `
          *,
          requester:users!missions_requester_id_fkey(email, profiles(display_name)),
          volunteer:users!missions_volunteer_id_fkey(email, profiles(display_name)),
          mission_services(services(label))
          `,
          { count: "exact" },
        )
        .order("is_urgent", { ascending: false })
        .order("created_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      // Apply status filter
      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      }

      // Apply urgency filter
      if (urgencyFilter === "urgent") {
        query = query.eq("is_urgent", true);
      } else if (urgencyFilter === "normal") {
        query = query.eq("is_urgent", false);
      }

      // Apply date range filter
      if (dateFrom) {
        query = query.gte("created_at", `${dateFrom}T00:00:00`);
      }
      if (dateTo) {
        query = query.lte("created_at", `${dateTo}T23:59:59`);
      }

      const { data, count, error } = await query;

      if (error) throw error;

      const mapped: MissionWithNames[] = (data ?? []).map((m: any) => ({
        ...m,
        requester_name:
          m.requester?.profiles?.[0]?.display_name ??
          m.requester?.profiles?.display_name ??
          null,
        requester_email: m.requester?.email ?? "",
        volunteer_name:
          m.volunteer?.profiles?.[0]?.display_name ??
          m.volunteer?.profiles?.display_name ??
          null,
        volunteer_email: m.volunteer?.email ?? null,
        service_labels:
          m.mission_services?.map((ms: any) => ms.services?.label).filter(Boolean) ?? [],
      }));

      // Client-side search filter (for participant name/ID search)
      let filtered = mapped;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        filtered = mapped.filter(
          (m) =>
            m.id.toLowerCase().includes(q) ||
            (m.requester_name ?? "").toLowerCase().includes(q) ||
            m.requester_email.toLowerCase().includes(q) ||
            (m.volunteer_name ?? "").toLowerCase().includes(q) ||
            (m.volunteer_email ?? "").toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q),
        );
      }

      setMissions(filtered);
      setTotalCount(search.trim() ? filtered.length : (count ?? 0));
    } catch (err) {
      console.error("Failed to fetch missions:", err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, urgencyFilter, dateFrom, dateTo, search]);

  useEffect(() => {
    fetchMissions();
  }, [fetchMissions]);

  // ---- Table columns --------------------------------------------------------

  const columns: ColumnDef<MissionWithNames>[] = useMemo(
    () => [
      {
        id: "id",
        header: "ID",
        minWidth: 90,
        maxWidth: 90,
        cell: (row) => (
          <Text className="text-xs text-gray-500 font-mono" numberOfLines={1}>
            {row.id.slice(0, 8)}...
          </Text>
        ),
      },
      {
        id: "requester",
        header: "Demandeur",
        sortable: true,
        minWidth: 160,
        cell: (row) => (
          <View>
            <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
              {row.requester_name ?? "Sans nom"}
            </Text>
            <Text className="text-xs text-gray-500" numberOfLines={1}>
              {row.requester_email}
            </Text>
          </View>
        ),
      },
      {
        id: "volunteer",
        header: "Benevole",
        sortable: true,
        minWidth: 160,
        cell: (row) =>
          row.volunteer_id ? (
            <View>
              <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
                {row.volunteer_name ?? "Sans nom"}
              </Text>
              <Text className="text-xs text-gray-500" numberOfLines={1}>
                {row.volunteer_email}
              </Text>
            </View>
          ) : (
            <Text className="text-sm text-gray-400 italic">Non assigne</Text>
          ),
      },
      {
        id: "service",
        header: "Service",
        minWidth: 130,
        cell: (row) => (
          <View className="flex-row flex-wrap gap-1">
            {row.service_labels.length > 0 ? (
              row.service_labels.map((label, i) => (
                <View key={i} className="bg-indigo-50 px-2 py-0.5 rounded">
                  <Text className="text-indigo-700 text-xs">{label}</Text>
                </View>
              ))
            ) : (
              <Text className="text-xs text-gray-400">-</Text>
            )}
          </View>
        ),
      },
      {
        id: "status",
        header: "Statut",
        sortable: true,
        minWidth: 130,
        cell: (row) => <MissionStatusBadge status={row.status} />,
      },
      {
        id: "scheduled",
        header: "Date prevue",
        sortable: true,
        minWidth: 120,
        cell: (row) => (
          <Text className="text-sm text-gray-600">
            {row.scheduled_at
              ? new Date(row.scheduled_at).toLocaleDateString("fr-FR", {
                  day: "2-digit",
                  month: "short",
                })
              : "-"}
          </Text>
        ),
      },
      {
        id: "urgent",
        header: "Urgence",
        minWidth: 80,
        cell: (row) =>
          row.is_urgent ? (
            <View className="bg-red-100 px-2 py-0.5 rounded-full self-start">
              <Text className="text-red-700 text-xs font-bold">URGENT</Text>
            </View>
          ) : (
            <Text className="text-xs text-gray-400">Normal</Text>
          ),
      },
      {
        id: "created",
        header: "Creation",
        sortable: true,
        minWidth: 100,
        cell: (row) => (
          <Text className="text-xs text-gray-500">
            {new Date(row.created_at).toLocaleDateString("fr-FR")}
          </Text>
        ),
      },
    ],
    [],
  );

  // ---- Render ---------------------------------------------------------------

  return (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
      {/* Page header */}
      <View className="flex-row items-center justify-between mb-6">
        <View>
          <Text className="text-2xl font-bold text-gray-900">Missions</Text>
          <Text className="text-sm text-gray-500 mt-1">
            Suivez et gerez toutes les missions de la plateforme.
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          <View className="bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
            <Text className="text-red-700 text-sm font-semibold">
              {missions.filter((m) => m.is_urgent).length} urgente(s)
            </Text>
          </View>
        </View>
      </View>

      {/* Search + Filters */}
      <View className="flex-row gap-3 mb-4 flex-wrap">
        {/* Search */}
        <View className="flex-1 min-w-[280px]">
          <TextInput
            value={search}
            onChangeText={(text) => {
              setSearch(text);
              setPage(1);
            }}
            placeholder="Rechercher par nom de participant, ID de mission..."
            placeholderTextColor="#9CA3AF"
            accessibilityLabel="Rechercher des missions"
            className="border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 bg-white"
          />
        </View>

        {/* Date range */}
        <View className="flex-row gap-2 items-center">
          <TextInput
            value={dateFrom}
            onChangeText={(text) => { setDateFrom(text); setPage(1); }}
            placeholder="Du (YYYY-MM-DD)"
            placeholderTextColor="#9CA3AF"
            accessibilityLabel="Date de debut"
            className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 bg-white w-40"
          />
          <Text className="text-gray-400">-</Text>
          <TextInput
            value={dateTo}
            onChangeText={(text) => { setDateTo(text); setPage(1); }}
            placeholder="Au (YYYY-MM-DD)"
            placeholderTextColor="#9CA3AF"
            accessibilityLabel="Date de fin"
            className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 bg-white w-40"
          />
        </View>
      </View>

      {/* Filter chips row */}
      <View className="flex-row gap-4 mb-4">
        {/* Status filter */}
        <View>
          <Text className="text-xs font-medium text-gray-500 mb-1">Statut</Text>
          <View className="flex-row flex-wrap gap-1">
            <Pressable
              onPress={() => { setStatusFilter("all"); setPage(1); }}
              className={`px-2.5 py-1 rounded-lg ${statusFilter === "all" ? "bg-indigo-100" : "bg-gray-100"}`}
            >
              <Text className={`text-xs font-medium ${statusFilter === "all" ? "text-indigo-700" : "text-gray-600"}`}>
                Tous
              </Text>
            </Pressable>
            {MISSION_STATUSES.map((ms) => (
              <Pressable
                key={ms.value}
                onPress={() => { setStatusFilter(ms.value); setPage(1); }}
                className={`px-2.5 py-1 rounded-lg ${statusFilter === ms.value ? "bg-indigo-100" : "bg-gray-100"}`}
              >
                <Text className={`text-xs font-medium ${statusFilter === ms.value ? "text-indigo-700" : "text-gray-600"}`}>
                  {ms.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Urgency filter */}
        <View>
          <Text className="text-xs font-medium text-gray-500 mb-1">Urgence</Text>
          <View className="flex-row gap-1">
            {(["all", "urgent", "normal"] as const).map((u) => (
              <Pressable
                key={u}
                onPress={() => { setUrgencyFilter(u); setPage(1); }}
                className={`px-2.5 py-1 rounded-lg ${urgencyFilter === u ? "bg-indigo-100" : "bg-gray-100"}`}
              >
                <Text className={`text-xs font-medium ${urgencyFilter === u ? "text-indigo-700" : "text-gray-600"}`}>
                  {u === "all" ? "Toutes" : u === "urgent" ? "Urgentes" : "Normales"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      {/* Missions data table */}
      <View className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <DataTable
          columns={columns}
          data={missions}
          keyExtractor={(row) => row.id}
          onRowPress={(row) => router.push(`/missions/${row.id}` as never)}
          loading={loading}
          totalCount={totalCount}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          emptyText="Aucune mission ne correspond a vos criteres."
        />
      </View>
    </ScrollView>
  );
}
