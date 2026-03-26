import React, { useEffect, useState } from "react";
import { Tabs } from "expo-router";
import { AccessibilityInfo, Platform } from "react-native";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { COLORS } from "@voir-ensemble/shared";
import { useAuth } from "../_layout";

// ---------------------------------------------------------------------------
// Tab layout -- role-dependent tabs
// ---------------------------------------------------------------------------

export default function TabLayout() {
  const { user, supabase } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const role = user?.role ?? "malvoyant";
  const isBeneficiary = role === "malvoyant";
  const isVolunteer = role === "benevole";

  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch unread message count
  useEffect(() => {
    if (!user) return;

    async function fetchUnread() {
      const { count } = await supabase
        .from("messages")
        .select("*", { count: "exact", head: true })
        .neq("sender_id", user!.id)
        .is("read_at", null);
      setUnreadCount(count ?? 0);
    }

    fetchUnread();

    // Subscribe to new messages for badge updates
    const channel = supabase
      .channel("unread-messages")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        () => fetchUnread(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages" },
        () => fetchUnread(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, supabase]);

  const accentColor = isBeneficiary
    ? COLORS.beneficiary[500]
    : COLORS.volunteer[500];

  const tabBarBg = darkMode ? COLORS.backgroundDark : COLORS.white;
  const tabBarBorder = darkMode ? COLORS.borderDark : COLORS.border;
  const inactiveColor = darkMode ? COLORS.textSecondaryDark : COLORS.textSecondary;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: accentColor,
        tabBarInactiveTintColor: inactiveColor,
        tabBarStyle: {
          backgroundColor: tabBarBg,
          borderTopColor: tabBarBorder,
          borderTopWidth: 1,
          paddingBottom: Platform.OS === "ios" ? 24 : 8,
          paddingTop: 8,
          height: Platform.OS === "ios" ? 88 : 64,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
        },
        tabBarItemStyle: {
          minHeight: 44,
        },
      }}
    >
      <Tabs.Screen
        name="match"
        options={{
          title: "Accueil",
          tabBarAccessibilityLabel: "Accueil, carte et recherche",
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>🏠</Text>
          ),
        }}
      />

      {isVolunteer && (
        <Tabs.Screen
          name="tasks"
          options={{
            title: "Missions",
            tabBarAccessibilityLabel: "Mes missions en cours",
            tabBarIcon: ({ color, size }) => (
              <Text style={{ color, fontSize: size }}>📋</Text>
            ),
          }}
        />
      )}

      {/* Hide tasks tab for beneficiaries */}
      {isBeneficiary && (
        <Tabs.Screen
          name="tasks"
          options={{
            href: null, // Hide this tab
          }}
        />
      )}

      <Tabs.Screen
        name="messages"
        options={{
          title: "Messages",
          tabBarAccessibilityLabel: `Messages${unreadCount > 0 ? `, ${unreadCount} non lu${unreadCount > 1 ? "s" : ""}` : ""}`,
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: COLORS.destructive,
            color: COLORS.white,
            fontSize: 10,
            fontWeight: "700",
          },
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>💬</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          tabBarAccessibilityLabel: "Mon profil et parametres",
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>👤</Text>
          ),
        }}
      />
    </Tabs>
  );
}
