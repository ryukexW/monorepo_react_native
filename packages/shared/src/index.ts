// ---------------------------------------------------------------------------
// @voir-ensemble/shared – barrel export
// ---------------------------------------------------------------------------

// Types
export * from "./types";

// Validation schemas
export * from "./schemas";

// Supabase client & helpers
export {
  createSupabaseClient,
  getCurrentUser,
  getUserProfile,
  findNearbyVolunteers,
  subscribeToMissionMessages,
  subscribeToMission,
  type TypedSupabaseClient,
  type TableRow,
  type TableInsert,
  type TableUpdate,
} from "./supabase";

// Constants
export {
  SERVICE_CATEGORIES,
  VISION_LEVELS,
  TEXT_SIZES,
  MISSION_STATUSES,
  USER_ROLES,
  CHARTER_RULES,
  CHARTER_VERSION,
  DISTANCE_OPTIONS,
  DEFAULT_DISTANCE_KM,
  NOTIFICATION_TYPES,
  COLORS,
  type ServiceCategoryInfo,
  type VisionLevelInfo,
  type TextSizeInfo,
  type MissionStatusInfo,
  type UserRoleInfo,
} from "./constants";
