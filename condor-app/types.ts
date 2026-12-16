export type AppSource =
  | 'flatpak'
  | 'pacman'
  | 'aur'
  | 'appimage'
  | 'portable'
  | 'windows'
  | 'desktop'
  | 'goshawk'
  | 'system';

export type ThumbMotif =
  | 'chat'
  | 'media'
  | 'gaming'
  | 'creative'
  | 'code'
  | 'browser'
  | 'office'
  | 'system'
  | 'utility';

export type AppCategory =
  | 'All'
  | 'Gaming'
  | 'Creative'
  | 'Internet'
  | 'Media'
  | 'Productivity'
  | 'Developer'
  | 'Utilities';

export type NavSection = 'discover' | 'windows' | 'installed' | 'drop' | 'updates';

export type WindowsCompatRating = 'Platinum' | 'Gold' | 'Silver' | 'Community';

export interface WindowsStoreApp {
  id: string;
  winget_id: string;
  name: string;
  developer: string;
  summary: string;
  description: string;
  category: Exclude<AppCategory, 'All'>;
  source: 'windows';
  source_repo: string;
  compat_rating: WindowsCompatRating;
  compat_notes: string;
  runtimes: string[];
  recommend_isolated: boolean;
  arch: 'win64' | 'win32';
  silent_supported: boolean;
  version: string;
  size_hint: string;
  accent: string;
  thumb_motif: ThumbMotif;
  featured: boolean;
  installed: boolean;
  installed_slug: string | null;
  desktop_id: string;
  desktop_path: string;
}

export interface CatalogApp {
  id: string;
  name: string;
  summary: string;
  description: string;
  category: Exclude<AppCategory, 'All'>;
  source: AppSource;
  repo?: string;
  package_id: string;
  alt_pacman?: string;
  icon_name?: string;
  accent: string;
  thumb_motif: ThumbMotif;
  size_hint: string;
  developer: string;
  featured?: boolean;
  installed: boolean;
  installed_source: AppSource | null;
  installed_package: string | null;
  version: string;
  icon_url: string | null;
  thumb_url: string | null;
}

export interface InstalledApp {
  id: string;
  name: string;
  summary: string;
  category: Exclude<AppCategory, 'All'>;
  source: AppSource;
  package_id: string;
  desktop_id: string;
  desktop_path: string;
  exec: string;
  version: string;
  size_bytes: number;
  size_label: string;
  removable: boolean;
  protected: boolean;
  accent: string;
  thumb_motif: ThumbMotif;
  icon_url: string | null;
  thumb_url: string | null;
}

export interface NativeWindowsMatch {
  name: string;
  package_id: string;
  source: 'flatpak' | 'pacman';
  note: string;
}

export interface DroppedFileInfo {
  path: string;
  filename: string;
  size_bytes: number;
  size_label: string;
  kind:
    | 'appimage'
    | 'arch-pkg'
    | 'flatpak-file'
    | 'windows-installer'
    | 'goshawk-update'
    | 'portable-archive'
    | 'desktop-file'
    | 'unsupported';
  goshawk_component?: string;
  format_label: string;
  suggested_name: string;
  action_label: string;
  description: string;
  native_match: NativeWindowsMatch | null;
}

export type GoshawkUpdateChannel = 'dev' | 'preview' | 'live' | 'custom';

export interface GoshawkUpdatePreset {
  id: Exclude<GoshawkUpdateChannel, 'custom'>;
  label: string;
  url: string;
  description: string;
}

export interface GoshawkUpdateConfig {
  channel: GoshawkUpdateChannel;
  custom_url: string;
  active_url: string;
  active_label: string;
  presets: GoshawkUpdatePreset[];
}

export interface GoshawkUpdateStatus {
  state: 'ok' | 'auth_required' | 'not_deployed' | 'unreachable';
  channel: GoshawkUpdateChannel;
  configured_url: string;
  effective_url: string;
  channel_label: string;
  message: string;
  os_version?: string;
  checked_at?: number;
}

export interface UpdateItem {
  id: string;
  component_id?: string;
  name: string;
  summary?: string;
  source: 'pacman' | 'flatpak' | 'goshawk';
  current_version: string;
  new_version: string;
  size_label?: string;
  channel_label?: string;
  kind?: 'system' | 'app';
}

export interface UpdatesBundleResponse {
  updates: UpdateItem[];
  goshawk_status?: GoshawkUpdateStatus;
  goshawk_config?: GoshawkUpdateConfig;
}

export interface CondorJob {
  id: string;
  kind: 'install' | 'uninstall' | 'drop-install' | 'update';
  title: string;
  target_id: string;
  status: 'running' | 'completed' | 'failed';
  message: string;
  logs: string[];
  created_at: number;
  finished_at: number | null;
}

export interface BackendHealth {
  ok: boolean;
  app: string;
  version: string;
  pid: number;
  has_flatpak: boolean;
  has_pacman: boolean;
  has_aur_helper: boolean;
  has_native_picker: boolean;
  has_winexec?: boolean;
}
