// ==========================================================================
// Voir Ensemble – Identity Verification Edge Function
//
// POST /verify-identity
//   Body: { user_id, document_url, selfie_url }
//
// 1. Creates a pending verification record.
// 2. Calls the external AI Liveness Detection API.
// 3. Updates the verification record with the result.
// 4. If both liveness and ID document checks pass, promotes the user status
//    to "verified".
// ==========================================================================

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface VerifyRequest {
  user_id: string;
  document_url: string;
  selfie_url: string;
}

interface LivenessAPIResponse {
  is_live: boolean;
  confidence: number;
  id_match: boolean;
  id_confidence: number;
  errors?: string[];
}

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

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

serve(async (req: Request) => {
  // CORS pre-flight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    // Authenticate the caller via the JWT in the Authorization header
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user: authUser },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !authUser) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const body = (await req.json()) as VerifyRequest;
    const { user_id, document_url, selfie_url } = body;

    // Users can only verify themselves; admins can verify anyone
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: callerRow } = await adminClient
      .from("users")
      .select("role")
      .eq("id", authUser.id)
      .single();

    if (authUser.id !== user_id && callerRow?.role !== "admin") {
      return jsonResponse(
        { error: "Vous ne pouvez verifier que votre propre identite." },
        403,
      );
    }

    // Validate inputs
    if (!user_id || !document_url || !selfie_url) {
      return jsonResponse(
        {
          error:
            "Champs requis: user_id, document_url, selfie_url",
        },
        400,
      );
    }

    // 1. Create a pending liveness verification record
    const { data: livenessRecord, error: livenessInsertErr } =
      await adminClient
        .from("verifications")
        .insert({
          user_id,
          type: "liveness" as const,
          status: "pending" as const,
          selfie_url,
        })
        .select()
        .single();

    if (livenessInsertErr) {
      throw new Error(
        `Failed to create liveness verification: ${livenessInsertErr.message}`,
      );
    }

    // 2. Create a pending ID document verification record
    const { data: docRecord, error: docInsertErr } = await adminClient
      .from("verifications")
      .insert({
        user_id,
        type: "id_document" as const,
        status: "pending" as const,
        document_url,
      })
      .select()
      .single();

    if (docInsertErr) {
      throw new Error(
        `Failed to create document verification: ${docInsertErr.message}`,
      );
    }

    // 3. Call external AI Liveness API
    const livenessApiUrl = Deno.env.get("LIVENESS_API_URL");
    const livenessApiKey = Deno.env.get("LIVENESS_API_KEY");

    if (!livenessApiUrl || !livenessApiKey) {
      // Mark as pending for manual review if no API is configured
      console.warn(
        "LIVENESS_API_URL or LIVENESS_API_KEY not set – verification requires manual admin review.",
      );
      return jsonResponse({
        ok: true,
        status: "pending_manual_review",
        liveness_id: livenessRecord.id,
        document_id: docRecord.id,
      });
    }

    const aiResponse = await fetch(livenessApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${livenessApiKey}`,
      },
      body: JSON.stringify({
        selfie_url: selfie_url,
        document_url: document_url,
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error(`Liveness API error: ${aiResponse.status} ${errText}`);

      // Mark both verifications as pending for manual review
      await adminClient
        .from("verifications")
        .update({
          status: "pending" as const,
          admin_notes: `AI API returned ${aiResponse.status}: ${errText}`,
        })
        .in("id", [livenessRecord.id, docRecord.id]);

      return jsonResponse({
        ok: true,
        status: "pending_manual_review",
        reason: "ai_api_error",
        liveness_id: livenessRecord.id,
        document_id: docRecord.id,
      });
    }

    const aiResult = (await aiResponse.json()) as LivenessAPIResponse;

    // 4. Update verification records based on AI result
    const livenessStatus =
      aiResult.is_live && aiResult.confidence >= 0.85
        ? "approved"
        : "rejected";

    const docStatus =
      aiResult.id_match && aiResult.id_confidence >= 0.85
        ? "approved"
        : "rejected";

    const now = new Date().toISOString();

    await adminClient
      .from("verifications")
      .update({
        status: livenessStatus as "approved" | "rejected",
        admin_notes: `AI confidence: ${aiResult.confidence}. Live: ${aiResult.is_live}`,
        verified_at: livenessStatus === "approved" ? now : null,
      })
      .eq("id", livenessRecord.id);

    await adminClient
      .from("verifications")
      .update({
        status: docStatus as "approved" | "rejected",
        admin_notes: `AI confidence: ${aiResult.id_confidence}. Match: ${aiResult.id_match}`,
        verified_at: docStatus === "approved" ? now : null,
      })
      .eq("id", docRecord.id);

    // 5. If both pass, update user status to verified
    const allPassed = livenessStatus === "approved" && docStatus === "approved";

    if (allPassed) {
      await adminClient
        .from("users")
        .update({ status: "verified" as const })
        .eq("id", user_id);

      // Send a notification
      await adminClient.from("notifications").insert({
        user_id,
        type: "verification_approved",
        title: "Identite verifiee",
        body: "Votre identite a ete verifiee avec succes. Vous pouvez maintenant utiliser toutes les fonctionnalites de l'application.",
        data: {
          liveness_id: livenessRecord.id,
          document_id: docRecord.id,
        },
      });
    }

    return jsonResponse({
      ok: true,
      verified: allPassed,
      liveness: {
        id: livenessRecord.id,
        status: livenessStatus,
        confidence: aiResult.confidence,
      },
      document: {
        id: docRecord.id,
        status: docStatus,
        confidence: aiResult.id_confidence,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";
    console.error("verify-identity error:", message);
    return jsonResponse({ error: message }, 500);
  }
});
