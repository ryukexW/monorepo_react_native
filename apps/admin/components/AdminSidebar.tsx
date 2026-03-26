import React from "react";
import { View, Text, Pressable, Image } from "react-native";
import { usePathname, useRouter } from "expo-router";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface NavItem {
  label: string;
  href: string;
  /** Matches path prefix for active highlight. */
  matchPrefix: string;
  /** Pending count badge (e.g. pending verifications, reports). */
  badge?: number;
}

export interface AdminSidebarProps {
  adminName: string;
  pendingVerifications: number;
  pendingReports: number;
  onLogout: () => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function AdminSidebar({
  adminName,
  pendingVerifications,
  pendingReports,
  onLogout,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const navItems: NavItem[] = [
    {
      label: "Tableau de bord",
      href: "/dashboard",
      matchPrefix: "/dashboard",
    },
    {
      label: "Utilisateurs",
      href: "/users",
      matchPrefix: "/users",
      badge: pendingVerifications > 0 ? pendingVerifications : undefined,
    },
    {
      label: "Missions",
      href: "/missions",
      matchPrefix: "/missions",
    },
    {
      label: "Services",
      href: "/services",
      matchPrefix: "/services",
    },
    {
      label: "Signalements",
      href: "/reports",
      matchPrefix: "/reports",
      badge: pendingReports > 0 ? pendingReports : undefined,
    },
  ];

  const NAV_ICONS: Record<string, string> = {
    "/dashboard": "\uD83D\uDCCA",
    "/users": "\uD83D\uDC65",
    "/missions": "\uD83D\uDCCB",
    "/services": "\u2699\uFE0F",
    "/reports": "\u26A0\uFE0F",
  };

  return (
    <View
      className="w-64 bg-gray-900 min-h-screen flex-col"
      accessibilityRole="navigation"
      accessibilityLabel="Navigation principale"
    >
      {/* Logo / Brand */}
      <View className="px-5 py-6 border-b border-gray-700">
        <Text className="text-white text-xl font-bold tracking-tight">
          Voir Ensemble
        </Text>
        <Text className="text-gray-400 text-xs mt-0.5">
          Administration
        </Text>
      </View>

      {/* Navigation items */}
      <View className="flex-1 py-4 px-3 gap-1">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(item.matchPrefix + "/");

          return (
            <Pressable
              key={item.href}
              onPress={() => router.push(item.href as never)}
              accessibilityRole="link"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: isActive }}
              accessibilityHint={`Naviguer vers ${item.label}`}
              className={`flex-row items-center px-3 py-2.5 rounded-lg ${
                isActive
                  ? "bg-indigo-600"
                  : "hover:bg-gray-800 active:bg-gray-700"
              }`}
            >
              {/* Icon placeholder */}
              <Text className="text-base mr-3" accessibilityElementsHidden>
                {NAV_ICONS[item.href] ?? "\uD83D\uDCC1"}
              </Text>

              <Text
                className={`flex-1 text-sm font-medium ${
                  isActive ? "text-white" : "text-gray-300"
                }`}
                numberOfLines={1}
              >
                {item.label}
              </Text>

              {/* Badge */}
              {item.badge != null && item.badge > 0 && (
                <View
                  className="bg-red-500 rounded-full min-w-[20px] h-5 px-1.5 items-center justify-center"
                  accessibilityLabel={`${item.badge} en attente`}
                >
                  <Text className="text-white text-xs font-bold">
                    {item.badge > 99 ? "99+" : item.badge}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* Admin info + Logout */}
      <View className="px-3 py-4 border-t border-gray-700">
        <View className="flex-row items-center px-3 mb-3">
          <View className="w-8 h-8 bg-indigo-500 rounded-full items-center justify-center mr-3">
            <Text className="text-white text-sm font-bold">
              {adminName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="text-white text-sm font-medium" numberOfLines={1}>
              {adminName}
            </Text>
            <Text className="text-gray-400 text-xs">Administrateur</Text>
          </View>
        </View>

        <Pressable
          onPress={onLogout}
          accessibilityRole="button"
          accessibilityLabel="Se deconnecter"
          className="flex-row items-center px-3 py-2.5 rounded-lg hover:bg-gray-800 active:bg-red-900/30"
        >
          <Text className="text-base mr-3" accessibilityElementsHidden>
            {"\uD83D\uDEAA"}
          </Text>
          <Text className="text-gray-400 text-sm font-medium">
            Deconnexion
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
