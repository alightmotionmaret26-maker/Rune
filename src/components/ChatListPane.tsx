import { useEffect, useRef, useState } from 'react';
import {
  KeyRound,
  MoreVertical,
  Plus,
  Search,
  Settings,
  UserRound,
  X,
} from 'lucide-react';
import type { Character, ChatMessage } from '../types';
import {
  formatListTimestamp,
  getActiveMessageText,
  sortCharactersByLatest,
  stripAsterisksForPreview,
} from '../utils/roleplay';
import { Avatar } from './Avatar';

interface ChatListPaneProps {
  characters: Character[];
  chats: Record<string, ChatMessage[]>;
  selectedCharacterId: string | null;
  onSelectCharacter: (characterId: string) => void;
  onCreateCharacter: () => void;
  onOpenUserProfile: () => void;
  onOpenSettings: () => void;
  onOpenApiProfiles: () => void;
}

export function ChatListPane({
  characters,
  chats,
  selectedCharacterId,
  onSelectCharacter,
  onCreateCharacter,
  onOpenUserProfile,
  onOpenSettings,
  onOpenApiProfiles,
}: ChatListPaneProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const sorted = sortCharactersByLatest(characters, chats);
  const trimmed = query.trim().toLowerCase();
  const filtered = trimmed
    ? sorted.filter((char) => {
        const msgs = chats[char.id] ?? [];
        const lastText = msgs.length
          ? getActiveMessageText(msgs[msgs.length - 1]).toLowerCase()
          : '';
        return (
          char.name.toLowerCase().includes(trimmed) ||
          char.traits.toLowerCase().includes(trimmed) ||
          lastText.includes(trimmed)
        );
      })
    : sorted;

  return (
    <aside
      className="rune-sidebar relative flex flex-col h-full w-full md:w-[340px] lg:w-[368px] shrink-0 border-r"
      style={{ borderColor: 'var(--rune-border)' }}
      aria-label="Daftar percakapan Rune"
    >
      {/* Top Bar */}
      <header
        className="rune-header flex items-center justify-between gap-2 px-4 h-[60px] shrink-0 border-b"
        style={{ borderColor: 'var(--rune-border)' }}
      >
        {searchOpen ? (
          <div className="flex items-center gap-2 w-full">
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--rune-text-muted)' }} />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari karakter atau pesan..."
              aria-label="Cari karakter atau pesan"
              className="flex-1 bg-transparent text-sm outline-none min-w-0"
              style={{ color: 'var(--rune-text)' }}
            />
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchOpen(false);
              }}
              aria-label="Tutup pencarian"
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              style={{ color: 'var(--rune-text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <h1
              className="text-xl font-bold tracking-tight whitespace-nowrap shrink-0"
              style={{ color: 'var(--rune-text)' }}
            >
              Rune
            </h1>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Cari karakter"
                className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--rune-text)' }}
              >
                <Search className="w-5 h-5" />
              </button>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label="Menu utama"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--rune-text)' }}
                >
                  <MoreVertical className="w-5 h-5" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="rune-popover absolute right-0 top-11 z-40 w-52 rounded-2xl py-1.5"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenUserProfile();
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors cursor-pointer"
                      style={{ color: 'var(--rune-text)' }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.backgroundColor = 'transparent')
                      }
                    >
                      <UserRound className="w-4 h-4 shrink-0" style={{ color: 'var(--rune-text-muted)' }} />
                      <span className="whitespace-nowrap">Profil Diriku</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenApiProfiles();
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors cursor-pointer"
                      style={{ color: 'var(--rune-text)' }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.backgroundColor = 'transparent')
                      }
                    >
                      <KeyRound className="w-4 h-4 shrink-0" style={{ color: 'var(--rune-text-muted)' }} />
                      <span className="whitespace-nowrap">Profil API</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenSettings();
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors cursor-pointer"
                      style={{ color: 'var(--rune-text)' }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.backgroundColor = 'transparent')
                      }
                    >
                      <Settings className="w-4 h-4 shrink-0" style={{ color: 'var(--rune-text-muted)' }} />
                      <span className="whitespace-nowrap">Pengaturan</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </header>

      {/* Character Chat List */}
      <div className="flex-1 overflow-y-auto rune-scrollbar pb-24">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium" style={{ color: 'var(--rune-text)' }}>
              {trimmed ? 'Karakter tidak ditemukan' : 'Belum ada karakter'}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--rune-text-muted)' }}>
              {trimmed
                ? 'Coba kata kunci lain untuk mencari karakter atau pesan.'
                : 'Ketuk tombol + di kanan bawah untuk membuat karakter pertama kamu.'}
            </p>
          </div>
        ) : (
          <ul role="list">
            {filtered.map((char, idx) => {
              const msgs = chats[char.id] ?? [];
              const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
              const previewText = lastMsg
                ? stripAsterisksForPreview(getActiveMessageText(lastMsg))
                : stripAsterisksForPreview(char.greeting) || 'Ketuk untuk memulai cerita';
              const timeLabel = formatListTimestamp(lastMsg?.timestamp ?? char.updatedAt);
              const isSelected = selectedCharacterId === char.id;
              const isLast = idx === filtered.length - 1;

              return (
                <li key={char.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCharacter(char.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className="w-full flex items-center gap-3.5 px-4 py-3 text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? 'var(--rune-active)' : 'transparent',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.backgroundColor = 'var(--rune-hover)';
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <Avatar src={char.avatar} name={char.name} size="md" />
                    <div
                      className={`min-w-0 flex-1 pb-2.5 pt-0.5 ${isLast ? '' : 'border-b'}`}
                      style={isLast ? undefined : { borderColor: 'var(--rune-border)' }}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className="font-semibold text-[15px] truncate"
                          style={{ color: 'var(--rune-text)' }}
                        >
                          {char.name}
                        </span>
                        <span
                          className="text-[11px] tabular-nums shrink-0"
                          style={{ color: 'var(--rune-text-subtle)' }}
                        >
                          {timeLabel}
                        </span>
                      </div>
                      <p
                        className="mt-0.5 text-[13px] truncate"
                        style={{ color: 'var(--rune-text-muted)' }}
                      >
                        {lastMsg?.role === 'user' ? `Kamu: ${previewText}` : previewText}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Floating Round Action Button: Karakter Baru */}
      <button
        type="button"
        onClick={onCreateCharacter}
        aria-label="Buat karakter baru"
        title="Karakter baru"
        className="absolute bottom-5 right-5 w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 hover:scale-[1.03] cursor-pointer"
        style={{
          backgroundColor: 'var(--rune-accent)',
          color: 'var(--rune-accent-text)',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
        }}
      >
        <Plus className="w-6 h-6" strokeWidth={2.2} />
      </button>
    </aside>
  );
}
