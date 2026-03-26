import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { useSupabaseClient } from "./useAuth";
import type { Database } from "@voir-ensemble/shared";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type TableName = keyof Database["public"]["Tables"];

export type RealtimeEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

export interface RealtimeSubscription {
  /** Unique identifier for this subscription. */
  id: string;
  /** Unsubscribe and clean up. */
  unsubscribe: () => void;
}

export interface UseRealtimeReturn {
  /** Subscribe to changes on a table with an optional filter. */
  subscribe: <T extends TableName>(
    table: T,
    event: RealtimeEvent,
    callback: (
      payload: RealtimePostgresChangesPayload<
        Database["public"]["Tables"][T]["Row"]
      >,
    ) => void,
    filter?: string,
  ) => RealtimeSubscription;

  /** Unsubscribe a specific subscription by ID. */
  unsubscribe: (id: string) => void;

  /** Unsubscribe all active subscriptions. */
  unsubscribeAll: () => void;

  /** Whether the realtime connection is active. */
  isConnected: boolean;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useRealtime(): UseRealtimeReturn {
  const client = useSupabaseClient();
  const channelsRef = useRef<Map<string, RealtimeChannel>>(new Map());
  const [isConnected, setIsConnected] = useState(false);
  const counterRef = useRef(0);

  // Clean up all channels on unmount
  useEffect(() => {
    return () => {
      for (const channel of channelsRef.current.values()) {
        client.removeChannel(channel);
      }
      channelsRef.current.clear();
    };
  }, [client]);

  const subscribe = useCallback(
    <T extends TableName>(
      table: T,
      event: RealtimeEvent,
      callback: (
        payload: RealtimePostgresChangesPayload<
          Database["public"]["Tables"][T]["Row"]
        >,
      ) => void,
      filter?: string,
    ): RealtimeSubscription => {
      counterRef.current += 1;
      const id = `rt_${table}_${counterRef.current}`;

      const channelConfig: {
        event: string;
        schema: string;
        table: string;
        filter?: string;
      } = {
        event,
        schema: "public",
        table,
      };

      if (filter) {
        channelConfig.filter = filter;
      }

      const channel = client
        .channel(id)
        .on(
          "postgres_changes",
          channelConfig as Parameters<RealtimeChannel["on"]>[1],
          (payload) => {
            callback(
              payload as RealtimePostgresChangesPayload<
                Database["public"]["Tables"][T]["Row"]
              >,
            );
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            setIsConnected(true);
          } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
            setIsConnected(channelsRef.current.size > 1);
          }
        });

      channelsRef.current.set(id, channel);

      return {
        id,
        unsubscribe: () => {
          const ch = channelsRef.current.get(id);
          if (ch) {
            client.removeChannel(ch);
            channelsRef.current.delete(id);
            setIsConnected(channelsRef.current.size > 0);
          }
        },
      };
    },
    [client],
  );

  const unsubscribe = useCallback(
    (id: string) => {
      const channel = channelsRef.current.get(id);
      if (channel) {
        client.removeChannel(channel);
        channelsRef.current.delete(id);
        setIsConnected(channelsRef.current.size > 0);
      }
    },
    [client],
  );

  const unsubscribeAll = useCallback(() => {
    for (const channel of channelsRef.current.values()) {
      client.removeChannel(channel);
    }
    channelsRef.current.clear();
    setIsConnected(false);
  }, [client]);

  return {
    subscribe,
    unsubscribe,
    unsubscribeAll,
    isConnected,
  };
}
