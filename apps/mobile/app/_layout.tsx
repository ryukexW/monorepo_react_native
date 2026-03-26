import React, { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, useColorScheme } from "react-native";
import { Slot, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as Font from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { AccessibilityProvider } from "@voir-ensemble/ui/AccessibilityProvider";
import {
  createSupabaseClient,
  type TypedSupabaseClient,
} from "@voir-ensemble/shared";
import type { UsersRow } from "@voir-ensemble/shared";

import "../global.css";

// ---------------------------------------------------------------------------
// Prevent auto-hide so we control splash manually
// ---------------------------------------------------------------------------
SplashScreen.preventAutoHideAsync();

// ---------------------------------------------------------------------------
// Supabase context
// ---------------------------------------------------------------------------

interface AuthContextValue {
  supabase: TypedSupabaseClient;
  user: UsersRow | null;
  profile: Record<string, unknown> | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within the root layout AuthContext.");
  }
  return ctx;
}

// ---------------------------------------------------------------------------
// Auth provider
// ---------------------------------------------------------------------------

function AuthProvider({ children }: { children: React.ReactNode }) {
  const [supabase] = useState(() => createSupabaseClient());
  const [user, setUser] = useState<UsersRow | null>(null);
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      if (!authUser) {
        setUser(null);
        setProfile(null);
        return;
      }
      const { data: userData } = await supabase
        .from("users")
        .select("*")
        .eq("id", authUser.id)
        .single();
      setUser(userData ?? null);

      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", authUser.id)
        .single();
      setProfile(profileData as Record<string, unknown> | null);
    } catch {
      setUser(null);
      setProfile(null);
    }
  }, [supabase]);

  useEffect(() => {
    refreshUser().finally(() => setIsLoading(false));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        await refreshUser();
      } else {
        setUser(null);
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [supabase, refreshUser]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }, [supabase]);

  const value = React.useMemo(
    () => ({ supabase, user, profile, isLoading, signOut, refreshUser }),
    [supabase, user, profile, isLoading, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ---------------------------------------------------------------------------
// Route guard
// ---------------------------------------------------------------------------

function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === "(auth)";

    if (!user && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (user && inAuthGroup) {
      if (user.status === "pending") {
        router.replace("/(auth)/pending");
      } else {
        router.replace("/(tabs)/match");
      }
    }
  }, [user, isLoading, segments, router]);

  return <>{children}</>;
}

// ---------------------------------------------------------------------------
// Root layout
// ---------------------------------------------------------------------------

export default function RootLayout() {
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const colorScheme = useColorScheme();

  useEffect(() => {
    async function loadFonts() {
      try {
        await Font.loadAsync({
          "Inter-Regular": require("../assets/fonts/Inter-Regular.ttf"),
          "Inter-Medium": require("../assets/fonts/Inter-Medium.ttf"),
          "Inter-SemiBold": require("../assets/fonts/Inter-SemiBold.ttf"),
          "Inter-Bold": require("../assets/fonts/Inter-Bold.ttf"),
        });
      } catch {
        // Fonts failed to load; continue with system fonts
      } finally {
        setFontsLoaded(true);
      }
    }
    loadFonts();
  }, []);

  const onLayoutReady = useCallback(async () => {
    if (fontsLoaded) {
      await SplashScreen.hideAsync();
      AccessibilityInfo.announceForAccessibility(
        "Voir Ensemble est pret. Bienvenue.",
      );
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView
      style={{ flex: 1 }}
      onLayout={onLayoutReady}
      accessible={false}
    >
      <SafeAreaProvider>
        <AccessibilityProvider>
          <AuthProvider>
            <RouteGuard>
              <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
              <Slot />
            </RouteGuard>
          </AuthProvider>
        </AccessibilityProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
