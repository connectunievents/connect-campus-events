-- Categorised sponsors, event briefs and university requests.
--
-- 1. sponsor_profiles.offerings: what a sponsor brings (music, drinks, clothing...).
--    Ids come from OFFERINGS in src/lib/taxonomy.ts. Powers search ("music" finds
--    every sponsor that provides music) and university-side sponsor discovery.
-- 2. events.needs / events.brief: answers from the quick questionnaire shown when a
--    university creates an event (what they need sponsors for, crowd size...).
-- 3. university_requests: the "For universities" page. Universities ask to join,
--    license or buy the platform; only platform owners can read them.

-- ---------- 1. Sponsor offerings ---------------------------------------------
alter table public.sponsor_profiles add column if not exists offerings text[] not null default '{}';
create index if not exists sponsor_profiles_offerings_gin on public.sponsor_profiles using gin (offerings);
create index if not exists sponsor_profiles_interests_gin on public.sponsor_profiles using gin (interests);
-- sponsor_profiles uses column-level SELECT grants, so new public columns must be granted explicitly.
grant select (offerings) on public.sponsor_profiles to anon, authenticated;

-- ---------- 2. Event needs and brief -----------------------------------------
alter table public.events add column if not exists needs text[] not null default '{}';
alter table public.events add column if not exists brief jsonb not null default '{}'::jsonb;
create index if not exists events_needs_gin on public.events using gin (needs);
create index if not exists events_category_idx on public.events (category);

-- ---------- 3. University requests ------------------------------------------
do $$ begin
  create type public.university_request_kind as enum ('partner', 'license', 'purchase', 'demo', 'other');
exception when duplicate_object then null; end $$;

create table if not exists public.university_requests (
  id                uuid primary key default gen_random_uuid(),
  kind              public.university_request_kind not null default 'partner',
  institution       text not null check (char_length(institution) between 2 and 160),
  contact_name      text not null check (char_length(contact_name) between 2 and 120),
  role_title        text check (char_length(role_title) <= 120),
  email             text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone             text check (char_length(phone) <= 40),
  website_url       text check (char_length(website_url) <= 300),
  country           text check (char_length(country) <= 80),
  student_count     text check (char_length(student_count) <= 40),
  timeline          text check (char_length(timeline) <= 40),
  interests         text[] not null default '{}',
  preferred_contact text not null default 'email' check (preferred_contact in ('email', 'phone', 'whatsapp')),
  message           text check (char_length(message) <= 4000),
  status            public.inquiry_status not null default 'new',
  owner_notes       text,
  created_at        timestamptz not null default now()
);
create index if not exists university_requests_created_idx on public.university_requests (created_at desc);

alter table public.university_requests enable row level security;
grant insert on public.university_requests to anon, authenticated;
grant select, update, delete on public.university_requests to authenticated;
grant all on public.university_requests to service_role;

drop policy if exists "anyone submits university request" on public.university_requests;
create policy "anyone submits university request" on public.university_requests for insert
  to anon, authenticated with check (status = 'new' and owner_notes is null);
drop policy if exists "owners manage university requests" on public.university_requests;
create policy "owners manage university requests" on public.university_requests for all
  to authenticated using (public.is_owner()) with check (public.is_owner());

-- ---------- Seed: give the sample sponsors sensible offerings ----------------
update public.sponsor_profiles set offerings = case industry
    when 'food'      then array['food', 'drinks', 'desserts']
    when 'tech'      then array['tech', 'prizes', 'careers', 'merch']
    when 'finance'   then array['cash', 'discounts', 'careers']
    when 'telecom'   then array['discounts', 'tech', 'media']
    when 'retail'    then array['clothing', 'merch', 'beauty']
    when 'health'    then array['fitness', 'drinks']
    when 'education' then array['careers', 'prizes']
    when 'media'     then array['media', 'music', 'photo']
    when 'auto'      then array['transport', 'activations']
    else offerings end
  where offerings = '{}';
