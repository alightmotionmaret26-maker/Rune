export type ThemeId = 'terang' | 'gelap' | 'biru' | 'glass';

export type FontSizeId = 'kecil' | 'sedang' | 'besar';

export type ResponseLengthId = 'pendek' | 'sedang' | 'panjang';

export type WallpaperPresetId =
  | 'default'
  | 'library'
  | 'dusk'
  | 'slate'
  | 'forest'
  | 'ocean';

export interface AppSettings {
  theme: ThemeId;
  fontSize: FontSizeId;
  folderName: string | null;
  lastSavedAt: string | null;
}

export interface UserProfile {
  name: string;
  avatar: string;
  description: string;
}

export interface ApiProfile {
  id: string;
  name: string;
  baseUrl: string;
  model: string;
  hasKey: boolean;
}

export interface Character {
  id: string;
  name: string;
  avatar: string;
  traits: string;
  backstory: string;
  greeting: string;
  apiProfileId: string;
  wallpaper: string;
  responseLength: ResponseLengthId;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  versions: string[];
  activeVersion: number;
  timestamp: string;
  edited?: boolean;
}

export interface CharacterMemory {
  summary: string;
  updatedAt: string | null;
  lastSummarizedCount: number;
}

export interface RuneExportBundle {
  format: 'rune-backup-v1';
  exportedAt: string;
  'pengaturan.json': AppSettings & { apiProfiles: ApiProfile[] };
  'profil.json': UserProfile;
  karakter: Record<
    string,
    {
      'karakter.json': Character;
      'chat.json': ChatMessage[];
      'ingatan.json': CharacterMemory;
    }
  >;
}

export type ActiveView =
  | { type: 'home' }
  | { type: 'chat'; characterId: string }
  | { type: 'profile'; characterId: string }
  | { type: 'edit-character'; characterId: string | null }
  | { type: 'user-profile' }
  | { type: 'settings' }
  | { type: 'api-profiles' };
