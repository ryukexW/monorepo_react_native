import { z } from "zod";

// ---------------------------------------------------------------------------
// Auth schemas
// ---------------------------------------------------------------------------

export const registerSchema = z.object({
  name: z
    .string()
    .min(2, "Le nom doit contenir au moins 2 caracteres")
    .max(100, "Le nom ne peut pas depasser 100 caracteres")
    .trim(),
  email: z
    .string()
    .email("Adresse email invalide")
    .max(255)
    .trim()
    .toLowerCase(),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caracteres")
    .max(128, "Le mot de passe ne peut pas depasser 128 caracteres")
    .regex(
      /[A-Z]/,
      "Le mot de passe doit contenir au moins une lettre majuscule",
    )
    .regex(
      /[a-z]/,
      "Le mot de passe doit contenir au moins une lettre minuscule",
    )
    .regex(/\d/, "Le mot de passe doit contenir au moins un chiffre")
    .regex(
      /[^A-Za-z0-9]/,
      "Le mot de passe doit contenir au moins un caractere special",
    ),
  pronouns: z
    .string()
    .max(30, "Les pronoms ne peuvent pas depasser 30 caracteres")
    .trim()
    .optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .email("Adresse email invalide")
    .max(255)
    .trim()
    .toLowerCase(),
  password: z
    .string()
    .min(1, "Le mot de passe est requis")
    .max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;

// ---------------------------------------------------------------------------
// Profile schema
// ---------------------------------------------------------------------------

const serviceCategoryEnum = z.enum([
  "transport",
  "lecture",
  "loisirs",
  "soutien_social",
  "sport",
  "assistance_numerique",
]);

const visionLevelEnum = z.enum(["normal", "low", "very_low", "blind"]);

const textSizeEnum = z.enum(["normal", "large", "very_large"]);

export const profileSchema = z.object({
  display_name: z
    .string()
    .min(2, "Le nom d'affichage doit contenir au moins 2 caracteres")
    .max(80, "Le nom d'affichage ne peut pas depasser 80 caracteres")
    .trim(),
  bio: z
    .string()
    .max(500, "La biographie ne peut pas depasser 500 caracteres")
    .trim()
    .nullable()
    .optional(),
  date_of_birth: z
    .string()
    .regex(
      /^\d{4}-\d{2}-\d{2}$/,
      "La date de naissance doit etre au format YYYY-MM-DD",
    )
    .refine(
      (val) => {
        const date = new Date(val);
        const now = new Date();
        const age = now.getFullYear() - date.getFullYear();
        return age >= 16 && age <= 120;
      },
      { message: "Vous devez avoir au moins 16 ans" },
    )
    .nullable()
    .optional(),
  address: z
    .string()
    .max(300, "L'adresse ne peut pas depasser 300 caracteres")
    .trim()
    .nullable()
    .optional(),
  photo_url: z.string().url("URL de photo invalide").nullable().optional(),
  voice_recording_url: z
    .string()
    .url("URL d'enregistrement vocal invalide")
    .nullable()
    .optional(),
  vision_level: visionLevelEnum.optional(),
  text_size: textSizeEnum.optional(),
  audio_assistance: z.boolean().optional(),
  dark_mode: z.boolean().optional(),
  selected_services: z
    .array(serviceCategoryEnum)
    .max(6, "Vous ne pouvez pas selectionner plus de 6 services")
    .optional(),
});

export type ProfileInput = z.infer<typeof profileSchema>;
