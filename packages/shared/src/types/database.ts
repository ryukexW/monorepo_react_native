// ---------------------------------------------------------------------------
// Database type definitions for Voir Ensemble
// Matches the Supabase-generated shape so it can be used with the typed client
// ---------------------------------------------------------------------------

// ---- Enums ----------------------------------------------------------------

export type UserRole = "malvoyant" | "benevole" | "admin";

export type UserStatus = "pending" | "verified" | "suspended";

export type MissionStatus =
  | "pending"
  | "accepted"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "conflict_declined";

export type VerificationType = "liveness" | "id_document";

export type VerificationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "expired";

export type ReportStatus =
  | "pending"
  | "reviewing"
  | "resolved"
  | "dismissed";

export type ServiceCategory =
  | "transport"
  | "lecture"
  | "loisirs"
  | "soutien_social"
  | "sport"
  | "assistance_numerique";

// ---- Helper generic -------------------------------------------------------

/** Convenience helper – makes all fields optional except `id`. */
type Updatable<T> = Partial<T> & { id?: string };

// ---- Table row / insert / update types ------------------------------------

// -- users ------------------------------------------------------------------

export interface UsersRow {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  /** PostGIS geography stored as GeoJSON string or null */
  location: string | null;
  expo_push_token: string | null;
  created_at: string;
  updated_at: string;
}

export interface UsersInsert {
  id: string;
  email: string;
  role: UserRole;
  status?: UserStatus;
  location?: string | null;
  expo_push_token?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type UsersUpdate = Updatable<UsersInsert>;

// -- profiles ---------------------------------------------------------------

export interface AccessibilityPrefs {
  vision_level: "normal" | "low" | "very_low" | "blind";
  text_size: "normal" | "large" | "very_large";
  audio_assistance: boolean;
  dark_mode: boolean;
}

export interface ProfilesRow {
  id: string;
  user_id: string;
  display_name: string;
  bio: string | null;
  date_of_birth: string | null;
  address: string | null;
  photo_url: string | null;
  voice_recording_url: string | null;
  accessibility_prefs: AccessibilityPrefs;
  pronouns: string | null;
  selected_services: ServiceCategory[];
  created_at: string;
  updated_at: string;
}

export interface ProfilesInsert {
  id?: string;
  user_id: string;
  display_name: string;
  bio?: string | null;
  date_of_birth?: string | null;
  address?: string | null;
  photo_url?: string | null;
  voice_recording_url?: string | null;
  accessibility_prefs?: AccessibilityPrefs;
  pronouns?: string | null;
  selected_services?: ServiceCategory[];
  created_at?: string;
  updated_at?: string;
}

export type ProfilesUpdate = Updatable<ProfilesInsert>;

// -- missions ---------------------------------------------------------------

export interface MissionsRow {
  id: string;
  requester_id: string;
  volunteer_id: string | null;
  status: MissionStatus;
  /** PostGIS geography stored as GeoJSON string or null */
  meeting_point: string | null;
  scheduled_at: string | null;
  scheduled_time_start: string | null;
  scheduled_time_end: string | null;
  description: string;
  notes: string | null;
  photo_url: string | null;
  voice_recording_url: string | null;
  is_urgent: boolean;
  urgent_expires_at: string | null;
  cancelled_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface MissionsInsert {
  id?: string;
  requester_id: string;
  volunteer_id?: string | null;
  status?: MissionStatus;
  meeting_point?: string | null;
  scheduled_at?: string | null;
  scheduled_time_start?: string | null;
  scheduled_time_end?: string | null;
  description: string;
  notes?: string | null;
  photo_url?: string | null;
  voice_recording_url?: string | null;
  is_urgent?: boolean;
  urgent_expires_at?: string | null;
  cancelled_reason?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type MissionsUpdate = Updatable<MissionsInsert>;

// -- mission_services -------------------------------------------------------

export interface MissionServicesRow {
  id: string;
  mission_id: string;
  service_id: string;
  created_at: string;
}

export interface MissionServicesInsert {
  id?: string;
  mission_id: string;
  service_id: string;
  created_at?: string;
}

export type MissionServicesUpdate = Updatable<MissionServicesInsert>;

// -- availability -----------------------------------------------------------

export interface TimeSlot {
  day: number; // 0=Sunday … 6=Saturday
  start: string; // "HH:mm"
  end: string; // "HH:mm"
}

export interface AvailabilityRow {
  id: string;
  user_id: string;
  /** PostGIS geography stored as GeoJSON string or null */
  zone: string | null;
  time_slots: TimeSlot[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AvailabilityInsert {
  id?: string;
  user_id: string;
  zone?: string | null;
  time_slots?: TimeSlot[];
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export type AvailabilityUpdate = Updatable<AvailabilityInsert>;

// -- verifications ----------------------------------------------------------

export interface VerificationsRow {
  id: string;
  user_id: string;
  type: VerificationType;
  status: VerificationStatus;
  document_url: string | null;
  selfie_url: string | null;
  admin_notes: string | null;
  reviewed_by: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface VerificationsInsert {
  id?: string;
  user_id: string;
  type: VerificationType;
  status?: VerificationStatus;
  document_url?: string | null;
  selfie_url?: string | null;
  admin_notes?: string | null;
  reviewed_by?: string | null;
  verified_at?: string | null;
  created_at?: string;
}

export type VerificationsUpdate = Updatable<VerificationsInsert>;

// -- messages ---------------------------------------------------------------

export interface MessagesRow {
  id: string;
  mission_id: string;
  sender_id: string;
  content: string | null;
  voice_url: string | null;
  is_system: boolean;
  read_at: string | null;
  sent_at: string;
}

export interface MessagesInsert {
  id?: string;
  mission_id: string;
  sender_id: string;
  content?: string | null;
  voice_url?: string | null;
  is_system?: boolean;
  read_at?: string | null;
  sent_at?: string;
}

export type MessagesUpdate = Updatable<MessagesInsert>;

// -- services ---------------------------------------------------------------

export interface ServicesRow {
  id: string;
  category: ServiceCategory;
  label: string;
  description: string | null;
  icon: string | null;
  created_at: string;
}

export interface ServicesInsert {
  id?: string;
  category: ServiceCategory;
  label: string;
  description?: string | null;
  icon?: string | null;
  created_at?: string;
}

export type ServicesUpdate = Updatable<ServicesInsert>;

// -- reports ----------------------------------------------------------------

export interface ReportsRow {
  id: string;
  reporter_id: string;
  reported_user_id: string;
  mission_id: string | null;
  reason_category: string;
  description: string;
  status: ReportStatus;
  admin_notes: string | null;
  reviewed_by: string | null;
  created_at: string;
}

export interface ReportsInsert {
  id?: string;
  reporter_id: string;
  reported_user_id: string;
  mission_id?: string | null;
  reason_category: string;
  description: string;
  status?: ReportStatus;
  admin_notes?: string | null;
  reviewed_by?: string | null;
  created_at?: string;
}

export type ReportsUpdate = Updatable<ReportsInsert>;

// -- notifications ----------------------------------------------------------

export interface NotificationsRow {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
}

export interface NotificationsInsert {
  id?: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown> | null;
  read_at?: string | null;
  created_at?: string;
}

export type NotificationsUpdate = Updatable<NotificationsInsert>;

// -- community_charter_acceptances ------------------------------------------

export interface CommunityCharterAcceptancesRow {
  id: string;
  user_id: string;
  charter_version: string;
  accepted_at: string;
}

export interface CommunityCharterAcceptancesInsert {
  id?: string;
  user_id: string;
  charter_version: string;
  accepted_at?: string;
}

export type CommunityCharterAcceptancesUpdate =
  Updatable<CommunityCharterAcceptancesInsert>;

// ---- Full Database type ---------------------------------------------------

export interface Database {
  public: {
    Tables: {
      users: {
        Row: UsersRow;
        Insert: UsersInsert;
        Update: UsersUpdate;
      };
      profiles: {
        Row: ProfilesRow;
        Insert: ProfilesInsert;
        Update: ProfilesUpdate;
      };
      missions: {
        Row: MissionsRow;
        Insert: MissionsInsert;
        Update: MissionsUpdate;
      };
      mission_services: {
        Row: MissionServicesRow;
        Insert: MissionServicesInsert;
        Update: MissionServicesUpdate;
      };
      availability: {
        Row: AvailabilityRow;
        Insert: AvailabilityInsert;
        Update: AvailabilityUpdate;
      };
      verifications: {
        Row: VerificationsRow;
        Insert: VerificationsInsert;
        Update: VerificationsUpdate;
      };
      messages: {
        Row: MessagesRow;
        Insert: MessagesInsert;
        Update: MessagesUpdate;
      };
      services: {
        Row: ServicesRow;
        Insert: ServicesInsert;
        Update: ServicesUpdate;
      };
      reports: {
        Row: ReportsRow;
        Insert: ReportsInsert;
        Update: ReportsUpdate;
      };
      notifications: {
        Row: NotificationsRow;
        Insert: NotificationsInsert;
        Update: NotificationsUpdate;
      };
      community_charter_acceptances: {
        Row: CommunityCharterAcceptancesRow;
        Insert: CommunityCharterAcceptancesInsert;
        Update: CommunityCharterAcceptancesUpdate;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      user_role: UserRole;
      user_status: UserStatus;
      mission_status: MissionStatus;
      verification_type: VerificationType;
      verification_status: VerificationStatus;
      report_status: ReportStatus;
      service_category: ServiceCategory;
    };
  };
}
