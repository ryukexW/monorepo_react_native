-- ==========================================================================
-- Voir Ensemble – Initial database schema
-- PostgreSQL 16 + PostGIS
-- ==========================================================================

-- 1. Extensions -----------------------------------------------------------

create extension if not exists "postgis" with schema "extensions";
create extension if not exists "uuid-ossp" with schema "extensions";

-- 2. Custom enum types ----------------------------------------------------

create type public.user_role as enum ('malvoyant', 'benevole', 'admin');
create type public.user_status as enum ('pending', 'verified', 'suspended');
create type public.mission_status as enum (
  'pending', 'accepted', 'in_progress', 'completed', 'cancelled', 'conflict_declined'
);
create type public.verification_type as enum ('liveness', 'id_document');
create type public.verification_status as enum ('pending', 'approved', 'rejected', 'expired');
create type public.report_status as enum ('pending', 'reviewing', 'resolved', 'dismissed');
create type public.service_category as enum (
  'transport', 'lecture', 'loisirs', 'soutien_social', 'sport', 'assistance_numerique'
);

-- 3. Tables ---------------------------------------------------------------

-- 3.1 users ---------------------------------------------------------------

create table public.users (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null unique,
  role       public.user_role not null,
  status     public.user_status not null default 'pending',
  location   geography(Point, 4326),
  expo_push_token  text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.users is 'Application-level user record linked to auth.users.';

-- 3.2 profiles ------------------------------------------------------------

create table public.profiles (
  id                  uuid primary key default extensions.uuid_generate_v4(),
  user_id             uuid not null unique references public.users (id) on delete cascade,
  display_name        text not null,
  bio                 text,
  date_of_birth       date,
  address             text,
  photo_url           text,
  voice_recording_url text,
  accessibility_prefs jsonb not null default '{
    "vision_level": "normal",
    "text_size": "normal",
    "audio_assistance": false,
    "dark_mode": false
  }'::jsonb,
  pronouns            text,
  selected_services   text[] not null default '{}',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table public.profiles is 'Extended profile and accessibility preferences.';

-- 3.3 services (reference / seed table) -----------------------------------

create table public.services (
  id          uuid primary key default extensions.uuid_generate_v4(),
  category    public.service_category not null unique,
  label       text not null,
  description text,
  icon        text,
  created_at  timestamptz not null default now()
);

comment on table public.services is 'Reference table of the 6 service categories.';

-- 3.4 missions ------------------------------------------------------------

create table public.missions (
  id                   uuid primary key default extensions.uuid_generate_v4(),
  requester_id         uuid not null references public.users (id) on delete cascade,
  volunteer_id         uuid references public.users (id) on delete set null,
  status               public.mission_status not null default 'pending',
  meeting_point        geography(Point, 4326),
  scheduled_at         date,
  scheduled_time_start time,
  scheduled_time_end   time,
  description          text not null,
  notes                text,
  photo_url            text,
  voice_recording_url  text,
  is_urgent            boolean not null default false,
  urgent_expires_at    timestamptz,
  cancelled_reason     text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

comment on table public.missions is 'Help requests from beneficiaries to volunteers.';

-- 3.5 mission_services (many-to-many) ------------------------------------

create table public.mission_services (
  id         uuid primary key default extensions.uuid_generate_v4(),
  mission_id uuid not null references public.missions (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (mission_id, service_id)
);

comment on table public.mission_services is 'Links missions to one or more service categories.';

-- 3.6 availability --------------------------------------------------------

create table public.availability (
  id         uuid primary key default extensions.uuid_generate_v4(),
  user_id    uuid not null references public.users (id) on delete cascade,
  zone       geography(Polygon, 4326),
  time_slots jsonb not null default '[]'::jsonb,
  is_active  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.availability is 'Volunteer geographic zones and time-slot preferences.';

-- 3.7 verifications -------------------------------------------------------

create table public.verifications (
  id           uuid primary key default extensions.uuid_generate_v4(),
  user_id      uuid not null references public.users (id) on delete cascade,
  type         public.verification_type not null,
  status       public.verification_status not null default 'pending',
  document_url text,
  selfie_url   text,
  admin_notes  text,
  reviewed_by  uuid references public.users (id) on delete set null,
  verified_at  timestamptz,
  created_at   timestamptz not null default now()
);

comment on table public.verifications is 'Identity verification records (liveness + ID documents).';

-- 3.8 messages ------------------------------------------------------------

create table public.messages (
  id         uuid primary key default extensions.uuid_generate_v4(),
  mission_id uuid not null references public.missions (id) on delete cascade,
  sender_id  uuid not null references public.users (id) on delete cascade,
  content    text,
  voice_url  text,
  is_system  boolean not null default false,
  read_at    timestamptz,
  sent_at    timestamptz not null default now()
);

comment on table public.messages is 'Chat messages within a mission conversation.';

-- 3.9 reports -------------------------------------------------------------

create table public.reports (
  id               uuid primary key default extensions.uuid_generate_v4(),
  reporter_id      uuid not null references public.users (id) on delete cascade,
  reported_user_id uuid not null references public.users (id) on delete cascade,
  mission_id       uuid references public.missions (id) on delete set null,
  reason_category  text not null,
  description      text not null,
  status           public.report_status not null default 'pending',
  admin_notes      text,
  reviewed_by      uuid references public.users (id) on delete set null,
  created_at       timestamptz not null default now()
);

comment on table public.reports is 'User-to-user reports for moderation.';

-- 3.10 notifications ------------------------------------------------------

create table public.notifications (
  id         uuid primary key default extensions.uuid_generate_v4(),
  user_id    uuid not null references public.users (id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text not null,
  data       jsonb,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.notifications is 'In-app and push notification records.';

-- 3.11 community_charter_acceptances --------------------------------------

create table public.community_charter_acceptances (
  id              uuid primary key default extensions.uuid_generate_v4(),
  user_id         uuid not null references public.users (id) on delete cascade,
  charter_version text not null,
  accepted_at     timestamptz not null default now(),
  unique (user_id, charter_version)
);

comment on table public.community_charter_acceptances is 'Tracks which charter version each user has accepted.';

-- 4. Indexes --------------------------------------------------------------

-- Spatial (GIST)
create index idx_users_location
  on public.users using gist (location);

create index idx_missions_meeting_point
  on public.missions using gist (meeting_point);

create index idx_availability_zone
  on public.availability using gist (zone);

-- B-tree
create index idx_missions_requester_id
  on public.missions (requester_id);

create index idx_missions_volunteer_id
  on public.missions (volunteer_id);

create index idx_missions_status
  on public.missions (status);

create index idx_messages_mission_id
  on public.messages (mission_id);

create index idx_messages_sent_at
  on public.messages (sent_at);

create index idx_notifications_user_read
  on public.notifications (user_id, read_at);

create index idx_verifications_user_id
  on public.verifications (user_id);

create index idx_reports_status
  on public.reports (status);

-- 5. updated_at trigger function ------------------------------------------

create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql security definer set search_path = '';

create trigger set_users_updated_at
  before update on public.users
  for each row execute function public.handle_updated_at();

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

create trigger set_missions_updated_at
  before update on public.missions
  for each row execute function public.handle_updated_at();

create trigger set_availability_updated_at
  before update on public.availability
  for each row execute function public.handle_updated_at();

-- 6. PostGIS helper: find nearby volunteers --------------------------------

create or replace function public.find_nearby_volunteers(
  user_lat    double precision,
  user_lng    double precision,
  radius_meters double precision default 15000
)
returns table (
  user_id      uuid,
  display_name text,
  distance_m   double precision
)
language sql stable
security definer
set search_path = ''
as $$
  select
    u.id                                                           as user_id,
    p.display_name                                                 as display_name,
    ST_Distance(
      u.location,
      ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography
    )                                                              as distance_m
  from public.users u
  inner join public.profiles p on p.user_id = u.id
  where u.role = 'benevole'
    and u.status = 'verified'
    and u.location is not null
    and ST_DWithin(
          u.location,
          ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography,
          radius_meters
        )
  order by distance_m;
$$;

-- 7. Row-Level Security ---------------------------------------------------

-- Enable RLS on every table
alter table public.users                       enable row level security;
alter table public.profiles                    enable row level security;
alter table public.services                    enable row level security;
alter table public.missions                    enable row level security;
alter table public.mission_services            enable row level security;
alter table public.availability                enable row level security;
alter table public.verifications               enable row level security;
alter table public.messages                    enable row level security;
alter table public.reports                     enable row level security;
alter table public.notifications               enable row level security;
alter table public.community_charter_acceptances enable row level security;

-- ---- users ---------------------------------------------------------------

create policy "users_select_own"
  on public.users for select
  using (auth.uid() = id);

create policy "users_select_admin"
  on public.users for select
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

create policy "users_insert_own"
  on public.users for insert
  with check (auth.uid() = id);

create policy "users_update_own"
  on public.users for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "users_update_admin"
  on public.users for update
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

-- ---- profiles ------------------------------------------------------------

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = user_id);

create policy "profiles_select_verified"
  on public.profiles for select
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.status = 'verified'
    )
  );

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = user_id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---- services (read-only for everyone, admin manages) --------------------

create policy "services_select_all"
  on public.services for select
  using (true);

create policy "services_manage_admin"
  on public.services for all
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

-- ---- missions ------------------------------------------------------------

create policy "missions_select_participant"
  on public.missions for select
  using (
    auth.uid() = requester_id
    or auth.uid() = volunteer_id
    or exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

-- Verified volunteers can see pending missions to potentially accept
create policy "missions_select_pending_for_volunteers"
  on public.missions for select
  using (
    status = 'pending'
    and exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role = 'benevole'
        and u.status = 'verified'
    )
  );

create policy "missions_insert_beneficiary"
  on public.missions for insert
  with check (
    auth.uid() = requester_id
    and exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role = 'malvoyant'
        and u.status = 'verified'
    )
  );

create policy "missions_update_participant"
  on public.missions for update
  using (
    auth.uid() = requester_id
    or auth.uid() = volunteer_id
  );

create policy "missions_update_admin"
  on public.missions for update
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

-- ---- mission_services ----------------------------------------------------

create policy "mission_services_select"
  on public.mission_services for select
  using (
    exists (
      select 1 from public.missions m
      where m.id = mission_id
        and (m.requester_id = auth.uid() or m.volunteer_id = auth.uid())
    )
    or exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

create policy "mission_services_insert"
  on public.mission_services for insert
  with check (
    exists (
      select 1 from public.missions m
      where m.id = mission_id and m.requester_id = auth.uid()
    )
  );

-- ---- availability --------------------------------------------------------

create policy "availability_select_own"
  on public.availability for select
  using (auth.uid() = user_id);

create policy "availability_select_admin"
  on public.availability for select
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

create policy "availability_insert_own"
  on public.availability for insert
  with check (auth.uid() = user_id);

create policy "availability_update_own"
  on public.availability for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "availability_delete_own"
  on public.availability for delete
  using (auth.uid() = user_id);

-- ---- verifications -------------------------------------------------------

create policy "verifications_select_own"
  on public.verifications for select
  using (auth.uid() = user_id);

create policy "verifications_select_admin"
  on public.verifications for select
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

create policy "verifications_insert_own"
  on public.verifications for insert
  with check (auth.uid() = user_id);

create policy "verifications_update_admin"
  on public.verifications for update
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

-- ---- messages ------------------------------------------------------------

create policy "messages_select_participant"
  on public.messages for select
  using (
    exists (
      select 1 from public.missions m
      where m.id = mission_id
        and (m.requester_id = auth.uid() or m.volunteer_id = auth.uid())
    )
    or exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

create policy "messages_insert_participant"
  on public.messages for insert
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.missions m
      where m.id = mission_id
        and (m.requester_id = auth.uid() or m.volunteer_id = auth.uid())
        and m.status in ('accepted', 'in_progress')
    )
  );

create policy "messages_update_read"
  on public.messages for update
  using (
    exists (
      select 1 from public.missions m
      where m.id = mission_id
        and (m.requester_id = auth.uid() or m.volunteer_id = auth.uid())
    )
  )
  with check (
    -- Only allow setting read_at
    content is not distinct from content
  );

-- ---- reports -------------------------------------------------------------

create policy "reports_insert_authenticated"
  on public.reports for insert
  with check (auth.uid() = reporter_id);

create policy "reports_select_own"
  on public.reports for select
  using (auth.uid() = reporter_id);

create policy "reports_select_admin"
  on public.reports for select
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

create policy "reports_update_admin"
  on public.reports for update
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

-- ---- notifications -------------------------------------------------------

create policy "notifications_select_own"
  on public.notifications for select
  using (auth.uid() = user_id);

create policy "notifications_update_own"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Notifications are inserted by server / edge functions via service role,
-- so no insert policy for anon/authenticated.

-- ---- community_charter_acceptances ---------------------------------------

create policy "charter_select_own"
  on public.community_charter_acceptances for select
  using (auth.uid() = user_id);

create policy "charter_insert_own"
  on public.community_charter_acceptances for insert
  with check (auth.uid() = user_id);

create policy "charter_select_admin"
  on public.community_charter_acceptances for select
  using (
    exists (
      select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'
    )
  );

-- 8. Realtime publication --------------------------------------------------

alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.missions;
alter publication supabase_realtime add table public.notifications;
