import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { Slot, useRouter } from "expo-router";
import { createSupabaseClient, type TypedSupabaseClient } from "@voir-ensemble/shared";
import { AdminSidebar } from "../components/AdminSidebar";

// ---------------------------------------------------------------------------
// Supabase singleton for the admin app
// ---------------------------------------------------------------------------

let _supabase: TypedSupabaseClient | null = null;

export function getAdminSupabase(): TypedSupabaseClient {
  if (!_supabase) {
    _supabase = createSupabaseClient();
  }
  return _supabase;
}

// ---------------------------------------------------------------------------
// Admin context (shared via module-level export for simplicity in web SPA)
// ---------------------------------------------------------------------------

export interface AdminUser {
  id: string;
  email: string;
  displayName: string;
}

// ---------------------------------------------------------------------------
// Layout Component
// ---------------------------------------------------------------------------

export default function AdminLayout() {
  const router = useRouter();
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingVerifications, setPendingVerifications] = useState(0);
  const [pendingReports, setPendingReports] = useState(0);

  // ---- Check admin session on mount -----------------------------------------

  useEffect(() => {
    async function checkSession() {
      try {
        const supabase = getAdminSupabase();

        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();

        if (!authUser) {
          // No session -- in production, redirect to login.
          // For now, set a fallback admin for development.
          setAdminUser({
            id: "dev-admin",
            email: "admin@voir-ensemble.fr",
            displayName: "Admin Dev",
          });
          setLoading(false);
          return;
        }

        // Verify user has admin role
        const { data: userRow } = await supabase
          .from("users")
          .select("id, email, role")
          .eq("id", authUser.id)
          .single();

        if (!userRow || userRow.role !== "admin") {
          // Not an admin, sign out
          await supabase.auth.signOut();
          setAdminUser(null);
          setLoading(false);
          return;
        }

        // Fetch profile display name
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name")
          .eq("user_id", authUser.id)
          .single();

        setAdminUser({
          id: userRow.id,
          email: userRow.email,
          displayName: profile?.display_name ?? userRow.email,
        });
      } catch {
        // Fallback for dev/offline
        setAdminUser({
          id: "dev-admin",
          email: "admin@voir-ensemble.fr",
          displayName: "Admin Dev",
        });
      } finally {
        setLoading(false);
      }
    }

    checkSession();
  }, []);

  // ---- Fetch badge counts ---------------------------------------------------

  useEffect(() => {
    async function fetchCounts() {
      try {
        const supabase = getAdminSupabase();

        const [verificationsResult, reportsResult] = await Promise.all([
          supabase
            .from("verifications")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending"),
          supabase
            .from("reports")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending"),
        ]);

        setPendingVerifications(verificationsResult.count ?? 0);
        setPendingReports(reportsResult.count ?? 0);
      } catch {
        // Non-critical, leave at 0
      }
    }

    if (adminUser) {
      fetchCounts();
      // Refresh every 30 seconds
      const interval = setInterval(fetchCounts, 30_000);
      return () => clearInterval(interval);
    }
  }, [adminUser]);

  // ---- Logout handler -------------------------------------------------------

  const handleLogout = useCallback(async () => {
    try {
      const supabase = getAdminSupabase();
      await supabase.auth.signOut();
    } catch {
      // Ignore errors
    }
    setAdminUser(null);
  }, []);

  // ---- Loading state --------------------------------------------------------

  if (loading) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center min-h-screen">
        <ActivityIndicator size="large" color="#6366F1" />
        <Text className="text-gray-500 mt-4 text-sm">Chargement de l'administration...</Text>
      </View>
    );
  }

  // ---- Main layout: sidebar + header + content ------------------------------

  return (
    <View className="flex-row min-h-screen bg-gray-50">
      {/* Sidebar (always visible on web) */}
      <AdminSidebar
        adminName={adminUser?.displayName ?? "Admin"}
        pendingVerifications={pendingVerifications}
        pendingReports={pendingReports}
        onLogout={handleLogout}
      />

      {/* Main content area */}
      <View className="flex-1 flex-col">
        {/* Top header bar */}
        <View className="bg-white border-b border-gray-200 px-6 py-4 flex-row items-center justify-between">
          <View>
            <Text className="text-lg font-semibold text-gray-900">
              Voir Ensemble - Administration
            </Text>
          </View>

          <View className="flex-row items-center gap-4">
            {/* Notification bell */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              className="relative p-2 rounded-lg hover:bg-gray-100"
            >
              <Text className="text-xl">{"\uD83D\uDD14"}</Text>
              {(pendingVerifications + pendingReports) > 0 && (
                <View className="absolute -top-0.5 -right-0.5 bg-red-500 rounded-full w-4 h-4 items-center justify-center">
                  <Text className="text-white text-[10px] font-bold">
                    {pendingVerifications + pendingReports > 9
                      ? "9+"
                      : pendingVerifications + pendingReports}
                  </Text>
                </View>
              )}
            </Pressable>

            {/* Admin avatar */}
            <View className="flex-row items-center gap-2">
              <View className="w-8 h-8 bg-indigo-500 rounded-full items-center justify-center">
                <Text className="text-white text-sm font-bold">
                  {(adminUser?.displayName ?? "A").charAt(0).toUpperCase()}
                </Text>
              </View>
              <Text className="text-sm text-gray-700 font-medium">
                {adminUser?.displayName ?? "Admin"}
              </Text>
            </View>
          </View>
        </View>

        {/* Page content (expo-router Slot) */}
        <View className="flex-1 p-6">
          <Slot />
        </View>
      </View>
    </View>
  );
}
