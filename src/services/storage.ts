import type {
  ApiProfile,
  AppSettings,
  Character,
  CharacterMemory,
  ChatMessage,
  RuneExportBundle,
  UserProfile,
} from '../types';
import {
  DEFAULT_API_PROFILES,
  DEFAULT_SETTINGS,
  DEFAULT_USER_PROFILE,
  SEED_CHARACTERS,
  SEED_CHATS,
  SEED_MEMORIES,
} from '../data/seed';
import { hasStoredApiKey } from './keystore';

export interface RuneStoreSnapshot {
  settings: AppSettings;
  userProfile: UserProfile;
  apiProfiles: ApiProfile[];
  characters: Character[];
  chats: Record<string, ChatMessage[]>;
  memories: Record<string, CharacterMemory>;
}

const STORAGE_KEY = 'rune_local_data_v1';
const HANDLE_DB_NAME = 'rune_folder_handle_v1';
const HANDLE_STORE = 'handles';
const FOLDER_KEY = 'rune_root_dir';

// Minimal typing for File System Access API
interface FsDirectoryHandle {
  name: string;
  queryPermission?: (opts: { mode: 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts: { mode: 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  getDirectoryHandle: (name: string, opts?: { create?: boolean }) => Promise<FsDirectoryHandle>;
  getFileHandle: (name: string, opts?: { create?: boolean }) => Promise<FsFileHandle>;
  values?: () => AsyncIterable<{ name: string; kind: 'file' | 'directory' }>;
}

interface FsFileHandle {
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

declare global {
  interface Window {
    showDirectoryPicker?: (opts?: {
      id?: string;
      mode?: 'readwrite';
    }) => Promise<FsDirectoryHandle>;
  }
}

export function isFolderAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(HANDLE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(HANDLE_STORE)) {
        req.result.createObjectStore(HANDLE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveFolderHandle(handle: FsDirectoryHandle | null): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openHandleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HANDLE_STORE, 'readwrite');
    const store = tx.objectStore(HANDLE_STORE);
    const req = handle ? store.put(handle, FOLDER_KEY) : store.delete(FOLDER_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  db.close();
}

export async function getSavedFolderHandle(): Promise<FsDirectoryHandle | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openHandleDb();
    const handle = await new Promise<FsDirectoryHandle | undefined>((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE, 'readonly');
      const req = tx.objectStore(HANDLE_STORE).get(FOLDER_KEY);
      req.onsuccess = () => resolve(req.result as FsDirectoryHandle | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return handle ?? null;
  } catch {
    return null;
  }
}

async function writeJsonWithBackup(
  dir: FsDirectoryHandle,
  filename: string,
  content: unknown
): Promise<void> {
  const serialized = JSON.stringify(content, null, 2);

  // Create .bak backup from existing file before overwriting
  try {
    const existingHandle = await dir.getFileHandle(filename, { create: false });
    const existingFile = await existingHandle.getFile();
    const prevText = await existingFile.text();
    if (prevText.length > 0) {
      const bakHandle = await dir.getFileHandle(`${filename}.bak`, { create: true });
      const bakWritable = await bakHandle.createWritable();
      await bakWritable.write(prevText);
      await bakWritable.close();
    }
  } catch {
    // No existing file yet — skip backup creation
  }

  const fileHandle = await dir.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(serialized);
  await writable.close();
}

async function readJsonFile<T>(dir: FsDirectoryHandle, filename: string): Promise<T | null> {
  try {
    const fileHandle = await dir.getFileHandle(filename, { create: false });
    const file = await fileHandle.getFile();
    const text = await file.text();
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function loadLocalSnapshot(): RuneStoreSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSeedSnapshot();
    }
    const parsed = JSON.parse(raw) as Partial<RuneStoreSnapshot>;
    const apiProfiles = (parsed.apiProfiles ?? DEFAULT_API_PROFILES).map((p) => ({
      ...p,
      hasKey: hasStoredApiKey(p.id),
    }));

    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      userProfile: { ...DEFAULT_USER_PROFILE, ...(parsed.userProfile ?? {}) },
      apiProfiles,
      characters: Array.isArray(parsed.characters) ? parsed.characters : SEED_CHARACTERS,
      chats: parsed.chats && typeof parsed.chats === 'object' ? parsed.chats : SEED_CHATS,
      memories:
        parsed.memories && typeof parsed.memories === 'object' ? parsed.memories : SEED_MEMORIES,
    };
  } catch {
    return createSeedSnapshot();
  }
}

export function createSeedSnapshot(): RuneStoreSnapshot {
  return {
    settings: { ...DEFAULT_SETTINGS },
    userProfile: { ...DEFAULT_USER_PROFILE },
    apiProfiles: DEFAULT_API_PROFILES.map((p) => ({
      ...p,
      hasKey: hasStoredApiKey(p.id),
    })),
    characters: SEED_CHARACTERS.map((c) => ({ ...c })),
    chats: Object.fromEntries(
      Object.entries(SEED_CHATS).map(([id, msgs]) => [id, msgs.map((m) => ({ ...m, versions: [...m.versions] }))])
    ),
    memories: Object.fromEntries(
      Object.entries(SEED_MEMORIES).map(([id, mem]) => [id, { ...mem }])
    ),
  };
}

export function saveLocalSnapshot(snapshot: RuneStoreSnapshot): void {
  const safeSnapshot: RuneStoreSnapshot = {
    ...snapshot,
    apiProfiles: snapshot.apiProfiles.map(({ id, name, baseUrl, model, hasKey }) => ({
      id,
      name,
      baseUrl,
      model,
      hasKey,
    })),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(safeSnapshot));
}

export async function writeSnapshotToFolder(
  handle: FsDirectoryHandle,
  snapshot: RuneStoreSnapshot
): Promise<void> {
  if (handle.queryPermission) {
    const state = await handle.queryPermission({ mode: 'readwrite' });
    if (state !== 'granted') {
      throw new Error('Izin tulis ke folder Rune belum diberikan. Pilih ulang folder di Pengaturan.');
    }
  }

  await writeJsonWithBackup(handle, 'pengaturan.json', {
    ...snapshot.settings,
    apiProfiles: snapshot.apiProfiles.map(({ id, name, baseUrl, model }) => ({
      id,
      name,
      baseUrl,
      model,
      hasKey: false, // API keys are NEVER written to the Rune folder
    })),
  });

  await writeJsonWithBackup(handle, 'profil.json', snapshot.userProfile);

  const karakterDir = await handle.getDirectoryHandle('karakter', { create: true });

  for (const char of snapshot.characters) {
    const charDir = await karakterDir.getDirectoryHandle(char.id, { create: true });
    await writeJsonWithBackup(charDir, 'karakter.json', char);
    await writeJsonWithBackup(charDir, 'chat.json', snapshot.chats[char.id] ?? []);
    await writeJsonWithBackup(
      charDir,
      'ingatan.json',
      snapshot.memories[char.id] ?? { summary: '', updatedAt: null, lastSummarizedCount: 0 }
    );
  }
}

export async function readSnapshotFromFolder(
  handle: FsDirectoryHandle
): Promise<RuneStoreSnapshot | null> {
  const rawSettings = await readJsonFile<AppSettings & { apiProfiles?: ApiProfile[] }>(
    handle,
    'pengaturan.json'
  );
  const rawProfile = await readJsonFile<UserProfile>(handle, 'profil.json');

  if (!rawSettings && !rawProfile) {
    return null;
  }

  const characters: Character[] = [];
  const chats: Record<string, ChatMessage[]> = {};
  const memories: Record<string, CharacterMemory> = {};

  try {
    const karakterDir = await handle.getDirectoryHandle('karakter', { create: false });
    if (karakterDir.values) {
      for await (const entry of karakterDir.values()) {
        if (entry.kind !== 'directory') continue;
        const charDir = await karakterDir.getDirectoryHandle(entry.name, { create: false });
        const charData = await readJsonFile<Character>(charDir, 'karakter.json');
        if (!charData) continue;
        characters.push(charData);
        chats[charData.id] = (await readJsonFile<ChatMessage[]>(charDir, 'chat.json')) ?? [];
        memories[charData.id] =
          (await readJsonFile<CharacterMemory>(charDir, 'ingatan.json')) ?? {
            summary: '',
            updatedAt: null,
            lastSummarizedCount: 0,
          };
      }
    }
  } catch {
    // Folder exists without karakter subdirectory yet
  }

  const apiProfiles = (rawSettings?.apiProfiles ?? DEFAULT_API_PROFILES).map((p) => ({
    ...p,
    hasKey: hasStoredApiKey(p.id),
  }));

  return {
    settings: {
      ...DEFAULT_SETTINGS,
      theme: rawSettings?.theme ?? DEFAULT_SETTINGS.theme,
      fontSize: rawSettings?.fontSize ?? DEFAULT_SETTINGS.fontSize,
      folderName: handle.name,
      lastSavedAt: new Date().toISOString(),
    },
    userProfile: { ...DEFAULT_USER_PROFILE, ...(rawProfile ?? {}) },
    apiProfiles,
    characters: characters.length > 0 ? characters : SEED_CHARACTERS,
    chats: characters.length > 0 ? chats : SEED_CHATS,
    memories: characters.length > 0 ? memories : SEED_MEMORIES,
  };
}

export async function pickRuneFolder(
  currentSnapshot: RuneStoreSnapshot
): Promise<{ folderName: string; loaded: RuneStoreSnapshot | null }> {
  if (!window.showDirectoryPicker) {
    throw new Error(
      'Peramban ini tidak mendukung akses folder langsung. Gunakan tombol Ekspor / Impor Cadangan JSON sebagai gantinya.'
    );
  }

  const handle = await window.showDirectoryPicker({
    id: 'rune-data-folder',
    mode: 'readwrite',
  });

  if (handle.requestPermission) {
    const perm = await handle.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') {
      throw new Error('Izin akses folder ditolak.');
    }
  }

  await saveFolderHandle(handle);

  const existing = await readSnapshotFromFolder(handle);
  if (existing) {
    return { folderName: handle.name, loaded: existing };
  }

  await writeSnapshotToFolder(handle, {
    ...currentSnapshot,
    settings: { ...currentSnapshot.settings, folderName: handle.name },
  });

  return { folderName: handle.name, loaded: null };
}

export function buildExportBundle(snapshot: RuneStoreSnapshot): RuneExportBundle {
  const karakterMap: RuneExportBundle['karakter'] = {};
  for (const char of snapshot.characters) {
    karakterMap[char.id] = {
      'karakter.json': char,
      'chat.json': snapshot.chats[char.id] ?? [],
      'ingatan.json': snapshot.memories[char.id] ?? {
        summary: '',
        updatedAt: null,
        lastSummarizedCount: 0,
      },
    };
  }

  return {
    format: 'rune-backup-v1',
    exportedAt: new Date().toISOString(),
    'pengaturan.json': {
      ...snapshot.settings,
      apiProfiles: snapshot.apiProfiles.map(({ id, name, baseUrl, model }) => ({
        id,
        name,
        baseUrl,
        model,
        hasKey: false,
      })),
    },
    'profil.json': snapshot.userProfile,
    karakter: karakterMap,
  };
}

export function parseImportBundle(rawText: string): RuneStoreSnapshot {
  const parsed = JSON.parse(rawText) as Partial<RuneExportBundle>;
  if (parsed.format !== 'rune-backup-v1' || !parsed.karakter) {
    throw new Error('Format file cadangan Rune tidak dikenali.');
  }

  const characters: Character[] = [];
  const chats: Record<string, ChatMessage[]> = {};
  const memories: Record<string, CharacterMemory> = {};

  for (const [id, entry] of Object.entries(parsed.karakter)) {
    if (!entry?.['karakter.json']) continue;
    characters.push(entry['karakter.json']);
    chats[id] = Array.isArray(entry['chat.json']) ? entry['chat.json'] : [];
    memories[id] = entry['ingatan.json'] ?? {
      summary: '',
      updatedAt: null,
      lastSummarizedCount: 0,
    };
  }

  const rawSettings = parsed['pengaturan.json'];
  const apiProfiles = (rawSettings?.apiProfiles ?? DEFAULT_API_PROFILES).map((p) => ({
    ...p,
    hasKey: hasStoredApiKey(p.id),
  }));

  return {
    settings: {
      ...DEFAULT_SETTINGS,
      theme: rawSettings?.theme ?? DEFAULT_SETTINGS.theme,
      fontSize: rawSettings?.fontSize ?? DEFAULT_SETTINGS.fontSize,
      folderName: rawSettings?.folderName ?? null,
      lastSavedAt: new Date().toISOString(),
    },
    userProfile: { ...DEFAULT_USER_PROFILE, ...(parsed['profil.json'] ?? {}) },
    apiProfiles,
    characters,
    chats,
    memories,
  };
}
