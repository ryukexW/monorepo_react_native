// ==========================================================================
// Voir Ensemble – Mission Scheduler Edge Function (Cron)
//
// Runs every 15 minutes via pg_cron or Supabase scheduled invocations.
//
// Responsibilities:
//   1. Send reminders for missions starting within 15 and 30 minutes.
//   2. Expire urgent requests that are older than 24 hours and still pending
//      (set status to 'cancelled' with reason 'expired').
// ==========================================================================

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders() },
  });
}

/**
 * Pads a number to two digits.
 */
function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

serve(async (req: Request) => {
  // Allow both POST (webhook/cron) and GET (manual trigger)
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const now = new Date();
    const todayISO = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    let reminders15 = 0;
    let reminders30 = 0;
    let expiredCount = 0;

    // ------------------------------------------------------------------
    // 1. Mission reminders (15 & 30 minutes before start)
    // ------------------------------------------------------------------

    // Fetch missions scheduled for today that are accepted or in_progress
    const { data: todayMissions, error: missionsError } = await supabase
      .from("missions")
      .select(
        "id, requester_id, volunteer_id, description, scheduled_time_start, scheduled_time_end, status",
      )
      .eq("scheduled_at", todayISO)
      .in("status", ["accepted", "in_progress"]);

    if (missionsError) {
      console.error("Error fetching today's missions:", missionsError.message);
    }

    if (todayMissions) {
      for (const mission of todayMissions) {
        if (!mission.scheduled_time_start) continue;

        const [hStr, mStr] = mission.scheduled_time_start.split(":");
        const startH = Number(hStr);
        const startM = Number(mStr);
        if (Number.isNaN(startH) || Number.isNaN(startM)) continue;

        const startMinutes = startH * 60 + startM;
        const diff = startMinutes - currentMinutes;

        // Only send reminders if mission is in the future
        if (diff <= 0) continue;

        const shouldRemind15 = diff > 0 && diff <= 15;
        const shouldRemind30 = diff > 15 && diff <= 30;

        if (!shouldRemind15 && !shouldRemind30) continue;

        const minutesLabel = shouldRemind15 ? "15" : "30";
        const participants = [mission.requester_id];
        if (mission.volunteer_id) {
          participants.push(mission.volunteer_id);
        }

        for (const userId of participants) {
          // Avoid duplicate reminders: check if one was already sent in the
          // last 20 minutes for this mission + user + reminder type.
          const twentyMinAgo = new Date(
            now.getTime() - 20 * 60 * 1000,
          ).toISOString();

          const { data: existing } = await supabase
            .from("notifications")
            .select("id")
            .eq("user_id", userId)
            .eq("type", "mission_reminder")
            .gte("created_at", twentyMinAgo)
            .contains("data", { mission_id: mission.id })
            .limit(1);

          if (existing && existing.length > 0) continue;

          await supabase.from("notifications").insert({
            user_id: userId,
            type: "mission_reminder",
            title: "Rappel de mission",
            body: `Votre mission commence dans ${minutesLabel} minutes : ${mission.description?.substring(0, 80) ?? ""}`,
            data: {
              mission_id: mission.id,
              minutes_until: minutesLabel,
            },
          });

          if (shouldRemind15) reminders15++;
          if (shouldRemind30) reminders30++;
        }
      }
    }

    // ------------------------------------------------------------------
    // 2. Expire stale urgent requests (>24h old, still pending)
    // ------------------------------------------------------------------

    const twentyFourHoursAgo = new Date(
      now.getTime() - 24 * 60 * 60 * 1000,
    ).toISOString();

    // Find urgent pending missions that have expired
    const { data: expiredMissions, error: expiredError } = await supabase
      .from("missions")
      .select("id, requester_id")
      .eq("status", "pending")
      .eq("is_urgent", true)
      .lt("created_at", twentyFourHoursAgo);

    if (expiredError) {
      console.error(
        "Error fetching expired missions:",
        expiredError.message,
      );
    }

    if (expiredMissions && expiredMissions.length > 0) {
      const expiredIds = expiredMissions.map((m) => m.id);

      const { error: updateError } = await supabase
        .from("missions")
        .update({
          status: "cancelled" as const,
          cancelled_reason: "expired",
        })
        .in("id", expiredIds);

      if (updateError) {
        console.error(
          "Error expiring missions:",
          updateError.message,
        );
      } else {
        expiredCount = expiredIds.length;

        // Notify requesters about expiration
        const notifications = expiredMissions.map((m) => ({
          user_id: m.requester_id,
          type: "mission_cancelled" as const,
          title: "Demande expiree",
          body: "Votre demande urgente n'a pas trouve de benevole disponible dans les 24 heures et a ete annulee. Vous pouvez en creer une nouvelle.",
          data: { mission_id: m.id, reason: "expired" },
        }));

        const { error: notifError } = await supabase
          .from("notifications")
          .insert(notifications);

        if (notifError) {
          console.error(
            "Error inserting expiration notifications:",
            notifError.message,
          );
        }
      }
    }

    // ------------------------------------------------------------------
    // 3. Also handle missions with explicit urgent_expires_at
    // ------------------------------------------------------------------

    const { data: expiresAtMissions, error: expiresAtError } = await supabase
      .from("missions")
      .select("id, requester_id")
      .eq("status", "pending")
      .eq("is_urgent", true)
      .not("urgent_expires_at", "is", null)
      .lt("urgent_expires_at", now.toISOString());

    if (expiresAtError) {
      console.error(
        "Error fetching expires_at missions:",
        expiresAtError.message,
      );
    }

    if (expiresAtMissions && expiresAtMissions.length > 0) {
      const ids = expiresAtMissions.map((m) => m.id);

      const { error: upErr } = await supabase
        .from("missions")
        .update({
          status: "cancelled" as const,
          cancelled_reason: "expired",
        })
        .in("id", ids);

      if (!upErr) {
        expiredCount += ids.length;

        const notifications = expiresAtMissions.map((m) => ({
          user_id: m.requester_id,
          type: "mission_cancelled" as const,
          title: "Demande expiree",
          body: "Votre demande urgente a expire et a ete annulee automatiquement.",
          data: { mission_id: m.id, reason: "expired" },
        }));

        await supabase.from("notifications").insert(notifications);
      }
    }

    // ------------------------------------------------------------------
    // Summary
    // ------------------------------------------------------------------

    const summary = {
      ok: true,
      timestamp: now.toISOString(),
      reminders_15min: reminders15,
      reminders_30min: reminders30,
      expired_urgent: expiredCount,
    };

    console.log("mission-scheduler run:", JSON.stringify(summary));

    return jsonResponse(summary);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";
    console.error("mission-scheduler error:", message);
    return jsonResponse({ error: message }, 500);
  }
});
