import { useCallback, useEffect, useRef, useState } from "react";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { NotificationsRow } from "@voir-ensemble/shared";
import { useSupabaseClient } from "./useAuth";

// ---------------------------------------------------------------------------
// Configure notification handler
// ---------------------------------------------------------------------------

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UseNotificationsReturn {
  /** List of notifications for the current user. */
  notifications: NotificationsRow[];
  /** Number of unread notifications. */
  unreadCount: number;
  /** Loading indicator. */
  isLoading: boolean;
  /** Error message. */
  error: string | null;

  /** Mark a single notification as read. */
  markAsRead: (notificationId: string) => Promise<void>;
  /** Mark all notifications as read. */
  markAllAsRead: () => Promise<void>;
  /** Refresh the notification list. */
  refreshNotifications: () => Promise<void>;
  /** Register for push notifications and store the Expo push token. */
  registerForPushNotifications: (userId: string) => Promise<string | null>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useNotifications(): UseNotificationsReturn {
  const client = useSupabaseClient();
  const [notifications, setNotifications] = useState<NotificationsRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // -- Computed unread count ------------------------------------------------

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  // -- Register for push notifications -------------------------------------

  const registerForPushNotifications = useCallback(
    async (userId: string): Promise<string | null> => {
      try {
        // Request permission
        const { status: existingStatus } =
          await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== "granted") {
          const { status } =
            await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== "granted") {
          setError("Permission de notification requise");
          return null;
        }

        // Get push token
        const tokenData = await Notifications.getExpoPushTokenAsync({
          projectId: process.env.EXPO_PUBLIC_PROJECT_ID ?? undefined,
        });

        const token = tokenData.data;

        // Configure Android channel
        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync("default", {
            name: "Notifications",
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: "#F97316",
          });
        }

        // Store token in database
        await client
          .from("users")
          .update({ expo_push_token: token })
          .eq("id", userId);

        return token;
      } catch (e) {
        setError(
          e instanceof Error
            ? e.message
            : "Erreur lors de l'enregistrement des notifications",
        );
        return null;
      }
    },
    [client],
  );

  // -- Fetch notifications --------------------------------------------------

  const refreshNotifications = useCallback(async () => {
    setError(null);
    setIsLoading(true);

    try {
      const {
        data: { user },
      } = await client.auth.getUser();

      if (!user) {
        setNotifications([]);
        return;
      }

      const { data, error: fetchError } = await client
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (fetchError) {
        setError(fetchError.message);
        return;
      }

      if (mountedRef.current) {
        setNotifications(data ?? []);
      }
    } catch (e) {
      if (mountedRef.current) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [client]);

  // -- Mark as read ---------------------------------------------------------

  const markAsRead = useCallback(
    async (notificationId: string) => {
      setError(null);

      const { error: updateError } = await client
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", notificationId);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      // Optimistic update
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === notificationId
            ? { ...n, read_at: new Date().toISOString() }
            : n,
        ),
      );
    },
    [client],
  );

  // -- Mark all as read -----------------------------------------------------

  const markAllAsRead = useCallback(async () => {
    setError(null);

    const {
      data: { user },
    } = await client.auth.getUser();

    if (!user) return;

    const { error: updateError } = await client
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .is("read_at", null);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) =>
        n.read_at ? n : { ...n, read_at: new Date().toISOString() },
      ),
    );
  }, [client]);

  // -- Subscribe to new notifications in real-time --------------------------

  useEffect(() => {
    let channelCleanup: (() => void) | undefined;

    const setup = async () => {
      const {
        data: { user },
      } = await client.auth.getUser();

      if (!user) return;

      const channel = client
        .channel(`notifications:${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            if (mountedRef.current) {
              const newNotification = payload.new as NotificationsRow;
              setNotifications((prev) => [newNotification, ...prev]);
            }
          },
        )
        .subscribe();

      channelCleanup = () => {
        client.removeChannel(channel);
      };
    };

    setup();

    return () => {
      channelCleanup?.();
    };
  }, [client]);

  return {
    notifications,
    unreadCount,
    isLoading,
    error,
    markAsRead,
    markAllAsRead,
    refreshNotifications,
    registerForPushNotifications,
  };
}
