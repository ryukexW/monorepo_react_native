import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types/database";

// ---------------------------------------------------------------------------
// Typed Supabase client factory
// ---------------------------------------------------------------------------

export type TypedSupabaseClient = SupabaseClient<Database>;

/**
 * Creates a fully typed Supabase client for the Voir Ensemble database.
 *
 * By default it reads the standard Expo public env vars. You can override
 * both URL and key for server-side or testing contexts.
 */
export function createSupabaseClient(
  options?: {
    supabaseUrl?: string;
    supabaseAnonKey?: string;
    /** Pass a custom `Authorization` header value (e.g. service-role key). */
    globalHeaders?: Record<string, string>;
  },
): TypedSupabaseClient {
  const url =
    options?.supabaseUrl ??
    // eslint-disable-next-line no-restricted-globals
    (typeof process !== "undefined"
      ? process.env.EXPO_PUBLIC_SUPABASE_URL
      : undefined) ??
    "";

  const anonKey =
    options?.supabaseAnonKey ??
    (typeof process !== "undefined"
      ? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
      : undefined) ??
    "";

  if (!url || !anonKey) {
    throw new Error(
      "Missing Supabase configuration. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY environment variables.",
    );
  }

  return createClient<Database>(url, anonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false, // Expo does not use URL-based auth
    },
    global: {
      headers: options?.globalHeaders ?? {},
    },
  });
}

// ---------------------------------------------------------------------------
// Type-safe query helpers
// ---------------------------------------------------------------------------

/** Shorthand for the `from()` return type of a specific table. */
export type TableQuery<T extends keyof Database["public"]["Tables"]> =
  ReturnType<TypedSupabaseClient["from"]> extends infer Q
    ? Q
    : never;

/**
 * Extracts the Row type for a given table name.
 *
 * @example
 *   type MissionRow = TableRow<"missions">;
 */
export type TableRow<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/**
 * Extracts the Insert type for a given table name.
 */
export type TableInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];

/**
 * Extracts the Update type for a given table name.
 */
export type TableUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];

// ---------------------------------------------------------------------------
// Common operation helpers
// ---------------------------------------------------------------------------

/**
 * Fetch the current authenticated user's row from the `users` table.
 * Returns `null` when not authenticated or user row not found.
 */
export async function getCurrentUser(client: TypedSupabaseClient) {
  const {
    data: { user: authUser },
  } = await client.auth.getUser();

  if (!authUser) return null;

  const { data, error } = await client
    .from("users")
    .select("*")
    .eq("id", authUser.id)
    .single();

  if (error) return null;
  return data;
}

/**
 * Fetch a user's profile along with the parent user row.
 */
export async function getUserProfile(
  client: TypedSupabaseClient,
  userId: string,
) {
  const { data, error } = await client
    .from("profiles")
    .select("*, users(*)")
    .eq("user_id", userId)
    .single();

  if (error) throw error;
  return data;
}

/**
 * Find nearby available volunteers within a given radius (meters).
 *
 * Uses PostGIS `ST_DWithin` via an RPC call — requires the
 * `find_nearby_volunteers` database function to exist.
 */
export async function findNearbyVolunteers(
  client: TypedSupabaseClient,
  lat: number,
  lng: number,
  radiusMeters: number,
) {
  const { data, error } = await client.rpc("find_nearby_volunteers", {
    user_lat: lat,
    user_lng: lng,
    radius_meters: radiusMeters,
  });

  if (error) throw error;
  return data;
}

/**
 * Subscribe to real-time messages for a given mission.
 */
export function subscribeToMissionMessages(
  client: TypedSupabaseClient,
  missionId: string,
  onMessage: (
    payload: Database["public"]["Tables"]["messages"]["Row"],
  ) => void,
) {
  return client
    .channel(`mission-messages:${missionId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `mission_id=eq.${missionId}`,
      },
      (payload) => {
        onMessage(
          payload.new as Database["public"]["Tables"]["messages"]["Row"],
        );
      },
    )
    .subscribe();
}

/**
 * Subscribe to real-time updates on a specific mission row.
 */
export function subscribeToMission(
  client: TypedSupabaseClient,
  missionId: string,
  onUpdate: (
    payload: Database["public"]["Tables"]["missions"]["Row"],
  ) => void,
) {
  return client
    .channel(`mission:${missionId}`)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "missions",
        filter: `id=eq.${missionId}`,
      },
      (payload) => {
        onUpdate(
          payload.new as Database["public"]["Tables"]["missions"]["Row"],
        );
      },
    )
    .subscribe();
}
