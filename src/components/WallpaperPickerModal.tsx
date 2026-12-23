import { useRef, useState } from 'react';
import { Check, Upload, X } from 'lucide-react';
import { WALLPAPER_PRESETS } from '../data/seed';
import { compressImageFile } from '../utils/image';

interface WallpaperPickerModalProps {
  open: boolean;
  currentWallpaper: string;
  onSelect: (wallpaper: string) => void;
  onClose: () => void;
}

export function WallpaperPickerModal({
  open,
  currentWallpaper,
  onSelect,
  onClose,
}: WallpaperPickerModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file, 900, 1600, 0.78);
      onSelect(compressed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat wallpaper.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'rgba(6, 12, 18, 0.6)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallpaper-modal-title"
      onClick={onClose}
    >
      <div
        className="rune-popover w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5"
        style={{ color: 'var(--rune-text)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-3 border-b" style={{ borderColor: 'var(--rune-border)' }}>
          <h2 id="wallpaper-modal-title" className="text-base font-semibold">
            Pilih Wallpaper Chat
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pilihan wallpaper"
            className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
            style={{ color: 'var(--rune-text-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 mt-4">
          {WALLPAPER_PRESETS.map((preset) => {
            const active = currentWallpaper === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onSelect(preset.id);
                  onClose();
                }}
                className="group relative aspect-[3/4] rounded-xl overflow-hidden text-left transition-transform active:scale-[0.98] cursor-pointer"
                style={{
                  border: active
                    ? '2px solid var(--rune-accent)'
                    : '1px solid var(--rune-border)',
                  background:
                    preset.kind === 'gradient'
                      ? preset.value
                      : preset.kind === 'default'
                        ? 'var(--rune-bg)'
                        : 'var(--rune-surface-alt)',
                }}
              >
                {preset.kind === 'image' && (
                  <img
                    src={preset.value}
                    alt={preset.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
                {preset.kind === 'default' && (
                  <div
                    className="w-full h-full"
                    style={{
                      backgroundImage: 'var(--rune-bg-gradient)',
                      backgroundColor: 'var(--rune-bg)',
                    }}
                  />
                )}
                <div
                  className="absolute inset-x-0 bottom-0 p-2 text-[11px] font-medium text-white"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0) 100%)',
                  }}
                >
                  {preset.label}
                </div>
                {active && (
                  <span
                    className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--rune-accent)',
                      color: 'var(--rune-accent-text)',
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />

        {error && (
          <p className="mt-3 text-xs" style={{ color: 'var(--rune-danger)' }} role="alert">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="mt-4 w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
          style={{
            backgroundColor: 'var(--rune-hover)',
            color: 'var(--rune-text)',
            border: '1px solid var(--rune-border)',
          }}
        >
          <Upload className="w-4 h-4" />
          <span>Unggah dari perangkat</span>
        </button>
      </div>
    </div>
  );
}
