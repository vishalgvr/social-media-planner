import type {
  ContentStatus,
  ContentType,
  TaskTemplate,
  VideoRotationWeek,
} from '../types/planner'

export const BRAND_COLORS = {
  background: '#F7F7EF',
  primary: '#0C383B',
  secondary: '#D9E5DD',
  accent: '#B68A50',
} as const

export const CONTENT_TYPES: ContentType[] = ['Video', 'Post', 'Story']

export const CONTENT_STATUSES: ContentStatus[] = [
  'Idea',
  'Planned',
  'In Production',
  'Ready for Review',
  'Approved',
  'Scheduled',
  'Published',
]

export const DEFAULT_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent']

export const DEFAULT_LIBRARY_CATEGORIES = [
  'Vaidyaratnam Videos',
  'Treatment Live Videos',
  "Doctor's Talk Videos",
  'Influencer Videos',
  'Testimonial Videos',
  'AI Health Tips',
  'Health Tip Posters',
  'Festival Posters',
  'Testimonial Posters',
]

export const DEFAULT_PLATFORMS = [
  { name: 'Facebook', slug: 'facebook', color: '#1877F2', is_active: true, sort_order: 1 },
  { name: 'Instagram', slug: 'instagram', color: '#E1306C', is_active: true, sort_order: 2 },
  { name: 'TikTok', slug: 'tiktok', color: '#111827', is_active: true, sort_order: 3 },
  { name: 'YouTube', slug: 'youtube', color: '#FF0000', is_active: true, sort_order: 4 },
  { name: 'LinkedIn', slug: 'linkedin', color: '#0A66C2', is_active: true, sort_order: 5 },
  { name: 'X (Twitter)', slug: 'x-twitter', color: '#1F2937', is_active: true, sort_order: 6 },
]

export const DEFAULT_TASK_TEMPLATES: TaskTemplate[] = [
  {
    key: 'testimonial_review_video',
    task_name: 'Testimonial Review Video',
    content_type: 'Video',
    quantity: 1,
    is_applicable: true,
    default_day_offset: 1,
  },
  {
    key: 'social_media_influencer_video',
    task_name: 'Social Media Influencer Video',
    content_type: 'Video',
    quantity: 1,
    is_applicable: true,
    default_day_offset: 1,
  },
  {
    key: 'doctors_talk_video',
    task_name: "Doctor's Talk Video",
    content_type: 'Video',
    quantity: 1,
    is_applicable: true,
    default_day_offset: 2,
  },
  {
    key: 'treatment_video',
    task_name: 'Treatment Video',
    content_type: 'Video',
    quantity: 1,
    is_applicable: true,
    default_day_offset: 2,
  },
  {
    key: 'ai_health_tip_video',
    task_name: 'AI Health Tip Video',
    content_type: 'Video',
    quantity: 1,
    is_applicable: true,
    default_day_offset: 3,
  },
  {
    key: 'health_tip_story',
    task_name: 'Health Tip Story',
    content_type: 'Story',
    quantity: 1,
    is_applicable: true,
    default_day_offset: 3,
  },
  {
    key: 'festival_poster',
    task_name: 'Festival Poster',
    content_type: 'Post',
    quantity: 0,
    is_applicable: false,
    default_day_offset: 4,
  },
  {
    key: 'health_tip_poster',
    task_name: 'Health Tip Poster',
    content_type: 'Post',
    quantity: 1,
    is_applicable: true,
    default_day_offset: 4,
  },
  {
    key: 'testimonial_poster',
    task_name: 'Testimonial Poster',
    content_type: 'Post',
    quantity: 1,
    is_applicable: true,
    default_day_offset: 5,
  },
]

export const DEFAULT_VIDEO_ROTATION: VideoRotationWeek[] = [
  {
    week: 1,
    label: 'Week 1',
    videos: ["Doctor's Talk Video", 'Treatment Video', 'Testimonial Video'],
  },
  {
    week: 2,
    label: 'Week 2',
    videos: ['Influencer Video', 'Vaidyaratnam Video', 'Testimonial Video'],
  },
  {
    week: 3,
    label: 'Week 3',
    videos: ["Doctor's Talk Video", 'Treatment Video', 'Testimonial Video'],
  },
  {
    week: 4,
    label: 'Week 4',
    videos: ['Influencer Video', 'Vaidyaratnam Video', 'Testimonial Video'],
  },
]

export const STORAGE_BUCKET = 'ayuryoga-assets'
