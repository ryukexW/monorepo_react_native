import { z } from "zod";

// ---------------------------------------------------------------------------
// Shared sub-schemas
// ---------------------------------------------------------------------------

const locationSchema = z.object({
  lat: z
    .number()
    .min(-90, "Latitude invalide")
    .max(90, "Latitude invalide"),
  lng: z
    .number()
    .min(-180, "Longitude invalide")
    .max(180, "Longitude invalide"),
});

const serviceCategoryEnum = z.enum([
  "transport",
  "lecture",
  "loisirs",
  "soutien_social",
  "sport",
  "assistance_numerique",
]);

const missionStatusEnum = z.enum([
  "pending",
  "accepted",
  "in_progress",
  "completed",
  "cancelled",
  "conflict_declined",
]);

// ---------------------------------------------------------------------------
// Create help request
// ---------------------------------------------------------------------------

export const createHelpRequestSchema = z
  .object({
    service_category: serviceCategoryEnum,
    description: z
      .string()
      .min(10, "La description doit contenir au moins 10 caracteres")
      .max(2000, "La description ne peut pas depasser 2000 caracteres")
      .trim(),
    location: locationSchema,
    scheduled_date: z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}$/,
        "La date doit etre au format YYYY-MM-DD",
      ),
    scheduled_time_start: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "L'heure de debut doit etre au format HH:mm"),
    scheduled_time_end: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "L'heure de fin doit etre au format HH:mm"),
    is_urgent: z.boolean().default(false),
    notes: z
      .string()
      .max(1000, "Les notes ne peuvent pas depasser 1000 caracteres")
      .trim()
      .nullable()
      .optional(),
    photo_url: z.string().url("URL de photo invalide").nullable().optional(),
    voice_recording_url: z
      .string()
      .url("URL d'enregistrement vocal invalide")
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      const [startH, startM] = data.scheduled_time_start
        .split(":")
        .map(Number);
      const [endH, endM] = data.scheduled_time_end.split(":").map(Number);
      if (startH === undefined || startM === undefined) return false;
      if (endH === undefined || endM === undefined) return false;
      return endH * 60 + endM > startH * 60 + startM;
    },
    {
      message: "L'heure de fin doit etre apres l'heure de debut",
      path: ["scheduled_time_end"],
    },
  );

export type CreateHelpRequestInput = z.infer<typeof createHelpRequestSchema>;

// ---------------------------------------------------------------------------
// Propose a time slot (volunteer counter-proposes)
// ---------------------------------------------------------------------------

export const proposeTimeSlotSchema = z
  .object({
    mission_id: z.string().uuid("Identifiant de mission invalide"),
    scheduled_date: z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}$/,
        "La date doit etre au format YYYY-MM-DD",
      ),
    scheduled_time_start: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "L'heure de debut doit etre au format HH:mm"),
    scheduled_time_end: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "L'heure de fin doit etre au format HH:mm"),
    message: z
      .string()
      .max(500, "Le message ne peut pas depasser 500 caracteres")
      .trim()
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      const [startH, startM] = data.scheduled_time_start
        .split(":")
        .map(Number);
      const [endH, endM] = data.scheduled_time_end.split(":").map(Number);
      if (startH === undefined || startM === undefined) return false;
      if (endH === undefined || endM === undefined) return false;
      return endH * 60 + endM > startH * 60 + startM;
    },
    {
      message: "L'heure de fin doit etre apres l'heure de debut",
      path: ["scheduled_time_end"],
    },
  );

export type ProposeTimeSlotInput = z.infer<typeof proposeTimeSlotSchema>;

// ---------------------------------------------------------------------------
// Update mission status
// ---------------------------------------------------------------------------

export const updateMissionStatusSchema = z.object({
  mission_id: z.string().uuid("Identifiant de mission invalide"),
  status: missionStatusEnum,
  cancelled_reason: z
    .string()
    .max(500, "La raison d'annulation ne peut pas depasser 500 caracteres")
    .trim()
    .nullable()
    .optional(),
});

export type UpdateMissionStatusInput = z.infer<
  typeof updateMissionStatusSchema
>;

// ---------------------------------------------------------------------------
// Feedback after mission completion
// ---------------------------------------------------------------------------

export const feedbackSchema = z.object({
  mission_id: z.string().uuid("Identifiant de mission invalide"),
  comment: z
    .string()
    .min(1, "Le commentaire est requis")
    .max(2000, "Le commentaire ne peut pas depasser 2000 caracteres")
    .trim(),
});

export type FeedbackInput = z.infer<typeof feedbackSchema>;

// ---------------------------------------------------------------------------
// Report a user
// ---------------------------------------------------------------------------

export const reportSchema = z.object({
  reported_user_id: z.string().uuid("Identifiant utilisateur invalide"),
  mission_id: z
    .string()
    .uuid("Identifiant de mission invalide")
    .nullable()
    .optional(),
  reason_category: z.enum(
    [
      "harassment",
      "inappropriate_behavior",
      "no_show",
      "fraud",
      "safety_concern",
      "other",
    ],
    { errorMap: () => ({ message: "Categorie de signalement invalide" }) },
  ),
  description: z
    .string()
    .min(10, "La description doit contenir au moins 10 caracteres")
    .max(2000, "La description ne peut pas depasser 2000 caracteres")
    .trim(),
});

export type ReportInput = z.infer<typeof reportSchema>;
