import { ArrowLeft, Brain, Image as ImageIcon, Pencil, Trash2 } from 'lucide-react';
import type { ApiProfile, Character, CharacterMemory } from '../types';
import { WALLPAPER_PRESETS } from '../data/seed';
import { countWords } from '../utils/roleplay';
import { Avatar } from './Avatar';
import { RoleplayText } from './RoleplayText';

interface CharacterProfilePaneProps {
  character: Character;
  apiProfile?: ApiProfile;
  memory: CharacterMemory;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenMemory: () => void;
  onOpenWallpaper: () => void;
}

export function CharacterProfilePane({
  character,
  apiProfile,
  memory,
  onBack,
  onEdit,
  onDelete,
  onOpenMemory,
  onOpenWallpaper,
}: CharacterProfilePaneProps) {
  const preset = WALLPAPER_PRESETS.find((p) => p.id === character.wallpaper);
  const wallpaperLabel =
    preset?.label ?? (character.wallpaper.startsWith('data:image') ? 'Gambar kustom' : 'Bawaan tema');

  return (
    <section
      className="flex flex-col h-full flex-1 min-w-0"
      aria-label={`Profil karakter ${character.name}`}
    >
      <header
        className="rune-header flex items-center justify-between gap-2 px-3 sm:px-5 h-[60px] shrink-0 border-b"
        style={{ borderColor: 'var(--rune-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke ruang chat"
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: 'var(--rune-text)' }}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-semibold truncate">Profil Karakter</h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--rune-accent)',
              color: 'var(--rune-accent-text)',
            }}
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto rune-scrollbar px-4 sm:px-8 py-6">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Header Hero */}
          <div className="flex flex-col items-center text-center py-4">
            <Avatar src={character.avatar} name={character.name} size="xl" />
            <h3 className="mt-4 text-2xl font-bold tracking-tight">{character.name}</h3>
            <p className="mt-1 text-sm" style={{ color: 'var(--rune-text-muted)' }}>
              {apiProfile?.name || 'Profil API belum dipilih'}
              {apiProfile?.model ? ` · ${apiProfile.model}` : ''}
            </p>
          </div>

          {/* Info Sections */}
          <div className="rune-panel rune-divide rounded-2xl overflow-hidden">
            <div className="p-5">
              <div className="text-xs font-medium" style={{ color: 'var(--rune-text-subtle)' }}>
                Sifat
              </div>
              <p className="mt-1.5 text-sm leading-relaxed">
                {character.traits || 'Belum diisi.'}
              </p>
            </div>

            <div className="p-5">
              <div className="text-xs font-medium" style={{ color: 'var(--rune-text-subtle)' }}>
                Latar cerita
              </div>
              <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap">
                {character.backstory || 'Belum diisi.'}
              </p>
            </div>

            <div className="p-5">
              <div className="text-xs font-medium" style={{ color: 'var(--rune-text-subtle)' }}>
                Sapaan pembuka
              </div>
              <div className="mt-1.5 text-sm leading-relaxed">
                {character.greeting ? (
                  <RoleplayText text={character.greeting} sender="assistant" />
                ) : (
                  <span style={{ color: 'var(--rune-text-muted)' }}>Belum diisi.</span>
                )}
              </div>
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium" style={{ color: 'var(--rune-text-subtle)' }}>
                  Wallpaper chat
                </div>
                <p className="mt-1 text-sm font-medium">{wallpaperLabel}</p>
              </div>
              <button
                type="button"
                onClick={onOpenWallpaper}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: 'var(--rune-hover)',
                  color: 'var(--rune-text)',
                }}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Ganti</span>
              </button>
            </div>

            <div className="p-5" style={{ borderColor: 'var(--rune-border)' }}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-medium" style={{ color: 'var(--rune-text-subtle)' }}>
                    Ingatan jangka panjang
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--rune-text-muted)' }}>
                    {countWords(memory.summary)} kata tersimpan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenMemory}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: 'var(--rune-hover)',
                    color: 'var(--rune-text)',
                  }}
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span>Kelola</span>
                </button>
              </div>
              <p
                className="mt-2.5 text-sm leading-relaxed whitespace-pre-wrap"
                style={{ color: memory.summary ? 'var(--rune-text)' : 'var(--rune-text-muted)' }}
              >
                {memory.summary || 'Belum ada ringkasan ingatan untuk karakter ini.'}
              </p>
            </div>
          </div>

          {/* Delete button */}
          <div className="pt-2 pb-8 flex justify-center">
            <button
              type="button"
              onClick={onDelete}
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: 'var(--rune-danger-soft)',
                color: 'var(--rune-danger)',
              }}
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus karakter</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
