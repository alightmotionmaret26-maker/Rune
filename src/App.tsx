/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActiveView,
  AppSettings,
  Character,
  CharacterMemory,
  ChatMessage,
  FontSizeId,
  ResponseLengthId,
  ThemeId,
  UserProfile,
} from './types';
import {
  buildExportBundle,
  getSavedFolderHandle,
  loadLocalSnapshot,
  parseImportBundle,
  pickRuneFolder,
  saveLocalSnapshot,
  writeSnapshotToFolder,
  type RuneStoreSnapshot,
} from './services/storage';
import { deleteApiKey, hasStoredApiKey, saveApiKey } from './services/keystore';
import { generateCharacterReply, summarizeLongTermMemory } from './services/ai';
import {
  generateId,
  shouldTriggerMemoryUpdate,
  sortCharactersByLatest,
} from './utils/roleplay';
import { ChatListPane } from './components/ChatListPane';
import { ChatRoomPane } from './components/ChatRoomPane';
import { CharacterProfilePane } from './components/CharacterProfilePane';
import { CharacterFormPane } from './components/CharacterFormPane';
import { UserProfilePane } from './components/UserProfilePane';
import { SettingsPane } from './components/SettingsPane';
import { ApiProfilesPane } from './components/ApiProfilesPane';
import { MemoryModal } from './components/MemoryModal';
import { WallpaperPickerModal } from './components/WallpaperPickerModal';
import { ConfirmDialog } from './components/ConfirmDialog';

const EMPTY_MEMORY: CharacterMemory = {
  summary: '',
  updatedAt: null,
  lastSummarizedCount: 0,
};

export default function App() {
  const [store, setStore] = useState<RuneStoreSnapshot>(() => loadLocalSnapshot());
  const [view, setView] = useState<ActiveView>(() => {
    const initial = loadLocalSnapshot();
    const sorted = sortCharactersByLatest(initial.characters, initial.chats);
    if (sorted.length > 0 && typeof window !== 'undefined' && window.innerWidth >= 768) {
      return { type: 'chat', characterId: sorted[0].id };
    }
    return { type: 'home' };
  });

  const [generatingCharId, setGeneratingCharId] = useState<string | null>(null);
  const [chatErrors, setChatErrors] = useState<Record<string, string | null>>({});
  const [memoryNotices, setMemoryNotices] = useState<Record<string, string | null>>({});
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summarizeError, setSummarizeError] = useState<string | null>(null);

  const [memoryModalCharId, setMemoryModalCharId] = useState<string | null>(null);
  const [wallpaperModalCharId, setWallpaperModalCharId] = useState<string | null>(null);
  const [confirmClearChatId, setConfirmClearChatId] = useState<string | null>(null);
  const [confirmDeleteCharId, setConfirmDeleteCharId] = useState<string | null>(null);

  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const storeRef = useRef(store);
  storeRef.current = store;

  // Apply theme, .dark class, and font size to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', store.settings.theme);
    root.setAttribute('data-font-size', store.settings.fontSize);
    if (store.settings.theme === 'terang') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
  }, [store.settings.theme, store.settings.fontSize]);

  // Persist to localStorage & background-sync to linked Rune folder if granted
  useEffect(() => {
    try {
      saveLocalSnapshot(store);
    } catch {
      setStorageError('Gagal menyimpan data lokal. Pastikan ruang penyimpanan perangkat mencukupi.');
    }

    const timer = window.setTimeout(async () => {
      try {
        const handle = await getSavedFolderHandle();
        if (!handle) return;
        const perm = handle.queryPermission
          ? await handle.queryPermission({ mode: 'readwrite' })
          : 'granted';
        if (perm === 'granted') {
          await writeSnapshotToFolder(handle, storeRef.current);
        }
      } catch (err) {
        setStorageError(
          err instanceof Error ? err.message : 'Gagal menyinkronkan ke folder Rune.'
        );
      }
    }, 550);

    return () => window.clearTimeout(timer);
  }, [store]);

  const activeCharacterId =
    view.type === 'chat' || view.type === 'profile'
      ? view.characterId
      : view.type === 'edit-character'
        ? view.characterId
        : null;

  const activeCharacter = useMemo(
    () =>
      activeCharacterId
        ? store.characters.find((c) => c.id === activeCharacterId) ?? null
        : null,
    [store.characters, activeCharacterId]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
        lastSavedAt: new Date().toISOString(),
      },
    }));
  }, []);

  const updateCharacter = useCallback((characterId: string, patch: Partial<Character>) => {
    setStore((prev) => ({
      ...prev,
      characters: prev.characters.map((c) =>
        c.id === characterId ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
      ),
      settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
    }));
  }, []);

  const runMemorySummary = useCallback(
    async (characterId: string, manual: boolean) => {
      const snap = storeRef.current;
      const char = snap.characters.find((c) => c.id === characterId);
      if (!char) return;
      const apiProfile =
        snap.apiProfiles.find((p) => p.id === char.apiProfileId) ?? snap.apiProfiles[0];
      const history = snap.chats[characterId] ?? [];
      const currentMem = snap.memories[characterId] ?? EMPTY_MEMORY;

      if (!apiProfile || history.length === 0) return;

      setIsSummarizing(true);
      if (manual) setSummarizeError(null);

      try {
        const newSummary = await summarizeLongTermMemory({
          character: char,
          userProfile: snap.userProfile,
          existingMemory: currentMem.summary,
          recentMessages: history,
          apiProfile,
        });

        setStore((prev) => ({
          ...prev,
          memories: {
            ...prev.memories,
            [characterId]: {
              summary: newSummary,
              updatedAt: new Date().toISOString(),
              lastSummarizedCount: (prev.chats[characterId] ?? []).length,
            },
          },
          settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
        }));

        if (!manual) {
          setMemoryNotices((prev) => ({
            ...prev,
            [characterId]: `Ingatan jangka panjang ${char.name} diperbarui.`,
          }));
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Gagal meringkas ingatan otomatis.';
        if (manual) {
          setSummarizeError(message);
        } else {
          // Chat continues even if automatic summarization fails
          setMemoryNotices((prev) => ({
            ...prev,
            [characterId]: 'Ringkasan ingatan otomatis dilewati sementara; percakapan tetap berjalan.',
          }));
        }
      } finally {
        setIsSummarizing(false);
      }
    },
    []
  );

  const handleSendMessage = useCallback(
    async (characterId: string, text: string) => {
      const snap = storeRef.current;
      const char = snap.characters.find((c) => c.id === characterId);
      if (!char) return;

      const userMsg: ChatMessage = {
        id: generateId('msg'),
        role: 'user',
        versions: [text],
        activeVersion: 0,
        timestamp: new Date().toISOString(),
      };

      const updatedHistory = [...(snap.chats[characterId] ?? []), userMsg];

      setChatErrors((prev) => ({ ...prev, [characterId]: null }));
      setStore((prev) => ({
        ...prev,
        chats: { ...prev.chats, [characterId]: updatedHistory },
        characters: prev.characters.map((c) =>
          c.id === characterId ? { ...c, updatedAt: userMsg.timestamp } : c
        ),
        settings: { ...prev.settings, lastSavedAt: userMsg.timestamp },
      }));

      const apiProfile =
        snap.apiProfiles.find((p) => p.id === char.apiProfileId) ?? snap.apiProfiles[0];

      if (!apiProfile) {
        setChatErrors((prev) => ({
          ...prev,
          [characterId]: 'Belum ada profil API. Tambahkan profil terlebih dahulu di menu Profil API.',
        }));
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setGeneratingCharId(characterId);

      try {
        const reply = await generateCharacterReply({
          character: char,
          userProfile: snap.userProfile,
          memory: snap.memories[characterId],
          apiProfile,
          history: updatedHistory,
          signal: controller.signal,
        });

        const aiMsg: ChatMessage = {
          id: generateId('msg'),
          role: 'assistant',
          versions: [reply],
          activeVersion: 0,
          timestamp: new Date().toISOString(),
        };

        const finalHistory = [...updatedHistory, aiMsg];

        setStore((prev) => ({
          ...prev,
          chats: { ...prev.chats, [characterId]: finalHistory },
          characters: prev.characters.map((c) =>
            c.id === characterId ? { ...c, updatedAt: aiMsg.timestamp } : c
          ),
          settings: { ...prev.settings, lastSavedAt: aiMsg.timestamp },
        }));

        const lastCount = storeRef.current.memories[characterId]?.lastSummarizedCount ?? 0;
        if (shouldTriggerMemoryUpdate(finalHistory.length, lastCount, 20)) {
          void runMemorySummary(characterId, false);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal mendapatkan balasan dari layanan AI.';
        if (msg !== 'Permintaan dibatalkan.') {
          setChatErrors((prev) => ({ ...prev, [characterId]: msg }));
        }
      } finally {
        setGeneratingCharId((curr) => (curr === characterId ? null : curr));
      }
    },
    [runMemorySummary]
  );

  const handleRegenerateLast = useCallback(async (characterId: string) => {
    const snap = storeRef.current;
    const char = snap.characters.find((c) => c.id === characterId);
    if (!char) return;

    const history = snap.chats[characterId] ?? [];
    let lastAiIdx = -1;
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].role === 'assistant') {
        lastAiIdx = i;
        break;
      }
    }
    if (lastAiIdx === -1) return;

    const contextBefore = history.slice(0, lastAiIdx);
    const apiProfile =
      snap.apiProfiles.find((p) => p.id === char.apiProfileId) ?? snap.apiProfiles[0];

    if (!apiProfile) {
      setChatErrors((prev) => ({
        ...prev,
        [characterId]: 'Belum ada profil API. Buka Profil API untuk menambahkan konfigurasi.',
      }));
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setChatErrors((prev) => ({ ...prev, [characterId]: null }));
    setGeneratingCharId(characterId);

    try {
      // Keep the old answer untouched until the new reply succeeds
      const newReply = await generateCharacterReply({
        character: char,
        userProfile: snap.userProfile,
        memory: snap.memories[characterId],
        apiProfile,
        history: contextBefore.length > 0 ? contextBefore : [
          {
            id: 'regen_seed',
            role: 'user',
            versions: ['Mulai sapaan pembuka sesuai karaktermu.'],
            activeVersion: 0,
            timestamp: new Date().toISOString(),
          },
        ],
        signal: controller.signal,
      });

      const targetId = history[lastAiIdx].id;
      setStore((prev) => ({
        ...prev,
        chats: {
          ...prev.chats,
          [characterId]: (prev.chats[characterId] ?? []).map((msg) => {
            if (msg.id !== targetId) return msg;
            const nextVersions = [...msg.versions, newReply];
            return {
              ...msg,
              versions: nextVersions,
              activeVersion: nextVersions.length - 1,
            };
          }),
        },
        settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
      }));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal membuat ulang balasan.';
      if (msg !== 'Permintaan dibatalkan.') {
        setChatErrors((prev) => ({ ...prev, [characterId]: msg }));
      }
    } finally {
      setGeneratingCharId((curr) => (curr === characterId ? null : curr));
    }
  }, []);

  const handleSwitchVersion = useCallback(
    (characterId: string, messageId: string, delta: number) => {
      setStore((prev) => ({
        ...prev,
        chats: {
          ...prev.chats,
          [characterId]: (prev.chats[characterId] ?? []).map((msg) => {
            if (msg.id !== messageId) return msg;
            const next = Math.max(0, Math.min(msg.activeVersion + delta, msg.versions.length - 1));
            return { ...msg, activeVersion: next };
          }),
        },
      }));
    },
    []
  );

  const handleEditMessage = useCallback(
    (characterId: string, messageId: string, newText: string) => {
      setStore((prev) => ({
        ...prev,
        chats: {
          ...prev.chats,
          [characterId]: (prev.chats[characterId] ?? []).map((msg) => {
            if (msg.id !== messageId) return msg;
            const versions = [...msg.versions];
            versions[msg.activeVersion] = newText;
            return { ...msg, versions, edited: true };
          }),
        },
        settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
      }));
    },
    []
  );

  const handleDeleteMessage = useCallback((characterId: string, messageId: string) => {
    setStore((prev) => ({
      ...prev,
      chats: {
        ...prev.chats,
        [characterId]: (prev.chats[characterId] ?? []).filter((msg) => msg.id !== messageId),
      },
      settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
    }));
  }, []);

  const handleSaveCharacter = useCallback(
    (
      editingId: string | null,
      data: Omit<Character, 'id' | 'createdAt' | 'updatedAt'>
    ) => {
      const now = new Date().toISOString();
      if (editingId) {
        updateCharacter(editingId, data);
        setView({ type: 'profile', characterId: editingId });
        return;
      }

      const id = generateId('char');
      const newChar: Character = {
        ...data,
        id,
        createdAt: now,
        updatedAt: now,
      };

      const initialMessages: ChatMessage[] = data.greeting
        ? [
            {
              id: generateId('msg'),
              role: 'assistant',
              versions: [data.greeting],
              activeVersion: 0,
              timestamp: now,
            },
          ]
        : [];

      setStore((prev) => ({
        ...prev,
        characters: [newChar, ...prev.characters],
        chats: { ...prev.chats, [id]: initialMessages },
        memories: { ...prev.memories, [id]: { ...EMPTY_MEMORY } },
        settings: { ...prev.settings, lastSavedAt: now },
      }));
      setView({ type: 'chat', characterId: id });
    },
    [updateCharacter]
  );

  const handleDeleteCharacter = useCallback((characterId: string) => {
    setStore((prev) => {
      const nextChats = { ...prev.chats };
      delete nextChats[characterId];
      const nextMemories = { ...prev.memories };
      delete nextMemories[characterId];
      return {
        ...prev,
        characters: prev.characters.filter((c) => c.id !== characterId),
        chats: nextChats,
        memories: nextMemories,
        settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
      };
    });
    setConfirmDeleteCharId(null);
    setView({ type: 'home' });
  }, []);

  const handleClearChat = useCallback((characterId: string) => {
    const char = storeRef.current.characters.find((c) => c.id === characterId);
    const now = new Date().toISOString();
    const greetingMsgs: ChatMessage[] = char?.greeting
      ? [
          {
            id: generateId('msg'),
            role: 'assistant',
            versions: [char.greeting],
            activeVersion: 0,
            timestamp: now,
          },
        ]
      : [];

    setStore((prev) => ({
      ...prev,
      chats: { ...prev.chats, [characterId]: greetingMsgs },
      settings: { ...prev.settings, lastSavedAt: now },
    }));
    setConfirmClearChatId(null);
  }, []);

  const handleSaveApiProfile = useCallback(
    async (input: {
      id?: string;
      name: string;
      baseUrl: string;
      model: string;
      apiKey?: string;
    }) => {
      const id = input.id ?? generateId('api');
      if (input.apiKey !== undefined) {
        await saveApiKey(id, input.apiKey);
      }
      const hasKey = hasStoredApiKey(id);

      setStore((prev) => {
        const exists = prev.apiProfiles.some((p) => p.id === id);
        const nextProfiles = exists
          ? prev.apiProfiles.map((p) =>
              p.id === id
                ? { id, name: input.name, baseUrl: input.baseUrl, model: input.model, hasKey }
                : p
            )
          : [
              ...prev.apiProfiles,
              { id, name: input.name, baseUrl: input.baseUrl, model: input.model, hasKey },
            ];
        return {
          ...prev,
          apiProfiles: nextProfiles,
          settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
        };
      });
    },
    []
  );

  const handleDeleteApiProfile = useCallback(async (profileId: string) => {
    await deleteApiKey(profileId);
    setStore((prev) => {
      const remaining = prev.apiProfiles.filter((p) => p.id !== profileId);
      const fallbackId = remaining[0]?.id ?? '';
      return {
        ...prev,
        apiProfiles: remaining,
        characters: prev.characters.map((c) =>
          c.apiProfileId === profileId ? { ...c, apiProfileId: fallbackId } : c
        ),
        settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
      };
    });
  }, []);

  const handlePickFolder = useCallback(async () => {
    setStorageError(null);
    setStorageNotice(null);
    try {
      const result = await pickRuneFolder(storeRef.current);
      if (result.loaded) {
        setStore(result.loaded);
        setStorageNotice(`Data berhasil dimuat dari folder "${result.folderName}".`);
      } else {
        updateSettings({ folderName: result.folderName });
        setStorageNotice(`Folder "${result.folderName}" terhubung dan cadangan awal dibuat.`);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setStorageError(
        err instanceof Error ? err.message : 'Gagal memilih folder Rune.'
      );
    }
  }, [updateSettings]);

  const handleExportBackup = useCallback(() => {
    setStorageError(null);
    try {
      const bundle = buildExportBundle(storeRef.current);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `rune-cadangan-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setStorageNotice('Cadangan JSON berhasil diekspor tanpa menyertakan API key.');
    } catch {
      setStorageError('Gagal membuat file cadangan JSON.');
    }
  }, []);

  const handleImportBackup = useCallback(async (file: File) => {
    setStorageError(null);
    setStorageNotice(null);
    try {
      const text = await file.text();
      const loaded = parseImportBundle(text);
      setStore(loaded);
      setView({ type: 'home' });
      setStorageNotice('Cadangan JSON berhasil dipulihkan.');
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : 'File cadangan tidak dapat dibaca.'
      );
    }
  }, []);

  const memoryModalChar = memoryModalCharId
    ? store.characters.find((c) => c.id === memoryModalCharId) ?? null
    : null;
  const wallpaperModalChar = wallpaperModalCharId
    ? store.characters.find((c) => c.id === wallpaperModalCharId) ?? null
    : null;
  const confirmDeleteChar = confirmDeleteCharId
    ? store.characters.find((c) => c.id === confirmDeleteCharId) ?? null
    : null;

  const isHomeOnMobile = view.type === 'home';

  return (
    <div
      className="h-screen w-screen overflow-hidden flex"
      style={{
        backgroundColor: 'var(--rune-bg)',
        backgroundImage: 'var(--rune-bg-gradient)',
        color: 'var(--rune-text)',
      }}
    >
      {/* Left Sidebar (Beranda) — always visible on md+, visible on mobile when view is home */}
      <div className={`${isHomeOnMobile ? 'flex' : 'hidden md:flex'} w-full md:w-auto h-full shrink-0`}>
        <ChatListPane
          characters={store.characters}
          chats={store.chats}
          selectedCharacterId={
            view.type === 'chat' || view.type === 'profile' ? view.characterId : null
          }
          onSelectCharacter={(id) => setView({ type: 'chat', characterId: id })}
          onCreateCharacter={() => setView({ type: 'edit-character', characterId: null })}
          onOpenUserProfile={() => setView({ type: 'user-profile' })}
          onOpenSettings={() => setView({ type: 'settings' })}
          onOpenApiProfiles={() => setView({ type: 'api-profiles' })}
        />
      </div>

      {/* Main Workspace */}
      <main
        className={`${isHomeOnMobile ? 'hidden md:flex' : 'flex'} flex-1 min-w-0 h-full overflow-hidden`}
      >
        {view.type === 'home' && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <h2 className="text-2xl font-bold tracking-tight">Rune</h2>
            <p
              className="mt-2 max-w-sm text-sm leading-relaxed"
              style={{ color: 'var(--rune-text-muted)' }}
            >
              Pilih karakter dari daftar di kiri untuk melanjutkan cerita, atau buat karakter baru
              untuk memulai percakapan.
            </p>
            <button
              type="button"
              onClick={() => setView({ type: 'edit-character', characterId: null })}
              className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--rune-accent)',
                color: 'var(--rune-accent-text)',
              }}
            >
              Buat karakter baru
            </button>
          </div>
        )}

        {view.type === 'chat' && activeCharacter && (
          <ChatRoomPane
            character={activeCharacter}
            messages={store.chats[activeCharacter.id] ?? []}
            apiProfiles={store.apiProfiles}
            isGenerating={generatingCharId === activeCharacter.id}
            errorBanner={chatErrors[activeCharacter.id] ?? null}
            memoryNotice={memoryNotices[activeCharacter.id] ?? null}
            onDismissError={() =>
              setChatErrors((prev) => ({ ...prev, [activeCharacter.id]: null }))
            }
            onDismissNotice={() =>
              setMemoryNotices((prev) => ({ ...prev, [activeCharacter.id]: null }))
            }
            onBack={() => setView({ type: 'home' })}
            onOpenProfile={() =>
              setView({ type: 'profile', characterId: activeCharacter.id })
            }
            onOpenApiProfiles={() => setView({ type: 'api-profiles' })}
            onOpenMemory={() => {
              setSummarizeError(null);
              setMemoryModalCharId(activeCharacter.id);
            }}
            onOpenWallpaper={() => setWallpaperModalCharId(activeCharacter.id)}
            onChangeApiProfile={(apiProfileId) =>
              updateCharacter(activeCharacter.id, { apiProfileId })
            }
            onChangeResponseLength={(responseLength: ResponseLengthId) =>
              updateCharacter(activeCharacter.id, { responseLength })
            }
            onRequestClearChat={() => setConfirmClearChatId(activeCharacter.id)}
            onSendMessage={(text) => void handleSendMessage(activeCharacter.id, text)}
            onStopGeneration={() => abortRef.current?.abort()}
            onRegenerateLast={() => void handleRegenerateLast(activeCharacter.id)}
            onSwitchVersion={(msgId, delta) =>
              handleSwitchVersion(activeCharacter.id, msgId, delta)
            }
            onEditMessage={(msgId, newText) =>
              handleEditMessage(activeCharacter.id, msgId, newText)
            }
            onDeleteMessage={(msgId) => handleDeleteMessage(activeCharacter.id, msgId)}
          />
        )}

        {view.type === 'profile' && activeCharacter && (
          <CharacterProfilePane
            character={activeCharacter}
            apiProfile={store.apiProfiles.find((p) => p.id === activeCharacter.apiProfileId)}
            memory={store.memories[activeCharacter.id] ?? EMPTY_MEMORY}
            onBack={() => setView({ type: 'chat', characterId: activeCharacter.id })}
            onEdit={() =>
              setView({ type: 'edit-character', characterId: activeCharacter.id })
            }
            onDelete={() => setConfirmDeleteCharId(activeCharacter.id)}
            onOpenMemory={() => {
              setSummarizeError(null);
              setMemoryModalCharId(activeCharacter.id);
            }}
            onOpenWallpaper={() => setWallpaperModalCharId(activeCharacter.id)}
          />
        )}

        {view.type === 'edit-character' && (
          <CharacterFormPane
            initialCharacter={activeCharacter}
            apiProfiles={store.apiProfiles}
            onSave={(data) => handleSaveCharacter(view.characterId, data)}
            onCancel={() => {
              if (view.characterId) {
                setView({ type: 'profile', characterId: view.characterId });
              } else {
                setView({ type: 'home' });
              }
            }}
          />
        )}

        {view.type === 'user-profile' && (
          <UserProfilePane
            profile={store.userProfile}
            onSave={(userProfile: UserProfile) =>
              setStore((prev) => ({
                ...prev,
                userProfile,
                settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
              }))
            }
            onBack={() => setView({ type: 'home' })}
          />
        )}

        {view.type === 'settings' && (
          <SettingsPane
            settings={store.settings}
            apiProfileCount={store.apiProfiles.length}
            storageNotice={storageNotice}
            storageError={storageError}
            onBack={() => setView({ type: 'home' })}
            onChangeTheme={(theme: ThemeId) => updateSettings({ theme })}
            onChangeFontSize={(fontSize: FontSizeId) => updateSettings({ fontSize })}
            onOpenUserProfile={() => setView({ type: 'user-profile' })}
            onOpenApiProfiles={() => setView({ type: 'api-profiles' })}
            onPickFolder={() => void handlePickFolder()}
            onExportBackup={handleExportBackup}
            onImportBackup={(file) => void handleImportBackup(file)}
          />
        )}

        {view.type === 'api-profiles' && (
          <ApiProfilesPane
            profiles={store.apiProfiles}
            onBack={() => setView({ type: 'settings' })}
            onSaveProfile={handleSaveApiProfile}
            onDeleteProfile={handleDeleteApiProfile}
          />
        )}
      </main>

      {/* Modals & Dialogs */}
      {memoryModalChar && (
        <MemoryModal
          open
          characterName={memoryModalChar.name}
          memory={store.memories[memoryModalChar.id] ?? EMPTY_MEMORY}
          totalMessages={(store.chats[memoryModalChar.id] ?? []).length}
          isSummarizing={isSummarizing}
          summarizeError={summarizeError}
          onSave={(summary) =>
            setStore((prev) => ({
              ...prev,
              memories: {
                ...prev.memories,
                [memoryModalChar.id]: {
                  summary,
                  updatedAt: new Date().toISOString(),
                  lastSummarizedCount:
                    prev.memories[memoryModalChar.id]?.lastSummarizedCount ?? 0,
                },
              },
              settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
            }))
          }
          onClear={() =>
            setStore((prev) => ({
              ...prev,
              memories: {
                ...prev.memories,
                [memoryModalChar.id]: {
                  summary: '',
                  updatedAt: null,
                  lastSummarizedCount: (prev.chats[memoryModalChar.id] ?? []).length,
                },
              },
              settings: { ...prev.settings, lastSavedAt: new Date().toISOString() },
            }))
          }
          onSummarizeNow={() => void runMemorySummary(memoryModalChar.id, true)}
          onClose={() => setMemoryModalCharId(null)}
        />
      )}

      {wallpaperModalChar && (
        <WallpaperPickerModal
          open
          currentWallpaper={wallpaperModalChar.wallpaper}
          onSelect={(wallpaper) =>
            updateCharacter(wallpaperModalChar.id, { wallpaper })
          }
          onClose={() => setWallpaperModalCharId(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmClearChatId)}
        title="Hapus semua chat?"
        description="Seluruh riwayat percakapan di ruang chat ini akan dihapus dan dikembalikan ke sapaan pembuka karakter."
        confirmLabel="Hapus chat"
        danger
        onConfirm={() => confirmClearChatId && handleClearChat(confirmClearChatId)}
        onCancel={() => setConfirmClearChatId(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteChar)}
        title={`Hapus ${confirmDeleteChar?.name ?? 'karakter'}?`}
        description="Profil karakter, riwayat chat, dan ingatan jangka panjangnya akan dihapus secara permanen dari perangkat ini."
        confirmLabel="Hapus karakter"
        danger
        onConfirm={() => confirmDeleteCharId && handleDeleteCharacter(confirmDeleteCharId)}
        onCancel={() => setConfirmDeleteCharId(null)}
      />
    </div>
  );
}
