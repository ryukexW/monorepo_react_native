// ==========================================================================
// Voir Ensemble – Push Notification Edge Function
//
// Triggered by a database webhook when a new row is inserted into the
// `notifications` table. Looks up the target user's Expo push token and
// delivers the notification via the Expo Push API (no Firebase needed).
// ==========================================================================

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface WebhookPayload {
  type: "INSERT";
  table: "notifications";
  schema: "public";
  record: {
    id: string;
    user_id: string;
    type: string;
    title: string;
    body: string;
    data: Record<string, unknown> | null;
    read_at: string | null;
    created_at: string;
  };
  old_record: null;
}

interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound: "default";
  priority: "high";
  channelId: "default";
}

interface ExpoPushTicket {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    const payload = (await req.json()) as WebhookPayload;
    const notification = payload.record;

    if (!notification?.user_id) {
      return new Response(
        JSON.stringify({ error: "Missing user_id in payload" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Supabase admin client to look up user's Expo push token
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: user, error: userError } = await supabase
      .from("users")
      .select("expo_push_token")
      .eq("id", notification.user_id)
      .single();

    if (userError || !user?.expo_push_token) {
      console.warn(
        `No Expo push token for user ${notification.user_id}:`,
        userError?.message ?? "token is null",
      );
      return new Response(
        JSON.stringify({ ok: false, reason: "no_push_token" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    // Validate Expo push token format
    if (!user.expo_push_token.startsWith("ExponentPushToken[")) {
      console.warn(
        `Invalid Expo push token format for user ${notification.user_id}`,
      );
      return new Response(
        JSON.stringify({ ok: false, reason: "invalid_token_format" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    // Build Expo push message
    const message: ExpoPushMessage = {
      to: user.expo_push_token,
      title: notification.title,
      body: notification.body,
      data: {
        notification_id: notification.id,
        type: notification.type,
        ...(notification.data ?? {}),
      },
      sound: "default",
      priority: "high",
      channelId: "default",
    };

    // Send via Expo Push API
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };

    // Optional: use Expo access token for higher rate limits
    const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN");
    if (expoAccessToken) {
      headers["Authorization"] = `Bearer ${expoAccessToken}`;
    }

    const expoResponse = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers,
      body: JSON.stringify(message),
    });

    if (!expoResponse.ok) {
      const errorText = await expoResponse.text();
      throw new Error(
        `Expo Push API error: ${expoResponse.status} ${errorText}`,
      );
    }

    const ticket = (await expoResponse.json()) as { data: ExpoPushTicket };

    if (ticket.data.status === "error") {
      const errorType = ticket.data.details?.error;

      // Handle invalid/stale tokens
      if (
        errorType === "DeviceNotRegistered" ||
        errorType === "InvalidCredentials"
      ) {
        console.warn(
          `Stale Expo push token for user ${notification.user_id}, clearing.`,
        );
        await supabase
          .from("users")
          .update({ expo_push_token: null })
          .eq("id", notification.user_id);
      }

      throw new Error(
        `Expo push error: ${ticket.data.message} (${errorType})`,
      );
    }

    console.log(
      `Push sent to user ${notification.user_id}: ${ticket.data.id}`,
    );

    return new Response(
      JSON.stringify({ ok: true, ticket_id: ticket.data.id }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";
    console.error("push-notification error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
