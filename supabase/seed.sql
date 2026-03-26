-- ==========================================================================
-- Voir Ensemble – Development seed data
-- Run with: supabase db reset  (applies migrations then this file)
-- ==========================================================================
--
-- WARNING: This file is for LOCAL DEVELOPMENT ONLY.
-- The UUIDs below are deterministic so they can be referenced across tables.
-- In production, users are created through Supabase Auth.
-- ==========================================================================

-- Fixed UUIDs for test users
-- Admin:       a0000000-0000-0000-0000-000000000001
-- Beneficiary: b0000000-0000-0000-0000-000000000002
-- Volunteer:   c0000000-0000-0000-0000-000000000003

-- 1. Auth users (local dev only – mirrors supabase auth.users) ---------------
-- NOTE: When using `supabase db reset`, auth.users entries can be created via
-- the dashboard or supabase CLI. The inserts below work with the local DB
-- directly. Passwords are "Password1!" bcrypt-hashed.

insert into auth.users (
  id, instance_id, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  aud, role
) values
  (
    'a0000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'admin@voirensemble.dev',
    '$2a$10$PznKGSHaLxPMqffrAW/E5eHMbjhEXYqMZCpM.c1qe7bJcN.bXe.3C',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}',
    '{"name":"Admin Dev"}',
    'authenticated', 'authenticated'
  ),
  (
    'b0000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'marie@voirensemble.dev',
    '$2a$10$PznKGSHaLxPMqffrAW/E5eHMbjhEXYqMZCpM.c1qe7bJcN.bXe.3C',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}',
    '{"name":"Marie Dupont"}',
    'authenticated', 'authenticated'
  ),
  (
    'c0000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'lucas@voirensemble.dev',
    '$2a$10$PznKGSHaLxPMqffrAW/E5eHMbjhEXYqMZCpM.c1qe7bJcN.bXe.3C',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}',
    '{"name":"Lucas Martin"}',
    'authenticated', 'authenticated'
  )
on conflict (id) do nothing;

-- Identities (required by Supabase Auth)
insert into auth.identities (
  id, user_id, provider_id, provider,
  identity_data, last_sign_in_at, created_at, updated_at
) values
  (
    'a0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001',
    'admin@voirensemble.dev', 'email',
    '{"sub":"a0000000-0000-0000-0000-000000000001","email":"admin@voirensemble.dev"}',
    now(), now(), now()
  ),
  (
    'b0000000-0000-0000-0000-000000000002',
    'b0000000-0000-0000-0000-000000000002',
    'marie@voirensemble.dev', 'email',
    '{"sub":"b0000000-0000-0000-0000-000000000002","email":"marie@voirensemble.dev"}',
    now(), now(), now()
  ),
  (
    'c0000000-0000-0000-0000-000000000003',
    'c0000000-0000-0000-0000-000000000003',
    'lucas@voirensemble.dev', 'email',
    '{"sub":"c0000000-0000-0000-0000-000000000003","email":"lucas@voirensemble.dev"}',
    now(), now(), now()
  )
on conflict (id, provider) do nothing;

-- 2. Application users ----------------------------------------------------

insert into public.users (id, email, role, status, location) values
  (
    'a0000000-0000-0000-0000-000000000001',
    'admin@voirensemble.dev',
    'admin',
    'verified',
    ST_SetSRID(ST_MakePoint(2.3522, 48.8566), 4326)::geography  -- Paris
  ),
  (
    'b0000000-0000-0000-0000-000000000002',
    'marie@voirensemble.dev',
    'malvoyant',
    'verified',
    ST_SetSRID(ST_MakePoint(2.3488, 48.8534), 4326)::geography  -- Paris 5e
  ),
  (
    'c0000000-0000-0000-0000-000000000003',
    'lucas@voirensemble.dev',
    'benevole',
    'verified',
    ST_SetSRID(ST_MakePoint(2.3470, 48.8620), 4326)::geography  -- Paris 1er
  )
on conflict (id) do nothing;

-- 3. Profiles -------------------------------------------------------------

insert into public.profiles (
  user_id, display_name, bio, date_of_birth, pronouns,
  accessibility_prefs, selected_services
) values
  (
    'a0000000-0000-0000-0000-000000000001',
    'Admin Dev',
    'Compte administrateur pour le developpement local.',
    '1985-06-15',
    'il/lui',
    '{"vision_level":"normal","text_size":"normal","audio_assistance":false,"dark_mode":false}',
    '{}'
  ),
  (
    'b0000000-0000-0000-0000-000000000002',
    'Marie Dupont',
    'Passionnee de musique et de promenades en ville. J''apprecie l''aide pour la lecture et les transports.',
    '1968-03-22',
    'elle',
    '{"vision_level":"very_low","text_size":"very_large","audio_assistance":true,"dark_mode":true}',
    '{"transport","lecture","loisirs"}'
  ),
  (
    'c0000000-0000-0000-0000-000000000003',
    'Lucas Martin',
    'Etudiant en informatique, je souhaite aider les personnes malvoyantes dans leur quotidien.',
    '1999-11-08',
    'il/lui',
    '{"vision_level":"normal","text_size":"normal","audio_assistance":false,"dark_mode":false}',
    '{"transport","assistance_numerique","sport"}'
  )
on conflict (user_id) do nothing;

-- 4. Community charter acceptances ----------------------------------------

insert into public.community_charter_acceptances (user_id, charter_version) values
  ('a0000000-0000-0000-0000-000000000001', '1.0.0'),
  ('b0000000-0000-0000-0000-000000000002', '1.0.0'),
  ('c0000000-0000-0000-0000-000000000003', '1.0.0')
on conflict (user_id, charter_version) do nothing;

-- 5. Sample missions ------------------------------------------------------

-- Mission 1: Pending (Marie asks for transport help)
insert into public.missions (
  id, requester_id, status,
  meeting_point, scheduled_at, scheduled_time_start, scheduled_time_end,
  description, is_urgent
) values (
  'd0000000-0000-0000-0000-000000000001',
  'b0000000-0000-0000-0000-000000000002',
  'pending',
  ST_SetSRID(ST_MakePoint(2.3488, 48.8534), 4326)::geography,
  current_date + interval '2 days',
  '10:00', '11:30',
  'J''ai un rendez-vous medical au 15 rue Soufflot et j''aurais besoin d''aide pour m''y rendre en metro.',
  false
);

-- Link mission 1 to transport service
insert into public.mission_services (mission_id, service_id)
  select 'd0000000-0000-0000-0000-000000000001', s.id
  from public.services s where s.category = 'transport';

-- Mission 2: In progress (Lucas is helping Marie with reading)
insert into public.missions (
  id, requester_id, volunteer_id, status,
  meeting_point, scheduled_at, scheduled_time_start, scheduled_time_end,
  description, is_urgent
) values (
  'd0000000-0000-0000-0000-000000000002',
  'b0000000-0000-0000-0000-000000000002',
  'c0000000-0000-0000-0000-000000000003',
  'in_progress',
  ST_SetSRID(ST_MakePoint(2.3488, 48.8534), 4326)::geography,
  current_date,
  '14:00', '15:00',
  'J''ai recu du courrier administratif que je n''arrive pas a lire. Besoin d''aide pour le trier et le comprendre.',
  false
);

-- Link mission 2 to lecture service
insert into public.mission_services (mission_id, service_id)
  select 'd0000000-0000-0000-0000-000000000002', s.id
  from public.services s where s.category = 'lecture';

-- Mission 3: Completed mission
insert into public.missions (
  id, requester_id, volunteer_id, status,
  meeting_point, scheduled_at, scheduled_time_start, scheduled_time_end,
  description, is_urgent
) values (
  'd0000000-0000-0000-0000-000000000003',
  'b0000000-0000-0000-0000-000000000002',
  'c0000000-0000-0000-0000-000000000003',
  'completed',
  ST_SetSRID(ST_MakePoint(2.3488, 48.8534), 4326)::geography,
  current_date - interval '3 days',
  '09:00', '10:00',
  'Accompagnement pour une sortie au marche.',
  false
);

insert into public.mission_services (mission_id, service_id)
  select 'd0000000-0000-0000-0000-000000000003', s.id
  from public.services s where s.category = 'loisirs';

-- 6. Sample messages (for the in-progress mission) -------------------------

insert into public.messages (mission_id, sender_id, content, sent_at) values
  (
    'd0000000-0000-0000-0000-000000000002',
    'c0000000-0000-0000-0000-000000000003',
    'Bonjour Marie ! Je suis disponible cet apres-midi pour vous aider avec votre courrier.',
    now() - interval '2 hours'
  ),
  (
    'd0000000-0000-0000-0000-000000000002',
    'b0000000-0000-0000-0000-000000000002',
    'Merci beaucoup Lucas ! A 14h devant chez moi ?',
    now() - interval '1 hour 50 minutes'
  ),
  (
    'd0000000-0000-0000-0000-000000000002',
    'c0000000-0000-0000-0000-000000000003',
    'Parfait, a tout a l''heure !',
    now() - interval '1 hour 45 minutes'
  );

-- 7. Sample notification --------------------------------------------------

insert into public.notifications (user_id, type, title, body, data) values
  (
    'b0000000-0000-0000-0000-000000000002',
    'mission_accepted',
    'Mission acceptee',
    'Lucas Martin a accepte votre demande d''aide pour la lecture.',
    '{"mission_id": "d0000000-0000-0000-0000-000000000002"}'
  );
