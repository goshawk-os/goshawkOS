import type {
  ForumTopic,
  ModerationAuditItem,
  UserProfile,
  Wallpaper,
} from '../types';

export const ROB_ADMIN: UserProfile = {
  id: 'admin-rob',
  name: 'Rob',
  username: 'rob',
  avatar: '/goshawk-favicon.png',
  role: 'admin',
  status: 'active',
  forum_post_count: 0,
  forum_signature: '',
  viewed_wallpaper_ids: [],
  age_verified: true,
  show_nsfw: false,
  theme: 'dark',
  favorites: [],
};

export const MEMBER_USER: UserProfile = {
  id: 'member-demo',
  name: 'Club Member',
  username: 'member',
  avatar: '/goshawk-favicon.png',
  role: 'member',
  status: 'active',
  forum_post_count: 0,
  forum_signature: '',
  viewed_wallpaper_ids: [],
  age_verified: true,
  show_nsfw: false,
  theme: 'dark',
  favorites: [],
};

export const DEMO_USERS: UserProfile[] = [ROB_ADMIN, MEMBER_USER];
export const INITIAL_WALLPAPERS: Wallpaper[] = [];
export const INITIAL_FORUM_TOPICS: ForumTopic[] = [];
export const PREPOPULATED_THREAD_IDS: string[] = [];
export const PREPOPULATED_SUBJECT_IDS: string[] = [];
export const INITIAL_AUDIT_LOG: ModerationAuditItem[] = [];
