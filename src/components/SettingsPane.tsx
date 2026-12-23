import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Download,
  FolderOpen,
  KeyRound,
  Upload,
  UserRound,
} from 'lucide-react';
import type { AppSettings, FontSizeId, ThemeId } from '../types';
import { isFolderAccessSupported } from '../services/storage';
import { formatDateDivider, formatMessageTime } from '../utils/roleplay';

interface SettingsPaneProps {
  settings: AppSettings;
  apiProfileCount: number;
  storageNotice: string | null;
  storageError: string | null;
  onBack: () => void;
  onChangeTheme: (theme: ThemeId) => void;
  onChangeFontSize: (fontSize: FontSizeId) => void;
  onOpenUserProfile: () => void;
  onOpenApiProfiles: () => void;
  onPickFolder: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

const THEME_OPTIONS: Array<{
  id: ThemeId;
  label: string;
  description: string;
  preview: string;
}> = [
  {
    id: 'terang',
    label: 'Terang',
    description: 'Bersih dan nyaman di siang hari',
    preview: 'linear-gradient(135deg, #F3F5F4 0%, #DDF2EE 100%)',
  },
  {
    id: 'gelap',
    label: 'Gelap',
    description: 'Redup dan hangat untuk malam hari',
    preview: 'linear-gradient(135deg, #0E1318 0%, #1C2630 100%)',
  },
  {
    id: 'biru',
    label: 'Biru',
    description: 'Nuansa biru malam yang tenang',
    preview: 'linear-gradient(135deg, #0D1C33 0%, #1C4775 100%)',
  },
  {
    id: 'glass',
    label: 'Liquid Glass',
    description: 'Panel semi-transparan di atas gradasi',
    preview:
      'radial-gradient(circle at 20% 20%, rgba(116,216,210,0.7), transparent 60%), linear-gradient(135deg, #102436 0%, #2B2F4B 100%)',
  },
];

const FONT_SIZE_OPTIONS: Array<{ id: FontSizeId; label: string }> = [
  { id: 'kecil', label: 'Kecil' },
  { id: 'sedang', label: 'Sedang' },
  { id: 'besar', label: 'Besar' },
];

export function SettingsPane({
  settings,
  apiProfileCount,
  storageNotice,
  storageError,
  onBack,
  onChangeTheme,
  onChangeFontSize,
  onOpenUserProfile,
  onOpenApiProfiles,
  onPickFolder,
  onExportBackup,
  onImportBackup,
}: SettingsPaneProps) {
  const importRef = useRef<HTMLInputElement>(null);
  const [folderSupported] = useState(() => isFolderAccessSupported());

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onImportBackup(file);
    e.target.value = '';
  };

  return (
    <section className="flex flex-col h-full flex-1 min-w-0" aria-label="Pengaturan">
      <header
        className="rune-header flex items-center gap-2 px-3 sm:px-5 h-[60px] shrink-0 border-b"
        style={{ borderColor: 'var(--rune-border)' }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          style={{ color: 'var(--rune-text)' }}
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base font-semibold truncate">Pengaturan</h2>
      </header>

      <div className="flex-1 overflow-y-auto rune-scrollbar px-4 sm:px-8 py-5">
        <div className="max-w-2xl mx-auto space-y-4 pb-6">
          {/* Tema */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold">Tema tampilan</h3>
            <div className="grid grid-cols-2 gap-3">
              {THEME_OPTIONS.map((option) => {
                const active = settings.theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onChangeTheme(option.id)}
                    aria-pressed={active}
                    className="rune-panel rounded-2xl p-3 text-left transition-transform active:scale-[0.98] cursor-pointer"
                    style={{
                      border: active
                        ? '2px solid var(--rune-accent)'
                        : '1px solid var(--rune-border)',
                    }}
                  >
                    <div
                      className="h-10 w-full rounded-xl mb-2"
                      style={{
                        background: option.preview,
                        border: '1px solid rgba(255,255,255,0.16)',
                      }}
                    />
                    <div className="text-sm font-semibold">{option.label}</div>
                    <div
                      className="text-xs mt-0.5 leading-snug"
                      style={{ color: 'var(--rune-text-muted)' }}
                    >
                      {option.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ukuran Huruf */}
          <div className="rune-panel rounded-2xl p-4 space-y-2.5">
            <div>
              <h3 className="text-sm font-semibold">Ukuran huruf chat</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--rune-text-muted)' }}>
                Berlaku untuk seluruh gelembung percakapan.
              </p>
            </div>
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-xl"
              style={{ backgroundColor: 'var(--rune-hover)' }}
            >
              {FONT_SIZE_OPTIONS.map((item) => {
                const active = settings.fontSize === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeFontSize(item.id)}
                    aria-pressed={active}
                    className="min-h-[38px] rounded-lg text-sm font-medium transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--rune-accent)' : 'transparent',
                      color: active ? 'var(--rune-accent-text)' : 'var(--rune-text)',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Profil & API links */}
          <div className="rune-panel rune-divide rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={onOpenUserProfile}
              className="w-full flex items-center justify-between gap-4 p-4 text-left cursor-pointer"
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.backgroundColor = 'transparent')
              }
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <UserRound className="w-5 h-5 shrink-0" style={{ color: 'var(--rune-accent)' }} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">Profil Diriku</span>
                  <span className="block text-xs truncate" style={{ color: 'var(--rune-text-muted)' }}>
                    Nama, foto, dan deskripsi untuk roleplay
                  </span>
                </span>
              </span>
              <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--rune-text-subtle)' }} />
            </button>

            <button
              type="button"
              onClick={onOpenApiProfiles}
              className="w-full flex items-center justify-between gap-4 p-4 text-left cursor-pointer"
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = 'var(--rune-hover)')
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.backgroundColor = 'transparent')
              }
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <KeyRound className="w-5 h-5 shrink-0" style={{ color: 'var(--rune-accent)' }} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">Profil API</span>
                  <span className="block text-xs truncate" style={{ color: 'var(--rune-text-muted)' }}>
                    {apiProfileCount} profil tersimpan · kunci terenkripsi di perangkat
                  </span>
                </span>
              </span>
              <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--rune-text-subtle)' }} />
            </button>
          </div>

          {/* Folder Data */}
          <div className="rune-panel rounded-2xl p-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Folder data Rune</h3>
              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--rune-text-muted)' }}>
                Data karakter, chat, dan ingatan disimpan secara lokal dengan struktur{' '}
                <span className="font-mono">Rune/karakter/&lt;id&gt;/</span> dan cadangan{' '}
                <span className="font-mono">.bak</span>. API key tidak pernah ikut disimpan di folder
                atau file ekspor.
              </p>
            </div>

            <div className="text-xs space-y-1" style={{ color: 'var(--rune-text-muted)' }}>
              <div>
                Folder aktif:{' '}
                <span className="font-medium" style={{ color: 'var(--rune-text)' }}>
                  {settings.folderName || 'Penyimpanan lokal perangkat'}
                </span>
              </div>
              {settings.lastSavedAt && (
                <div>
                  Tersimpan terakhir: {formatDateDivider(settings.lastSavedAt)},{' '}
                  {formatMessageTime(settings.lastSavedAt)}
                </div>
              )}
            </div>

            {storageNotice && (
              <div
                className="rounded-xl px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--rune-accent-soft)',
                  color: 'var(--rune-text)',
                }}
              >
                {storageNotice}
              </div>
            )}

            {storageError && (
              <div
                className="rounded-xl px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--rune-danger-soft)',
                  color: 'var(--rune-danger)',
                }}
                role="alert"
              >
                {storageError}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {folderSupported && (
                <button
                  type="button"
                  onClick={onPickFolder}
                  className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: 'var(--rune-accent)',
                    color: 'var(--rune-accent-text)',
                  }}
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>{settings.folderName ? 'Ganti folder Rune' : 'Pilih folder Rune'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onExportBackup}
                className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: 'var(--rune-hover)',
                  color: 'var(--rune-text)',
                  border: '1px solid var(--rune-border)',
                }}
              >
                <Download className="w-4 h-4" />
                <span>Ekspor JSON</span>
              </button>

              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: 'var(--rune-hover)',
                  color: 'var(--rune-text)',
                  border: '1px solid var(--rune-border)',
                }}
              >
                <Upload className="w-4 h-4" />
                <span>Impor JSON</span>
              </button>

              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleImportFile}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
