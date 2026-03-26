import type {
  ServiceCategory,
  UserRole,
  MissionStatus,
} from "./types/database";
import type { VisionLevel, TextSize, NotificationType } from "./types";

// ---------------------------------------------------------------------------
// Service categories
// ---------------------------------------------------------------------------

export interface ServiceCategoryInfo {
  id: ServiceCategory;
  label: string;
  icon: string;
}

export const SERVICE_CATEGORIES: readonly ServiceCategoryInfo[] = [
  { id: "transport", label: "Transport", icon: "car" },
  { id: "lecture", label: "Lecture", icon: "book-open" },
  { id: "loisirs", label: "Loisirs", icon: "music" },
  { id: "soutien_social", label: "Soutien social", icon: "heart" },
  { id: "sport", label: "Sport", icon: "activity" },
  {
    id: "assistance_numerique",
    label: "Assistance numerique",
    icon: "monitor",
  },
] as const;

// ---------------------------------------------------------------------------
// Vision levels
// ---------------------------------------------------------------------------

export interface VisionLevelInfo {
  value: VisionLevel;
  label: string;
}

export const VISION_LEVELS: readonly VisionLevelInfo[] = [
  { value: "normal", label: "Vision normale" },
  { value: "low", label: "Basse vision" },
  { value: "very_low", label: "Tres basse vision" },
  { value: "blind", label: "Non-voyant" },
] as const;

// ---------------------------------------------------------------------------
// Text sizes
// ---------------------------------------------------------------------------

export interface TextSizeInfo {
  value: TextSize;
  label: string;
  /** The scale factor applied to the base font size. */
  scale: number;
}

export const TEXT_SIZES: readonly TextSizeInfo[] = [
  { value: "normal", label: "Normal", scale: 1 },
  { value: "large", label: "Grand", scale: 1.3 },
  { value: "very_large", label: "Tres grand", scale: 1.6 },
] as const;

// ---------------------------------------------------------------------------
// Mission statuses
// ---------------------------------------------------------------------------

export interface MissionStatusInfo {
  value: MissionStatus;
  label: string;
}

export const MISSION_STATUSES: readonly MissionStatusInfo[] = [
  { value: "pending", label: "En attente" },
  { value: "accepted", label: "Acceptee" },
  { value: "in_progress", label: "En cours" },
  { value: "completed", label: "Terminee" },
  { value: "cancelled", label: "Annulee" },
  { value: "conflict_declined", label: "Conflit / Refusee" },
] as const;

// ---------------------------------------------------------------------------
// User roles
// ---------------------------------------------------------------------------

export interface UserRoleInfo {
  value: UserRole;
  label: string;
}

export const USER_ROLES: readonly UserRoleInfo[] = [
  { value: "malvoyant", label: "Beneficiaire (malvoyant)" },
  { value: "benevole", label: "Benevole" },
  { value: "admin", label: "Administrateur" },
] as const;

// ---------------------------------------------------------------------------
// Community charter rules
// ---------------------------------------------------------------------------

export const CHARTER_RULES: readonly string[] = [
  "Respecter la dignite et la vie privee de chaque utilisateur.",
  "Communiquer avec bienveillance et politesse en toute circonstance.",
  "Ne jamais partager les informations personnelles d'un autre utilisateur.",
  "Signaler tout comportement inapproprie ou dangereux via le systeme de signalement.",
  "Respecter les horaires convenus et prevenir en cas d'empechement.",
  "Ne demander aucune compensation financiere pour les missions d'aide.",
  "Utiliser l'application uniquement dans le cadre de l'entraide entre personnes.",
] as const;

export const CHARTER_VERSION = "1.0.0";

// ---------------------------------------------------------------------------
// Distance filter options (km)
// ---------------------------------------------------------------------------

export const DISTANCE_OPTIONS: readonly number[] = [
  5, 10, 15, 20, 30, 50,
] as const;

export const DEFAULT_DISTANCE_KM = 15;

// ---------------------------------------------------------------------------
// Notification types
// ---------------------------------------------------------------------------

export const NOTIFICATION_TYPES: readonly NotificationType[] = [
  "mission_request",
  "mission_accepted",
  "mission_started",
  "mission_completed",
  "mission_cancelled",
  "mission_reminder",
  "new_message",
  "verification_approved",
  "verification_rejected",
  "report_update",
  "system",
] as const;

// ---------------------------------------------------------------------------
// Design-system colors
// ---------------------------------------------------------------------------

export const COLORS = {
  // ---- Beneficiary (malvoyant) palette – orange / amber --------------------
  beneficiary: {
    50: "#FFF7ED",
    100: "#FFEDD5",
    200: "#FED7AA",
    300: "#FDBA74",
    400: "#FB923C",
    500: "#F97316",
    600: "#EA580C",
    700: "#C2410C",
    800: "#9A3412",
    900: "#7C2D12",
  },

  // ---- Volunteer (benevole) palette – purple / violet ----------------------
  volunteer: {
    50: "#FAF5FF",
    100: "#F3E8FF",
    200: "#E9D5FF",
    300: "#D8B4FE",
    400: "#C084FC",
    500: "#A855F7",
    600: "#9333EA",
    700: "#7E22CE",
    800: "#6B21A8",
    900: "#581C87",
  },

  // ---- Semantic colours ----------------------------------------------------
  verified: "#16A34A", // green-600
  pending: "#EAB308", // yellow-500
  destructive: "#DC2626", // red-600

  // ---- Neutrals ------------------------------------------------------------
  white: "#FFFFFF",
  black: "#000000",
  background: "#F9FAFB", // gray-50
  backgroundDark: "#111827", // gray-900
  surface: "#FFFFFF",
  surfaceDark: "#1F2937", // gray-800
  textPrimary: "#111827", // gray-900
  textPrimaryDark: "#F9FAFB", // gray-50
  textSecondary: "#6B7280", // gray-500
  textSecondaryDark: "#9CA3AF", // gray-400
  border: "#E5E7EB", // gray-200
  borderDark: "#374151", // gray-700
} as const;
