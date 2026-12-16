# Ayuryoga Social Media Planner

A clean, Notion-inspired social media management workspace for **Ayuryoga International**, built with React, TypeScript, Tailwind CSS, Lucide Icons, and Supabase (PostgreSQL + Auth + Storage).

## Features

- **Dashboard**: Monthly KPI cards, weekly content target progress (`3 Videos`, `2 Posts`, `2 Stories`), active weekly video rotation focus, current week's production checklist with quick checkboxes, interactive mini calendar, upcoming publishing schedule, and recent completed activities.
- **Monthly Calendar**: Monthly, Weekly, and List views; month navigation; type filtering (`Video`, `Post`, `Story`); click-date creation and modal editing/deletion synced with Content Publishing.
- **Weekly Tasks**: Reusable, non-duplicating weekly production checklist (9 default templates including `As applicable` handling for Festival Poster), separate tracking for production vs publishing targets, weekly progress percentage, overdue alerts, reference image/video uploads, carry-forward for incomplete tasks, and one-click scheduling into the weekly publishing plan.
- **Content Library**: Central repository across 9 Ayurvedic content categories with Supabase Storage image/video uploads, inline media preview, tags, search/filters, and `Available` / `Used` status tracking.
- **Content Publishing**: Manual multi-platform publishing tracker (`Facebook`, `Instagram`, `TikTok`, `YouTube`, `LinkedIn`, `X (Twitter)`), captions, scheduled dates/times, published URLs, and status tracking.
- **Reports**: Monthly and weekly performance summaries, platform-wise published counts, CSV export, and print-friendly layout.
- **Settings**: Business profile, default weekly publishing targets, Week 1–4 video rotation slots, default weekly task templates, content categories, priorities, and active social media platforms.

## Setup Instructions

1. **Create a Supabase Project** at https://supabase.com.
2. **Run the Database Schema**:
   Open the **SQL Editor** in your Supabase dashboard and execute `supabase/schema.sql`. This creates all 7 tables (`users`, `social_platforms`, `content_calendar`, `content_tasks`, `content_library`, `publishing_records`, `weekly_targets`), row-level security policies, triggers, and the `ayuryoga-assets` storage bucket.
3. **Configure Environment Variables**:
   Copy `.env.example` to `.env` and add your Supabase Project URL and Anon Key:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
4. **Install & Run**:
   ```bash
   npm install
   npm run dev
   ```
5. **Run Tests & Production Build**:
   ```bash
   npm test
   npm run build
   ```
