import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Image as ImageIcon,
  MoreVertical,
  Pencil,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ApiProfile,
  Character,
  ChatMessage,
  ResponseLengthId,
} from '../types';
import { WALLPAPER_PRESETS } from '../data/seed';
import {
  formatDateDivider,
  formatDateKey,
  formatMessageTime,
  getActiveMessageText,
  insertActionMarkers,
} from '../utils/roleplay';
import { Avatar } from './Avatar';
import { RoleplayText } from './RoleplayText';

interface ChatRoomPaneProps {
  character: Character;
  messages: ChatMessage[];
  apiProfiles: ApiProfile[];
  isGenerating: boolean;
  errorBanner: string | null;
  memoryNotice: string | null;
  onDismissError: () => void;
  onDismissNotice: () => void;
  onBack: () => void;
  onOpenProfile: () => void;
  onOpenApiProfiles: () => void;
  onOpenMemory: () => void;
  onOpenWallpaper: () => void;
  onChangeApiProfile: (apiProfileId: string) => void;
  onChangeResponseLength: (length: ResponseLengthId) => void;
  onRequestClearChat: () => void;
  onSendMessage: (text: string) => void;
  onStopGeneration: () => void;
  onRegenerateLast: () => void;
  onSwitchVersion: (messageId: string, delta: number) => void;
  onEditMessage: (messageId: string, newText: string) => void;
  onDeleteMessage: (messageId: string) => void;
}

const LENGTH_LABELS: Record<ResponseLengthId, string> = {
  pendek: 'Pendek',
  sedang: 'Sedang',
  panjang: 'Panjang',
};

function resolveWallpaperStyle(wallpaper: string): {
  kind: 'default' | 'image' | 'gradient';
  value: string;
} {
  if (!wallpaper || wallpaper === 'default') {
    return { kind: 'default', value: '' };
  }
  const preset = WALLPAPER_PRESETS.find((p) => p.id === wallpaper);
  if (preset) {
    return { kind: preset.kind, value: preset.value };
  }
  if (wallpaper.startsWith('data:image/') || wallpaper.startsWith('/') || wallpaper.startsWith('http')) {
    return { kind: 'image', value: wallpaper };
  }
  if (wallpaper.startsWith('linear-gradient') || wallpaper.startsWith('radial-gradient')) {
    return { kind: 'gradient', value: wallpaper };
  }
  return { kind: 'default', value: '' };
}

export function ChatRoomPane({
  character,
  messages,
  apiProfiles,
  isGenerating,
  errorBanner,
  memoryNotice,
  onDismissError,
  onDismissNotice,
  onBack,
  onOpenProfile,
  onOpenApiProfiles,
  onOpenMemory,
  onOpenWallpaper,
  onChangeApiProfile,
  onChangeResponseLength,
  onRequestClearChat,
  onSendMessage,
  onStopGeneration,
  onRegenerateLast,
  onSwitchVersion,
  onEditMessage,
  onDeleteMessage,
}: ChatRoomPaneProps) {
  const [draft, setDraft] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [modelSubmenuOpen, setModelSubmenuOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState<ChatMessage | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const activeApiProfile = useMemo(
    () => apiProfiles.find((p) => p.id === character.apiProfileId) ?? apiProfiles[0],
    [apiProfiles, character.apiProfileId]
  );

  const wallpaper = useMemo(
    () => resolveWallpaperStyle(character.wallpaper),
    [character.wallpaper]
  );

  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return messages[i].id;
    }
    return null;
  }, [messages]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isGenerating, character.id]);

  useEffect(() => {
    if (!menuOpen) {
      setModelSubmenuOpen(false);
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [draft]);

  const handleInsertAction = () => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? draft.length;
    const end = el?.selectionEnd ?? draft.length;
    const result = insertActionMarkers(draft, start, end);
    setDraft(result.value);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(result.cursorStart, result.cursorEnd);
      }
    });
  };

  const handleSubmit = () => {
    const text = draft.trim();
    if (!text || isGenerating) return;
    setDraft('');
    onSendMessage(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const startLongPress = (msg: ChatMessage) => {
    cancelLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      setActionMessage(msg);
    }, 520);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleCopy = async (msg: ChatMessage) => {
    const text = getActiveMessageText(msg);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for restricted clipboard contexts
    }
    setCopiedId(msg.id);
    setActionMessage(null);
    window.setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1600);
  };

  const startEdit = (msg: ChatMessage) => {
    setEditingMessageId(msg.id);
    setEditDraft(getActiveMessageText(msg));
    setActionMessage(null);
  };

  const saveEdit = () => {
    if (!editingMessageId) return;
    const trimmed = editDraft.trim();
    if (trimmed) {
      onEditMessage(editingMessageId, trimmed);
    }
    setEditingMessageId(null);
    setEditDraft('');
  };

  // Group messages with date dividers
  const groupedItems = useMemo(() => {
    const items: Array<
      | { kind: 'date'; key: string; label: string }
      | { kind: 'msg'; key: string; msg: ChatMessage }
    > = [];
    let lastDateKey = '';

    for (const msg of messages) {
      const dateKey = formatDateKey(msg.timestamp);
      if (dateKey && dateKey !== lastDateKey) {
        items.push({
          kind: 'date',
          key: `date_${dateKey}_${msg.id}`,
          label: formatDateDivider(msg.timestamp),
        });
        lastDateKey = dateKey;
      }
      items.push({ kind: 'msg', key: msg.id, msg });
    }
    return items;
  }, [messages]);

  return (
    <section
      className="relative flex flex-col h-full flex-1 min-w-0 overflow-hidden"
      aria-label={`Ruang chat dengan ${character.name}`}
    >
      {/* Wallpaper Layer */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        {wallpaper.kind === 'image' && (
          <img
            src={wallpaper.value}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        )}
        {wallpaper.kind === 'gradient' && (
          <div className="w-full h-full" style={{ background: wallpaper.value }} />
        )}
        {wallpaper.kind === 'default' && (
          <div
            className="w-full h-full"
            style={{
              backgroundColor: 'var(--rune-bg)',
              backgroundImage: 'var(--rune-bg-gradient)',
            }}
          />
        )}
        {wallpaper.kind !== 'default' && (
          <div
            className="w-full h-full absolute inset-0"
            style={{
              backgroundColor:
                wallpaper.kind === 'image' ? 'var(--rune-scrim-photo)' : 'var(--rune-scrim)',
            }}
          />
        )}
      </div>

      {/* Chat Top Header */}
      <header
        className="rune-header relative z-20 flex items-center justify-between gap-2 px-3 sm:px-4 h-[60px] shrink-0 border-b"
        style={{ borderColor: 'var(--rune-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke beranda"
            className="md:hidden w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: 'var(--rune-text)' }}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            className="flex items-center gap-3 min-w-0 text-left rounded-xl px-1.5 py-1 transition-colors cursor-pointer"
            aria-label={`Buka profil ${character.name}`}
            onMouseEnter={(e) =>
              (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.backgroundColor = 'transparent')
            }
          >
            <Avatar src={character.avatar} name={character.name} size="sm" />
            <div className="min-w-0">
              <div
                className="font-semibold text-[15px] leading-tight truncate"
                style={{ color: 'var(--rune-text)' }}
              >
                {character.name}
              </div>
              <div
                className="text-[11px] leading-tight truncate mt-0.5"
                style={{ color: 'var(--rune-text-muted)' }}
              >
                {isGenerating
                  ? 'sedang mengetik…'
                  : activeApiProfile?.model || 'Belum ada model'}
              </div>
            </div>
          </button>
        </div>

        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Menu ruang chat"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer"
            style={{ color: 'var(--rune-text)' }}
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="rune-popover absolute right-0 top-11 z-40 w-64 rounded-2xl py-2"
            >
              {/* Ganti Model */}
              <button
                type="button"
                role="menuitem"
                onClick={() => setModelSubmenuOpen((prev) => !prev)}
                className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-sm text-left cursor-pointer"
                style={{ color: 'var(--rune-text)' }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = 'transparent')
                }
              >
                <span className="flex items-center gap-3">
                  <SlidersHorizontal className="w-4 h-4 shrink-0" style={{ color: 'var(--rune-text-muted)' }} />
                  <span>Ganti model</span>
                </span>
                <ChevronRight
                  className={`w-4 h-4 transition-transform ${modelSubmenuOpen ? 'rotate-90' : ''}`}
                  style={{ color: 'var(--rune-text-muted)' }}
                />
              </button>

              {modelSubmenuOpen && (
                <div
                  className="mx-2 my-1 rounded-xl py-1"
                  style={{ backgroundColor: 'var(--rune-hover)' }}
                >
                  {apiProfiles.map((profile) => {
                    const selected = profile.id === character.apiProfileId;
                    return (
                      <button
                        key={profile.id}
                        type="button"
                        onClick={() => {
                          onChangeApiProfile(profile.id);
                          setMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs cursor-pointer"
                        style={{ color: 'var(--rune-text)' }}
                      >
                        <span className="min-w-0 truncate">
                          <span className="font-medium block truncate">{profile.name}</span>
                          <span
                            className="font-mono text-[10px] block truncate"
                            style={{ color: 'var(--rune-text-muted)' }}
                          >
                            {profile.model || 'Model kosong'}
                          </span>
                        </span>
                        {selected && (
                          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--rune-accent)' }} />
                        )}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenApiProfiles();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--rune-accent)' }}
                  >
                    Kelola Profil API…
                  </button>
                </div>
              )}

              {/* Ganti Wallpaper */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenWallpaper();
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left cursor-pointer"
                style={{ color: 'var(--rune-text)' }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = 'transparent')
                }
              >
                <ImageIcon className="w-4 h-4 shrink-0" style={{ color: 'var(--rune-text-muted)' }} />
                <span>Ganti wallpaper</span>
              </button>

              {/* Panjang Balasan */}
              <div
                className="px-4 py-2.5 border-y my-1"
                style={{ borderColor: 'var(--rune-border)' }}
              >
                <div className="text-xs font-medium mb-2" style={{ color: 'var(--rune-text-muted)' }}>
                  Panjang balasan
                </div>
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-xl"
                  style={{ backgroundColor: 'var(--rune-hover)' }}
                >
                  {(['pendek', 'sedang', 'panjang'] as ResponseLengthId[]).map((len) => {
                    const active = character.responseLength === len;
                    return (
                      <button
                        key={len}
                        type="button"
                        onClick={() => onChangeResponseLength(len)}
                        className="py-1.5 px-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--rune-accent)' : 'transparent',
                          color: active ? 'var(--rune-accent-text)' : 'var(--rune-text)',
                        }}
                      >
                        {LENGTH_LABELS[len]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ingatan */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenMemory();
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left cursor-pointer"
                style={{ color: 'var(--rune-text)' }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = 'transparent')
                }
              >
                <Brain className="w-4 h-4 shrink-0" style={{ color: 'var(--rune-text-muted)' }} />
                <span>Ingatan</span>
              </button>

              {/* Hapus Chat */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onRequestClearChat();
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left cursor-pointer"
                style={{ color: 'var(--rune-danger)' }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = 'var(--rune-danger-soft)')
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = 'transparent')
                }
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Hapus chat</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Message Stream */}
      <div className="relative z-10 flex-1 overflow-y-auto rune-scrollbar px-3 sm:px-6 py-4">
        <div className="max-w-3xl mx-auto space-y-3">
          {messages.length === 0 && (
            <div className="py-16 text-center">
              <p
                className="inline-block rounded-2xl px-4 py-2.5 text-sm"
                style={{
                  backgroundColor: 'var(--rune-divider-bg)',
                  color: 'var(--rune-divider-text)',
                }}
              >
                Mulai percakapan dengan {character.name}. Gunakan tombol ✱ untuk menulis aksi.
              </p>
            </div>
          )}

          {groupedItems.map((item) => {
            if (item.kind === 'date') {
              return (
                <div key={item.key} className="flex justify-center py-2">
                  <span
                    className="rounded-xl px-3 py-1 text-[11px] font-medium"
                    style={{
                      backgroundColor: 'var(--rune-divider-bg)',
                      color: 'var(--rune-divider-text)',
                    }}
                  >
                    {item.label}
                  </span>
                </div>
              );
            }

            const msg = item.msg;
            const isUser = msg.role === 'user';
            const isLastAi = msg.id === lastAssistantId;
            const text = getActiveMessageText(msg);
            const hasMultipleVersions = msg.versions.length > 1;
            const isEditing = editingMessageId === msg.id;

            return (
              <div
                key={item.key}
                className={`group flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`relative max-w-[88%] sm:max-w-[78%] rounded-2xl px-3.5 py-2.5 ${
                    isUser ? 'rune-bubble-user rounded-tr-md' : 'rune-bubble-ai rounded-tl-md'
                  }`}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setActionMessage(msg);
                  }}
                  onTouchStart={() => startLongPress(msg)}
                  onTouchEnd={cancelLongPress}
                  onTouchMove={cancelLongPress}
                >
                  {isEditing ? (
                    <div className="space-y-2 min-w-[220px] sm:min-w-[320px]">
                      <textarea
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        rows={4}
                        aria-label="Edit isi pesan"
                        className="w-full rounded-xl p-2.5 text-sm outline-none resize-y"
                        style={{
                          backgroundColor: 'var(--rune-input)',
                          color: 'var(--rune-text)',
                          border: '1px solid var(--rune-border-strong)',
                        }}
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingMessageId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                          style={{
                            backgroundColor: 'var(--rune-hover)',
                            color: 'var(--rune-text)',
                          }}
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={saveEdit}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                          style={{
                            backgroundColor: 'var(--rune-accent)',
                            color: 'var(--rune-accent-text)',
                          }}
                        >
                          Simpan
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <RoleplayText text={text} sender={msg.role} />
                      <div className="mt-1.5 flex items-center justify-end gap-1.5 text-[11px] tabular-nums opacity-75">
                        {msg.edited && <span>diedit</span>}
                        {copiedId === msg.id && <span>disalin</span>}
                        <span>{formatMessageTime(msg.timestamp)}</span>
                        <button
                          type="button"
                          onClick={() => setActionMessage(msg)}
                          aria-label="Opsi pesan"
                          className="-mr-1 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 p-0.5 rounded transition-opacity cursor-pointer"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Version switcher & Ulangi on last AI message */}
                {!isUser && (hasMultipleVersions || isLastAi) && !isEditing && (
                  <div className="mt-1.5 flex items-center gap-1.5 px-1">
                    {hasMultipleVersions && (
                      <div
                        className="inline-flex items-center gap-0.5 rounded-xl px-1 py-0.5 text-[11px] tabular-nums"
                        style={{
                          backgroundColor: 'var(--rune-divider-bg)',
                          color: 'var(--rune-divider-text)',
                          border: '1px solid var(--rune-border)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onSwitchVersion(msg.id, -1)}
                          disabled={msg.activeVersion <= 0}
                          aria-label="Versi jawaban sebelumnya"
                          className="w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-1 font-medium">
                          {msg.activeVersion + 1}/{msg.versions.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSwitchVersion(msg.id, 1)}
                          disabled={msg.activeVersion >= msg.versions.length - 1}
                          aria-label="Versi jawaban berikutnya"
                          className="w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {isLastAi && (
                      <button
                        type="button"
                        onClick={onRegenerateLast}
                        disabled={isGenerating}
                        aria-label="Ulangi jawaban AI terakhir"
                        className="h-8 px-2.5 rounded-xl text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-45 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--rune-divider-bg)',
                          color: 'var(--rune-divider-text)',
                          border: '1px solid var(--rune-border)',
                        }}
                      >
                        <RefreshCw className={`w-3 h-3 ${isGenerating ? 'animate-spin' : ''}`} />
                        <span>Ulangi</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {isGenerating && (
            <div className="flex items-start">
              <div className="rune-bubble-ai rounded-2xl rounded-tl-md px-4 py-3 inline-flex items-center gap-2.5">
                <span className="text-xs font-medium" style={{ color: 'var(--rune-text-muted)' }}>
                  {character.name} sedang mengetik
                </span>
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span
                    className="rune-typing-dot w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--rune-accent)' }}
                  />
                  <span
                    className="rune-typing-dot w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--rune-accent)' }}
                  />
                  <span
                    className="rune-typing-dot w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--rune-accent)' }}
                  />
                </span>
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>
      </div>

      {/* Non-blocking Banners right above composer */}
      {(errorBanner || memoryNotice) && (
        <div className="relative z-20 px-3 sm:px-6 pb-2.5 max-w-3xl mx-auto w-full space-y-2">
          {errorBanner && (
            <div
              role="alert"
              className="rune-popover rounded-2xl px-4 py-3 flex items-start justify-between gap-3 text-xs leading-relaxed"
              style={{
                borderColor: 'var(--rune-danger)',
                color: 'var(--rune-text)',
              }}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p style={{ color: 'var(--rune-danger)' }} className="font-medium">
                  {errorBanner}
                </p>
                {errorBanner.toLowerCase().includes('profil api') && (
                  <button
                    type="button"
                    onClick={onOpenApiProfiles}
                    className="underline font-semibold cursor-pointer whitespace-nowrap"
                    style={{ color: 'var(--rune-accent)' }}
                  >
                    Buka Profil API
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Tutup pesan kesalahan"
                className="p-1 rounded-full shrink-0 cursor-pointer"
                style={{ color: 'var(--rune-text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {memoryNotice && (
            <div
              className="rune-popover rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
              style={{ color: 'var(--rune-text-muted)' }}
            >
              <span>{memoryNotice}</span>
              <button
                type="button"
                onClick={onDismissNotice}
                aria-label="Tutup pemberitahuan"
                className="p-1 rounded-full shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Message Composer */}
      <footer
        className="rune-header relative z-20 px-3 sm:px-4 py-3 border-t shrink-0"
        style={{ borderColor: 'var(--rune-border)' }}
      >
        <div className="max-w-3xl mx-auto flex items-end gap-2">
          <div
            className="flex-1 flex items-end gap-1 rounded-3xl px-2 py-1.5"
            style={{
              backgroundColor: 'var(--rune-input)',
              border: '1px solid var(--rune-border)',
            }}
          >
            <button
              type="button"
              onClick={handleInsertAction}
              aria-label="Sisipkan tanda aksi bintang"
              title="Sisipkan *aksi*"
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-lg font-semibold transition-colors cursor-pointer"
              style={{ color: 'var(--rune-accent)' }}
            >
              ✱
            </button>
            <label htmlFor="chat-composer" className="sr-only">
              Tulis pesan roleplay
            </label>
            <textarea
              id="chat-composer"
              ref={textareaRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Tulis dialog atau *aksi*..."
              className="flex-1 bg-transparent py-2.5 pr-2 text-sm leading-snug outline-none resize-none max-h-[136px] rune-scrollbar"
              style={{ color: 'var(--rune-text)' }}
            />
          </div>

          {isGenerating ? (
            <button
              type="button"
              onClick={onStopGeneration}
              aria-label="Hentikan balasan"
              className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer"
              style={{
                backgroundColor: 'var(--rune-danger)',
                color: '#FFFFFF',
              }}
            >
              <Square className="w-4 h-4 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!draft.trim()}
              aria-label="Kirim pesan"
              className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 disabled:opacity-45 cursor-pointer"
              style={{
                backgroundColor: 'var(--rune-accent)',
                color: 'var(--rune-accent-text)',
              }}
            >
              <Send className="w-5 h-5" />
            </button>
          )}
        </div>
      </footer>

      {/* Long-Press / Context Action Sheet */}
      {actionMessage && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ backgroundColor: 'rgba(6, 12, 18, 0.52)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Aksi pesan"
          onClick={() => setActionMessage(null)}
        >
          <div
            className="rune-popover w-full sm:max-w-xs rounded-t-3xl sm:rounded-2xl p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => handleCopy(actionMessage)}
              className="w-full min-h-[46px] flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-left cursor-pointer"
              style={{ color: 'var(--rune-text)' }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.backgroundColor = 'transparent')
              }
            >
              <Copy className="w-4 h-4" style={{ color: 'var(--rune-text-muted)' }} />
              <span>Salin</span>
            </button>
            <button
              type="button"
              onClick={() => startEdit(actionMessage)}
              className="w-full min-h-[46px] flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-left cursor-pointer"
              style={{ color: 'var(--rune-text)' }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.backgroundColor = 'transparent')
              }
            >
              <Pencil className="w-4 h-4" style={{ color: 'var(--rune-text-muted)' }} />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const targetId = actionMessage.id;
                setActionMessage(null);
                onDeleteMessage(targetId);
              }}
              className="w-full min-h-[46px] flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-left cursor-pointer"
              style={{ color: 'var(--rune-danger)' }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = 'var(--rune-danger-soft)')
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.backgroundColor = 'transparent')
              }
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
