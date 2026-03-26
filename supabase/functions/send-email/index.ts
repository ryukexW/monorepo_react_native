// ==========================================================================
// Voir Ensemble – Transactional Email Edge Function
//
// POST /send-email
//   Body: { type, to, data }
//
// Sends emails via the Brevo (formerly Sendinblue) SMTP API.
// Supported types:
//   - welcome
//   - verification_approved
//   - verification_rejected
//   - mission_reminder
//   - mission_completed
// ==========================================================================

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type EmailType =
  | "welcome"
  | "verification_approved"
  | "verification_rejected"
  | "mission_reminder"
  | "mission_completed";

interface SendEmailRequest {
  type: EmailType;
  to: string;
  data: Record<string, string>;
}

interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

// ---------------------------------------------------------------------------
// Template builder
// ---------------------------------------------------------------------------

function buildTemplate(
  type: EmailType,
  data: Record<string, string>,
): EmailTemplate {
  const appName = "Voir Ensemble";
  const name = data["name"] ?? "Utilisateur";

  switch (type) {
    case "welcome":
      return {
        subject: `Bienvenue sur ${appName} !`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
            <h1 style="color: #111827;">Bienvenue, ${name} !</h1>
            <p>Merci de rejoindre <strong>${appName}</strong>, la plateforme d'entraide entre personnes malvoyantes et benevoles.</p>
            <p>Votre compte est en cours de verification. Vous recevrez une notification des que celui-ci sera active.</p>
            <p>En attendant, n'hesitez pas a completer votre profil et a accepter la charte communautaire.</p>
            <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 24px 0;" />
            <p style="color: #6B7280; font-size: 14px;">L'equipe ${appName}</p>
          </div>
        `,
        text: `Bienvenue, ${name} !\n\nMerci de rejoindre ${appName}. Votre compte est en cours de verification.\n\nL'equipe ${appName}`,
      };

    case "verification_approved":
      return {
        subject: `${appName} – Votre identite a ete verifiee`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
            <h1 style="color: #16A34A;">Identite verifiee</h1>
            <p>Bonjour ${name},</p>
            <p>Votre identite a ete verifiee avec succes. Vous pouvez desormais acceder a toutes les fonctionnalites de l'application.</p>
            <p>Merci de votre confiance et bienvenue dans la communaute !</p>
            <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 24px 0;" />
            <p style="color: #6B7280; font-size: 14px;">L'equipe ${appName}</p>
          </div>
        `,
        text: `Bonjour ${name},\n\nVotre identite a ete verifiee avec succes.\n\nL'equipe ${appName}`,
      };

    case "verification_rejected":
      return {
        subject: `${appName} – Verification d'identite non concluante`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
            <h1 style="color: #DC2626;">Verification non concluante</h1>
            <p>Bonjour ${name},</p>
            <p>Nous n'avons malheureusement pas pu verifier votre identite.</p>
            <p><strong>Raison :</strong> ${data["reason"] ?? "Les documents fournis ne correspondent pas ou la qualite d'image est insuffisante."}</p>
            <p>Vous pouvez soumettre de nouveaux documents depuis l'application.</p>
            <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 24px 0;" />
            <p style="color: #6B7280; font-size: 14px;">L'equipe ${appName}</p>
          </div>
        `,
        text: `Bonjour ${name},\n\nNous n'avons pas pu verifier votre identite. Raison : ${data["reason"] ?? "Documents non conformes."}\n\nL'equipe ${appName}`,
      };

    case "mission_reminder":
      return {
        subject: `${appName} – Rappel de mission`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
            <h1 style="color: #111827;">Rappel de mission</h1>
            <p>Bonjour ${name},</p>
            <p>Votre mission est prevue dans <strong>${data["minutes_until"] ?? "30"} minutes</strong>.</p>
            <p><strong>Description :</strong> ${data["description"] ?? ""}</p>
            <p><strong>Horaire :</strong> ${data["time_start"] ?? ""} – ${data["time_end"] ?? ""}</p>
            <p>Ouvrez l'application pour plus de details et pour contacter votre partenaire.</p>
            <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 24px 0;" />
            <p style="color: #6B7280; font-size: 14px;">L'equipe ${appName}</p>
          </div>
        `,
        text: `Bonjour ${name},\n\nVotre mission est prevue dans ${data["minutes_until"] ?? "30"} minutes.\n\nDescription : ${data["description"] ?? ""}\nHoraire : ${data["time_start"] ?? ""} – ${data["time_end"] ?? ""}\n\nL'equipe ${appName}`,
      };

    case "mission_completed":
      return {
        subject: `${appName} – Mission terminee`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
            <h1 style="color: #16A34A;">Mission terminee</h1>
            <p>Bonjour ${name},</p>
            <p>La mission <strong>${data["description"] ?? ""}</strong> a ete marquee comme terminee.</p>
            <p>N'hesitez pas a laisser un retour d'experience dans l'application. Votre avis nous aide a ameliorer le service !</p>
            <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 24px 0;" />
            <p style="color: #6B7280; font-size: 14px;">L'equipe ${appName}</p>
          </div>
        `,
        text: `Bonjour ${name},\n\nLa mission "${data["description"] ?? ""}" a ete marquee comme terminee.\n\nL'equipe ${appName}`,
      };

    default: {
      const _exhaustive: never = type;
      throw new Error(`Unknown email type: ${_exhaustive}`);
    }
  }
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
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const brevoApiKey = Deno.env.get("BREVO_API_KEY");
    const fromEmail =
      Deno.env.get("BREVO_FROM_EMAIL") ?? "noreply@voir-ensemble.fr";
    const fromName = Deno.env.get("BREVO_FROM_NAME") ?? "Voir Ensemble";

    if (!brevoApiKey) {
      throw new Error("BREVO_API_KEY is not configured");
    }

    const body = (await req.json()) as SendEmailRequest;
    const { type, to, data } = body;

    if (!type || !to) {
      return jsonResponse({ error: "Champs requis : type, to" }, 400);
    }

    const validTypes: EmailType[] = [
      "welcome",
      "verification_approved",
      "verification_rejected",
      "mission_reminder",
      "mission_completed",
    ];
    if (!validTypes.includes(type)) {
      return jsonResponse(
        { error: `Type invalide. Types acceptes : ${validTypes.join(", ")}` },
        400,
      );
    }

    const template = buildTemplate(type, data ?? {});

    // Send via Brevo Transactional Email API v3
    const brevoResponse = await fetch(
      "https://api.brevo.com/v3/smtp/email",
      {
        method: "POST",
        headers: {
          "api-key": brevoApiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          sender: { email: fromEmail, name: fromName },
          to: [{ email: to }],
          subject: template.subject,
          htmlContent: template.html,
          textContent: template.text,
        }),
      },
    );

    if (!brevoResponse.ok) {
      const errBody = await brevoResponse.text();
      console.error(`Brevo error: ${brevoResponse.status} ${errBody}`);
      throw new Error(
        `Brevo returned ${brevoResponse.status}: ${errBody}`,
      );
    }

    const result = await brevoResponse.json();
    console.log(`Email sent via Brevo: type=${type}, to=${to}, messageId=${result.messageId}`);

    return jsonResponse({ ok: true, type, to, messageId: result.messageId });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";
    console.error("send-email error:", message);
    return jsonResponse({ error: message }, 500);
  }
});
