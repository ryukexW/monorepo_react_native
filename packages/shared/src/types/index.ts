// Re-export every database type
export type {
  Database,
  // Enums
  UserRole,
  UserStatus,
  MissionStatus,
  VerificationType,
  VerificationStatus,
  ReportStatus,
  ServiceCategory,
  // Table rows
  UsersRow,
  UsersInsert,
  UsersUpdate,
  ProfilesRow,
  ProfilesInsert,
  ProfilesUpdate,
  AccessibilityPrefs,
  MissionsRow,
  MissionsInsert,
  MissionsUpdate,
  MissionServicesRow,
  MissionServicesInsert,
  MissionServicesUpdate,
  AvailabilityRow,
  AvailabilityInsert,
  AvailabilityUpdate,
  TimeSlot,
  VerificationsRow,
  VerificationsInsert,
  VerificationsUpdate,
  MessagesRow,
  MessagesInsert,
  MessagesUpdate,
  ServicesRow,
  ServicesInsert,
  ServicesUpdate,
  ReportsRow,
  ReportsInsert,
  ReportsUpdate,
  NotificationsRow,
  NotificationsInsert,
  NotificationsUpdate,
  CommunityCharterAcceptancesRow,
  CommunityCharterAcceptancesInsert,
  CommunityCharterAcceptancesUpdate,
} from "./database";

// ---------------------------------------------------------------------------
// Derived convenience aliases
// ---------------------------------------------------------------------------

import type {
  UsersRow,
  ProfilesRow,
  MissionsRow,
  MessagesRow,
  AvailabilityRow,
  VerificationsRow,
  ServicesRow,
  ReportsRow,
  NotificationsRow,
} from "./database";

/** Convenience alias for `UsersRow`. */
export type User = UsersRow;

/** Convenience alias for `ProfilesRow`. */
export type Profile = ProfilesRow;

/** Convenience alias for `MissionsRow`. */
export type Mission = MissionsRow;

/** Convenience alias for `MessagesRow`. */
export type Message = MessagesRow;

/** Convenience alias for `AvailabilityRow`. */
export type Availability = AvailabilityRow;

/** Convenience alias for `VerificationsRow`. */
export type Verification = VerificationsRow;

/** Convenience alias for `ServicesRow`. */
export type Service = ServicesRow;

/** Convenience alias for `ReportsRow`. */
export type Report = ReportsRow;

/** Convenience alias for `NotificationsRow`. */
export type Notification = NotificationsRow;

// ---------------------------------------------------------------------------
// Additional domain-specific type unions
// ---------------------------------------------------------------------------

/** Level of visual impairment for accessibility settings. */
export type VisionLevel = "normal" | "low" | "very_low" | "blind";

/** UI text-size preference. */
export type TextSize = "normal" | "large" | "very_large";

/** Notification channel / event types used throughout the app. */
export type NotificationType =
  | "mission_request"
  | "mission_accepted"
  | "mission_started"
  | "mission_completed"
  | "mission_cancelled"
  | "mission_reminder"
  | "new_message"
  | "verification_approved"
  | "verification_rejected"
  | "report_update"
  | "system";
