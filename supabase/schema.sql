-- ============================================================================
-- Ayuryoga Social Media Planner - Supabase PostgreSQL Schema & Storage Setup
-- ============================================================================
-- Run this script in your Supabase project's SQL Editor.
-- It creates all 7 required tables, indexes, triggers, RLS policies,
-- storage bucket ('ayuryoga-assets'), and default seed data.

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Helper trigger function for updated_at timestamps
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. users
-- ----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'Digital Marketing Manager',
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'Manager'), '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'Digital Marketing Manager')
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case
          when public.users.full_name = '' then excluded.full_name
          else public.users.full_name
        end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. social_platforms
-- ----------------------------------------------------------------------------
create table if not exists public.social_platforms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  color text not null default '#0C383B',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. content_calendar
-- ----------------------------------------------------------------------------
create table if not exists public.content_calendar (
  id uuid primary key default gen_random_uuid(),
  content_title text not null,
  content_type text not null check (content_type in ('Video', 'Post', 'Story')),
  platform text not null default 'Instagram',
  platforms text[] not null default array['Instagram']::text[],
  publishing_date date not null,
  publishing_time text not null default '10:00',
  status text not null default 'Planned' check (
    status in ('Idea', 'Planned', 'In Production', 'Ready for Review', 'Approved', 'Scheduled', 'Published')
  ),
  notes text not null default '',
  caption text not null default '',
  published_url text not null default '',
  library_asset_id uuid,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_content_calendar_date on public.content_calendar (publishing_date);
create index if not exists idx_content_calendar_status on public.content_calendar (status);

drop trigger if exists trg_content_calendar_updated_at on public.content_calendar;
create trigger trg_content_calendar_updated_at
  before update on public.content_calendar
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. content_tasks
-- ----------------------------------------------------------------------------
create table if not exists public.content_tasks (
  id uuid primary key default gen_random_uuid(),
  week_start_date date not null,
  template_key text,
  task_name text not null,
  content_type text not null check (content_type in ('Video', 'Post', 'Story')),
  quantity integer not null default 1 check (quantity >= 0),
  is_applicable boolean not null default true,
  assigned_person text not null default '',
  due_date date not null,
  priority text not null default 'Medium',
  status text not null default 'Pending' check (status in ('Pending', 'In Progress', 'Completed')),
  is_completed boolean not null default false,
  completed_date date,
  selected_for_publishing boolean not null default false,
  calendar_id uuid references public.content_calendar(id) on delete set null,
  notes text not null default '',
  reference_url text not null default '',
  reference_path text not null default '',
  reference_type text not null default '',
  carried_from_week date,
  sort_order integer not null default 0,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_content_tasks_week on public.content_tasks (week_start_date);
create index if not exists idx_content_tasks_due on public.content_tasks (due_date);
create unique index if not exists idx_content_tasks_week_template_uniq
  on public.content_tasks (week_start_date, template_key)
  where template_key is not null;

drop trigger if exists trg_content_tasks_updated_at on public.content_tasks;
create trigger trg_content_tasks_updated_at
  before update on public.content_tasks
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. content_library
-- ----------------------------------------------------------------------------
create table if not exists public.content_library (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null,
  media_type text not null default 'image' check (media_type in ('image', 'video')),
  file_url text not null default '',
  storage_path text not null default '',
  tags text[] not null default array[]::text[],
  availability_status text not null default 'Available' check (availability_status in ('Available', 'Used')),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_content_library_category on public.content_library (category);
create index if not exists idx_content_library_status on public.content_library (availability_status);

drop trigger if exists trg_content_library_updated_at on public.content_library;
create trigger trg_content_library_updated_at
  before update on public.content_library
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. publishing_records
-- ----------------------------------------------------------------------------
create table if not exists public.publishing_records (
  id uuid primary key default gen_random_uuid(),
  calendar_id uuid unique references public.content_calendar(id) on delete set null,
  content_title text not null,
  content_format text not null check (content_format in ('Video', 'Post', 'Story')),
  platforms text[] not null default array['Instagram']::text[],
  scheduled_date date not null,
  scheduled_time text not null default '10:00',
  publishing_status text not null default 'Scheduled' check (
    publishing_status in ('Idea', 'Planned', 'In Production', 'Ready for Review', 'Approved', 'Scheduled', 'Published')
  ),
  published_url text not null default '',
  caption text not null default '',
  notes text not null default '',
  published_at timestamptz,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_publishing_records_date on public.publishing_records (scheduled_date);
create index if not exists idx_publishing_records_status on public.publishing_records (publishing_status);

drop trigger if exists trg_publishing_records_updated_at on public.publishing_records;
create trigger trg_publishing_records_updated_at
  before update on public.publishing_records
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. weekly_targets (Global Planner Settings & Weekly Targets)
-- ----------------------------------------------------------------------------
create table if not exists public.weekly_targets (
  id uuid primary key default gen_random_uuid(),
  business_name text not null default 'Ayuryoga International',
  is_default boolean not null default false,
  week_start_date date,
  videos_target integer not null default 3 check (videos_target >= 0),
  posts_target integer not null default 2 check (posts_target >= 0),
  stories_target integer not null default 2 check (stories_target >= 0),
  content_categories jsonb not null default '[
    "Vaidyaratnam Videos",
    "Treatment Live Videos",
    "Doctor''s Talk Videos",
    "Influencer Videos",
    "Testimonial Videos",
    "AI Health Tips",
    "Health Tip Posters",
    "Festival Posters",
    "Testimonial Posters"
  ]'::jsonb,
  task_priorities jsonb not null default '["Low", "Medium", "High", "Urgent"]'::jsonb,
  default_task_templates jsonb not null default '[
    {"key": "testimonial_review_video", "task_name": "Testimonial Review Video", "content_type": "Video", "quantity": 1, "is_applicable": true, "default_day_offset": 1},
    {"key": "social_media_influencer_video", "task_name": "Social Media Influencer Video", "content_type": "Video", "quantity": 1, "is_applicable": true, "default_day_offset": 1},
    {"key": "doctors_talk_video", "task_name": "Doctor''s Talk Video", "content_type": "Video", "quantity": 1, "is_applicable": true, "default_day_offset": 2},
    {"key": "treatment_video", "task_name": "Treatment Video", "content_type": "Video", "quantity": 1, "is_applicable": true, "default_day_offset": 2},
    {"key": "ai_health_tip_video", "task_name": "AI Health Tip Video", "content_type": "Video", "quantity": 1, "is_applicable": true, "default_day_offset": 3},
    {"key": "health_tip_story", "task_name": "Health Tip Story", "content_type": "Story", "quantity": 1, "is_applicable": true, "default_day_offset": 3},
    {"key": "festival_poster", "task_name": "Festival Poster", "content_type": "Post", "quantity": 0, "is_applicable": false, "default_day_offset": 4},
    {"key": "health_tip_poster", "task_name": "Health Tip Poster", "content_type": "Post", "quantity": 1, "is_applicable": true, "default_day_offset": 4},
    {"key": "testimonial_poster", "task_name": "Testimonial Poster", "content_type": "Post", "quantity": 1, "is_applicable": true, "default_day_offset": 5}
  ]'::jsonb,
  video_rotation jsonb not null default '[
    {"week": 1, "label": "Week 1", "videos": ["Doctor''s Talk Video", "Treatment Video", "Testimonial Video"]},
    {"week": 2, "label": "Week 2", "videos": ["Influencer Video", "Vaidyaratnam Video", "Testimonial Video"]},
    {"week": 3, "label": "Week 3", "videos": ["Doctor''s Talk Video", "Treatment Video", "Testimonial Video"]},
    {"week": 4, "label": "Week 4", "videos": ["Influencer Video", "Vaidyaratnam Video", "Testimonial Video"]}
  ]'::jsonb,
  updated_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_weekly_targets_default_uniq
  on public.weekly_targets (is_default)
  where is_default = true;

drop trigger if exists trg_weekly_targets_updated_at on public.weekly_targets;
create trigger trg_weekly_targets_updated_at
  before update on public.weekly_targets
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Seed Default Platforms and Default Weekly Targets
-- ----------------------------------------------------------------------------
insert into public.social_platforms (name, slug, color, is_active, sort_order)
values
  ('Facebook', 'facebook', '#1877F2', true, 1),
  ('Instagram', 'instagram', '#E1306C', true, 2),
  ('TikTok', 'tiktok', '#111827', true, 3),
  ('YouTube', 'youtube', '#FF0000', true, 4),
  ('LinkedIn', 'linkedin', '#0A66C2', true, 5),
  ('X (Twitter)', 'x-twitter', '#1F2937', true, 6)
on conflict (slug) do nothing;

insert into public.weekly_targets (business_name, is_default, videos_target, posts_target, stories_target)
select 'Ayuryoga International', true, 3, 2, 2
where not exists (select 1 from public.weekly_targets where is_default = true);

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- Authenticated team members share workspace access for Ayuryoga International.
-- ----------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.social_platforms enable row level security;
alter table public.content_calendar enable row level security;
alter table public.content_tasks enable row level security;
alter table public.content_library enable row level security;
alter table public.publishing_records enable row level security;
alter table public.weekly_targets enable row level security;

-- users policies
drop policy if exists "Authenticated users can read users" on public.users;
create policy "Authenticated users can read users"
  on public.users for select to authenticated using (true);

drop policy if exists "Users can insert own profile" on public.users;
create policy "Users can insert own profile"
  on public.users for insert to authenticated with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.users;
create policy "Users can update own profile"
  on public.users for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- social_platforms policies
drop policy if exists "Authenticated users manage platforms" on public.social_platforms;
create policy "Authenticated users manage platforms"
  on public.social_platforms for all to authenticated using (true) with check (true);

-- content_calendar policies
drop policy if exists "Authenticated users manage calendar" on public.content_calendar;
create policy "Authenticated users manage calendar"
  on public.content_calendar for all to authenticated using (true) with check (true);

-- content_tasks policies
drop policy if exists "Authenticated users manage tasks" on public.content_tasks;
create policy "Authenticated users manage tasks"
  on public.content_tasks for all to authenticated using (true) with check (true);

-- content_library policies
drop policy if exists "Authenticated users manage library" on public.content_library;
create policy "Authenticated users manage library"
  on public.content_library for all to authenticated using (true) with check (true);

-- publishing_records policies
drop policy if exists "Authenticated users manage publishing" on public.publishing_records;
create policy "Authenticated users manage publishing"
  on public.publishing_records for all to authenticated using (true) with check (true);

-- weekly_targets policies
drop policy if exists "Authenticated users manage targets" on public.weekly_targets;
create policy "Authenticated users manage targets"
  on public.weekly_targets for all to authenticated using (true) with check (true);

-- ----------------------------------------------------------------------------
-- Supabase Storage Bucket & Policies for Images & Videos
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ayuryoga-assets',
  'ayuryoga-assets',
  true,
  104857600, -- 100 MB
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml',
    'video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'
  ]
)
on conflict (id) do nothing;

drop policy if exists "Public read ayuryoga assets" on storage.objects;
create policy "Public read ayuryoga assets"
  on storage.objects for select
  using (bucket_id = 'ayuryoga-assets');

drop policy if exists "Authenticated upload ayuryoga assets" on storage.objects;
create policy "Authenticated upload ayuryoga assets"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'ayuryoga-assets');

drop policy if exists "Authenticated update ayuryoga assets" on storage.objects;
create policy "Authenticated update ayuryoga assets"
  on storage.objects for update to authenticated
  using (bucket_id = 'ayuryoga-assets');

drop policy if exists "Authenticated delete ayuryoga assets" on storage.objects;
create policy "Authenticated delete ayuryoga assets"
  on storage.objects for delete to authenticated
  using (bucket_id = 'ayuryoga-assets');
