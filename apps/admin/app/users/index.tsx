import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  Image,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import {
  USER_ROLES,
  type UsersRow,
  type ProfilesRow,
  type VerificationsRow,
  type UserRole,
  type UserStatus,
} from "@voir-ensemble/shared";
import { getAdminSupabase } from "../_layout";
import { DataTable, type ColumnDef } from "../../components/DataTable";
import {
  VerificationQueue,
  type VerificationItem,
} from "../../components/VerificationQueue";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface UserWithProfile {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  created_at: string;
  display_name: string | null;
  photo_url: string | null;
}

type Tab = "all" | "verification";
type RoleFilter = "all" | UserRole;
type StatusFilter = "all" | UserStatus;

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function RoleBadge({ role }: { role: UserRole }) {
  const styles: Record<UserRole, { bg: string; text: string; label: string }> = {
    malvoyant: { bg: "bg-orange-100", text: "text-orange-700", label: "Beneficiaire" },
    benevole:  { bg: "bg-purple-100", text: "text-purple-700", label: "Benevole" },
    admin:     { bg: "bg-indigo-100", text: "text-indigo-700", label: "Admin" },
  };
  const s = styles[role];
  return (
    <View className={`${s.bg} px-2 py-0.5 rounded-full self-start`}>
      <Text className={`${s.text} text-xs font-semibold`}>{s.label}</Text>
    </View>
  );
}

function StatusBadge({ status }: { status: UserStatus }) {
  const styles: Record<UserStatus, { bg: string; text: string; label: string }> = {
    pending:   { bg: "bg-amber-100",  text: "text-amber-700",  label: "En attente" },
    verified:  { bg: "bg-green-100",  text: "text-green-700",  label: "Verifie" },
    suspended: { bg: "bg-red-100",    text: "text-red-700",    label: "Suspendu" },
  };
  const s = styles[status];
  return (
    <View className={`${s.bg} px-2 py-0.5 rounded-full self-start`}>
      <Text className={`${s.text} text-xs font-semibold`}>{s.label}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function UsersScreen() {
  const router = useRouter();

  // ---- State ----------------------------------------------------------------

  const [activeTab, setActiveTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  // Users table
  const [users, setUsers] = useState<UserWithProfile[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [totalUsers, setTotalUsers] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Verification queue
  const [verificationItems, setVerificationItems] = useState<VerificationItem[]>([]);
  const [verificationsLoading, setVerificationsLoading] = useState(true);

  // ---- Fetch users ----------------------------------------------------------

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const supabase = getAdminSupabase();

      let query = supabase
        .from("users")
        .select("id, email, role, status, created_at, profiles(display_name, photo_url)", {
          count: "exact",
        })
        .order("created_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      // Apply search filter
      if (search.trim()) {
        // Search across email and profile display_name via OR
        query = query.or(
          `email.ilike.%${search.trim()}%,profiles.display_name.ilike.%${search.trim()}%`,
        );
      }

      // Apply role filter
      if (roleFilter !== "all") {
        query = query.eq("role", roleFilter);
      }

      // Apply status filter
      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      }

      const { data, count, error } = await query;

      if (error) throw error;

      const mapped: UserWithProfile[] = (data ?? []).map((u: any) => ({
        id: u.id,
        email: u.email,
        role: u.role,
        status: u.status,
        created_at: u.created_at,
        display_name: u.profiles?.[0]?.display_name ?? u.profiles?.display_name ?? null,
        photo_url: u.profiles?.[0]?.photo_url ?? u.profiles?.photo_url ?? null,
      }));

      setUsers(mapped);
      setTotalUsers(count ?? 0);
    } catch (err) {
      console.error("Failed to fetch users:", err);
    } finally {
      setUsersLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // ---- Fetch verification queue ---------------------------------------------

  const fetchVerifications = useCallback(async () => {
    setVerificationsLoading(true);
    try {
      const supabase = getAdminSupabase();

      const { data, error } = await supabase
        .from("verifications")
        .select("*, users(*), profiles:users(profiles(*))")
        .eq("status", "pending")
        .order("created_at", { ascending: true });

      if (error) throw error;

      const items: VerificationItem[] = (data ?? []).map((v: any) => ({
        verification: {
          id: v.id,
          user_id: v.user_id,
          type: v.type,
          status: v.status,
          document_url: v.document_url,
          selfie_url: v.selfie_url,
          admin_notes: v.admin_notes,
          reviewed_by: v.reviewed_by,
          verified_at: v.verified_at,
          created_at: v.created_at,
        },
        user: v.users,
        profile: v.profiles?.profiles?.[0] ?? null,
      }));

      setVerificationItems(items);
    } catch (err) {
      console.error("Failed to fetch verifications:", err);
    } finally {
      setVerificationsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "verification") {
      fetchVerifications();
    }
  }, [activeTab, fetchVerifications]);

  // ---- Verification actions -------------------------------------------------

  const handleApproveVerification = useCallback(
    async (verificationId: string, notes: string) => {
      const supabase = getAdminSupabase();

      const { error } = await supabase
        .from("verifications")
        .update({
          status: "approved",
          admin_notes: notes || null,
          verified_at: new Date().toISOString(),
        })
        .eq("id", verificationId);

      if (error) throw error;

      // Also update user status to verified
      const item = verificationItems.find((i) => i.verification.id === verificationId);
      if (item) {
        await supabase
          .from("users")
          .update({ status: "verified" })
          .eq("id", item.user.id);
      }

      // Refresh the list
      await fetchVerifications();
    },
    [verificationItems, fetchVerifications],
  );

  const handleRejectVerification = useCallback(
    async (verificationId: string, reason: string) => {
      const supabase = getAdminSupabase();

      const { error } = await supabase
        .from("verifications")
        .update({
          status: "rejected",
          admin_notes: reason,
          verified_at: new Date().toISOString(),
        })
        .eq("id", verificationId);

      if (error) throw error;
      await fetchVerifications();
    },
    [fetchVerifications],
  );

  const handleBatchApprove = useCallback(
    async (ids: string[]) => {
      const supabase = getAdminSupabase();

      for (const id of ids) {
        await supabase
          .from("verifications")
          .update({
            status: "approved",
            verified_at: new Date().toISOString(),
          })
          .eq("id", id);

        const item = verificationItems.find((i) => i.verification.id === id);
        if (item) {
          await supabase
            .from("users")
            .update({ status: "verified" })
            .eq("id", item.user.id);
        }
      }

      await fetchVerifications();
    },
    [verificationItems, fetchVerifications],
  );

  const handleBatchReject = useCallback(
    async (ids: string[], reason: string) => {
      const supabase = getAdminSupabase();

      for (const id of ids) {
        await supabase
          .from("verifications")
          .update({
            status: "rejected",
            admin_notes: reason,
            verified_at: new Date().toISOString(),
          })
          .eq("id", id);
      }

      await fetchVerifications();
    },
    [fetchVerifications],
  );

  // ---- Table columns --------------------------------------------------------

  const columns: ColumnDef<UserWithProfile>[] = useMemo(
    () => [
      {
        id: "avatar",
        header: "",
        minWidth: 56,
        maxWidth: 56,
        cell: (row) =>
          row.photo_url ? (
            <Image
              source={{ uri: row.photo_url }}
              className="w-9 h-9 rounded-full"
              accessibilityLabel={`Photo de ${row.display_name ?? row.email}`}
            />
          ) : (
            <View className="w-9 h-9 rounded-full bg-gray-200 items-center justify-center">
              <Text className="text-gray-500 text-sm font-bold">
                {(row.display_name ?? row.email).charAt(0).toUpperCase()}
              </Text>
            </View>
          ),
      },
      {
        id: "name",
        header: "Nom",
        sortable: true,
        minWidth: 180,
        cell: (row) => (
          <View>
            <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
              {row.display_name ?? "Sans nom"}
            </Text>
            <Text className="text-xs text-gray-500" numberOfLines={1}>
              {row.email}
            </Text>
          </View>
        ),
      },
      {
        id: "role",
        header: "Role",
        sortable: true,
        minWidth: 130,
        cell: (row) => <RoleBadge role={row.role} />,
      },
      {
        id: "status",
        header: "Statut",
        sortable: true,
        minWidth: 120,
        cell: (row) => <StatusBadge status={row.status} />,
      },
      {
        id: "created",
        header: "Inscription",
        sortable: true,
        minWidth: 140,
        cell: (row) => (
          <Text className="text-sm text-gray-600">
            {new Date(row.created_at).toLocaleDateString("fr-FR", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </Text>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        minWidth: 100,
        cell: (row) => (
          <Pressable
            onPress={() => router.push(`/users/${row.id}` as never)}
            accessibilityRole="link"
            accessibilityLabel={`Voir le profil de ${row.display_name ?? row.email}`}
            className="bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg self-start"
          >
            <Text className="text-indigo-700 text-xs font-semibold">Voir</Text>
          </Pressable>
        ),
      },
    ],
    [router],
  );

  // ---- Render ---------------------------------------------------------------

  return (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
      {/* Page header */}
      <View className="mb-6">
        <Text className="text-2xl font-bold text-gray-900">Utilisateurs</Text>
        <Text className="text-sm text-gray-500 mt-1">
          Gerez les utilisateurs, verifiez les identites et administrez les comptes.
        </Text>
      </View>

      {/* Tab switcher */}
      <View className="flex-row gap-1 bg-gray-100 p-1 rounded-xl self-start mb-6">
        <Pressable
          onPress={() => setActiveTab("all")}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === "all" }}
          className={`px-4 py-2 rounded-lg ${
            activeTab === "all" ? "bg-white shadow-sm" : ""
          }`}
        >
          <Text
            className={`text-sm font-medium ${
              activeTab === "all" ? "text-gray-900" : "text-gray-500"
            }`}
          >
            Tous les utilisateurs
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab("verification")}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === "verification" }}
          className={`flex-row items-center gap-2 px-4 py-2 rounded-lg ${
            activeTab === "verification" ? "bg-white shadow-sm" : ""
          }`}
        >
          <Text
            className={`text-sm font-medium ${
              activeTab === "verification" ? "text-gray-900" : "text-gray-500"
            }`}
          >
            File de verification
          </Text>
          {verificationItems.length > 0 && (
            <View className="bg-red-500 rounded-full min-w-[20px] h-5 px-1.5 items-center justify-center">
              <Text className="text-white text-xs font-bold">{verificationItems.length}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* All Users tab */}
      {activeTab === "all" && (
        <View>
          {/* Search + Filters */}
          <View className="flex-row gap-3 mb-4 flex-wrap">
            {/* Search input */}
            <View className="flex-1 min-w-[250px]">
              <TextInput
                value={search}
                onChangeText={(text) => {
                  setSearch(text);
                  setPage(1);
                }}
                placeholder="Rechercher par nom ou email..."
                placeholderTextColor="#9CA3AF"
                accessibilityLabel="Rechercher des utilisateurs"
                className="border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 bg-white"
              />
            </View>

            {/* Role filter */}
            <View className="min-w-[160px]">
              <View className="border border-gray-200 rounded-xl bg-white overflow-hidden">
                <Pressable
                  className="px-4 py-2.5"
                  accessibilityRole="combobox"
                  accessibilityLabel="Filtrer par role"
                >
                  <Text className="text-sm text-gray-700">
                    Role: {roleFilter === "all"
                      ? "Tous"
                      : USER_ROLES.find((r) => r.value === roleFilter)?.label ?? roleFilter}
                  </Text>
                </Pressable>
              </View>
              {/* Filter chips */}
              <View className="flex-row flex-wrap gap-1 mt-1">
                <Pressable
                  onPress={() => { setRoleFilter("all"); setPage(1); }}
                  className={`px-2 py-0.5 rounded ${roleFilter === "all" ? "bg-indigo-100" : "bg-gray-100"}`}
                >
                  <Text className={`text-xs ${roleFilter === "all" ? "text-indigo-700 font-semibold" : "text-gray-600"}`}>
                    Tous
                  </Text>
                </Pressable>
                {USER_ROLES.map((r) => (
                  <Pressable
                    key={r.value}
                    onPress={() => { setRoleFilter(r.value); setPage(1); }}
                    className={`px-2 py-0.5 rounded ${roleFilter === r.value ? "bg-indigo-100" : "bg-gray-100"}`}
                  >
                    <Text className={`text-xs ${roleFilter === r.value ? "text-indigo-700 font-semibold" : "text-gray-600"}`}>
                      {r.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Status filter */}
            <View className="min-w-[160px]">
              <View className="border border-gray-200 rounded-xl bg-white overflow-hidden">
                <Pressable
                  className="px-4 py-2.5"
                  accessibilityRole="combobox"
                  accessibilityLabel="Filtrer par statut"
                >
                  <Text className="text-sm text-gray-700">
                    Statut: {statusFilter === "all" ? "Tous" : statusFilter}
                  </Text>
                </Pressable>
              </View>
              <View className="flex-row flex-wrap gap-1 mt-1">
                {(["all", "pending", "verified", "suspended"] as const).map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => { setStatusFilter(s); setPage(1); }}
                    className={`px-2 py-0.5 rounded ${statusFilter === s ? "bg-indigo-100" : "bg-gray-100"}`}
                  >
                    <Text className={`text-xs ${statusFilter === s ? "text-indigo-700 font-semibold" : "text-gray-600"}`}>
                      {s === "all" ? "Tous" : s === "pending" ? "En attente" : s === "verified" ? "Verifie" : "Suspendu"}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          {/* Users data table */}
          <View className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <DataTable
              columns={columns}
              data={users}
              keyExtractor={(row) => row.id}
              onRowPress={(row) => router.push(`/users/${row.id}` as never)}
              loading={usersLoading}
              totalCount={totalUsers}
              page={page}
              pageSize={pageSize}
              onPageChange={setPage}
              emptyText="Aucun utilisateur ne correspond a vos criteres."
            />
          </View>
        </View>
      )}

      {/* Verification Queue tab */}
      {activeTab === "verification" && (
        <VerificationQueue
          items={verificationItems}
          loading={verificationsLoading}
          onApprove={handleApproveVerification}
          onReject={handleRejectVerification}
          onBatchApprove={handleBatchApprove}
          onBatchReject={handleBatchReject}
        />
      )}
    </ScrollView>
  );
}
