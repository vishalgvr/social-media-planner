export type ContentType = 'Video' | 'Post' | 'Story'

export type ContentStatus =
  | 'Idea'
  | 'Planned'
  | 'In Production'
  | 'Ready for Review'
  | 'Approved'
  | 'Scheduled'
  | 'Published'

export type TaskStatus = 'Pending' | 'In Progress' | 'Completed'

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent' | string

export type AssetAvailability = 'Available' | 'Used'

export interface UserProfile {
  id: string
  email: string
  full_name: string
  role: string
  avatar_url: string
  created_at?: string
  updated_at?: string
}

export interface SocialPlatform {
  id: string
  name: string
  slug: string
  color: string
  is_active: boolean
  sort_order: number
  created_at?: string
}

export interface TaskTemplate {
  key: string
  task_name: string
  content_type: ContentType
  quantity: number
  is_applicable: boolean
  default_day_offset: number
}

export interface VideoRotationWeek {
  week: number
  label: string
  videos: string[]
}

export interface WeeklyTargetsConfig {
  id: string
  business_name: string
  is_default: boolean
  week_start_date: string | null
  videos_target: number
  posts_target: number
  stories_target: number
  content_categories: string[]
  task_priorities: string[]
  default_task_templates: TaskTemplate[]
  video_rotation: VideoRotationWeek[]
  updated_by?: string | null
  created_at?: string
  updated_at?: string
}

export interface ContentTask {
  id: string
  week_start_date: string
  template_key: string | null
  task_name: string
  content_type: ContentType
  quantity: number
  is_applicable: boolean
  assigned_person: string
  due_date: string
  priority: TaskPriority
  status: TaskStatus
  is_completed: boolean
  completed_date: string | null
  selected_for_publishing: boolean
  calendar_id: string | null
  notes: string
  reference_url: string
  reference_path: string
  reference_type: '' | 'image' | 'video'
  carried_from_week: string | null
  sort_order: number
  created_by?: string | null
  created_at?: string
  updated_at?: string
}

export interface CalendarItem {
  id: string
  content_title: string
  content_type: ContentType
  platform: string
  platforms: string[]
  publishing_date: string
  publishing_time: string
  status: ContentStatus
  notes: string
  caption: string
  published_url: string
  library_asset_id: string | null
  created_by?: string | null
  created_at?: string
  updated_at?: string
}

export interface LibraryAsset {
  id: string
  title: string
  description: string
  category: string
  media_type: 'image' | 'video'
  file_url: string
  storage_path: string
  tags: string[]
  availability_status: AssetAvailability
  created_by?: string | null
  created_at?: string
  updated_at?: string
}

export interface PublishingRecord {
  id: string
  calendar_id: string | null
  content_title: string
  content_format: ContentType
  platforms: string[]
  scheduled_date: string
  scheduled_time: string
  publishing_status: ContentStatus
  published_url: string
  caption: string
  notes: string
  published_at: string | null
  created_by?: string | null
  created_at?: string
  updated_at?: string
}
