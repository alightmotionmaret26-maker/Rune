import { useRef, useState } from 'react';
import { ArrowLeft, Upload } from 'lucide-react';
import type { ApiProfile, Character, ResponseLengthId } from '../types';
import { AVATAR_PRESETS, WALLPAPER_PRESETS } from '../data/seed';
import { compressImageFile } from '../utils/image';
import { Avatar } from './Avatar';

interface CharacterFormPaneProps {
  initialCharacter: Character | null;
  apiProfiles: ApiProfile[];
  onSave: (data: Omit<Character, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onCancel: () => void;
}

export function CharacterFormPane({
  initialCharacter,
  apiProfiles,
  onSave,
  onCancel,
}: CharacterFormPaneProps) {
  const isEditing = Boolean(initialCharacter);
  const [name, setName] = useState(initialCharacter?.name ?? '');
  const [avatar, setAvatar] = useState(initialCharacter?.avatar ?? '');
  const [traits, setTraits] = useState(initialCharacter?.traits ?? '');
  const [backstory, setBackstory] = useState(initialCharacter?.backstory ?? '');
  const [greeting, setGreeting] = useState(initialCharacter?.greeting ?? '');
  const [apiProfileId, setApiProfileId] = useState(
    initialCharacter?.apiProfileId ?? apiProfiles[0]?.id ?? ''
  );
  const [wallpaper, setWallpaper] = useState(initialCharacter?.wallpaper ?? 'default');
  const [responseLength, setResponseLength] = useState<ResponseLengthId>(
    initialCharacter?.responseLength ?? 'sedang'
  );
  const [error, setError] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file, 320, 320, 0.84);
      setAvatar(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat foto.');
    } finally {
      e.target.value = '';
    }
  };

  const handleWallpaperUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file, 900, 1600, 0.78);
      setWallpaper(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat wallpaper.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama karakter wajib diisi.');
      return;
    }
    setError(null);
    onSave({
      name: name.trim(),
      avatar,
      traits: traits.trim(),
      backstory: backstory.trim(),
      greeting: greeting.trim(),
      apiProfileId: apiProfileId || apiProfiles[0]?.id || '',
      wallpaper,
      responseLength,
    });
  };

  return (
    <section
      className="flex flex-col h-full flex-1 min-w-0"
      aria-label={isEditing ? 'Edit karakter' : 'Buat karakter baru'}
    >
      <header
        className="rune-header flex items-center justify-between gap-2 px-3 sm:px-5 h-[60px] shrink-0 border-b"
        style={{ borderColor: 'var(--rune-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Batal"
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: 'var(--rune-text)' }}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-semibold truncate">
            {isEditing ? 'Edit Karakter' : 'Karakter Baru'}
          </h2>
        </div>

        <button
          type="submit"
          form="character-form"
          className="min-h-[38px] px-4 py-1.5 rounded-xl text-sm font-medium whitespace-nowrap cursor-pointer"
          style={{
            backgroundColor: 'var(--rune-accent)',
            color: 'var(--rune-accent-text)',
          }}
        >
          Simpan
        </button>
      </header>

      <form
        id="character-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto rune-scrollbar px-4 sm:px-8 py-6"
      >
        <div className="max-w-2xl mx-auto space-y-6 pb-8">
          {error && (
            <div
              role="alert"
              className="rounded-xl px-4 py-3 text-sm"
              style={{
                backgroundColor: 'var(--rune-danger-soft)',
                color: 'var(--rune-danger)',
              }}
            >
              {error}
            </div>
          )}

          {/* Avatar Picker */}
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <Avatar src={avatar} name={name || 'Baru'} size="xl" />
            <div className="space-y-3 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--rune-hover)',
                    color: 'var(--rune-text)',
                    border: '1px solid var(--rune-border)',
                  }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah foto</span>
                </button>
                {avatar && (
                  <button
                    type="button"
                    onClick={() => setAvatar('')}
                    className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--rune-text-muted)' }}
                  >
                    Hapus foto
                  </button>
                )}
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                {AVATAR_PRESETS.map((src, idx) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setAvatar(src)}
                    aria-label={`Pilih foto contoh ${idx + 1}`}
                    className="w-10 h-10 rounded-full overflow-hidden cursor-pointer"
                    style={{
                      border:
                        avatar === src
                          ? '2px solid var(--rune-accent)'
                          : '1px solid var(--rune-border)',
                    }}
                  >
                    <img
                      src={src}
                      alt={`Contoh ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="char-name" className="block text-sm font-medium mb-1.5">
                Nama karakter
              </label>
              <input
                id="char-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Misalnya: Kirana, Arga, Laras…"
                className="w-full min-h-[44px] rounded-xl px-3.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--rune-input)',
                  color: 'var(--rune-text)',
                  border: '1px solid var(--rune-border)',
                }}
              />
            </div>

            <div>
              <label htmlFor="char-traits" className="block text-sm font-medium mb-1.5">
                Sifat dan gaya bicara
              </label>
              <textarea
                id="char-traits"
                value={traits}
                onChange={(e) => setTraits(e.target.value)}
                rows={3}
                placeholder="Contoh: Tenang, sedikit jahil, ramah, berbicara santun dan penuh perhatian."
                className="w-full rounded-xl p-3.5 text-sm leading-relaxed outline-none resize-y"
                style={{
                  backgroundColor: 'var(--rune-input)',
                  color: 'var(--rune-text)',
                  border: '1px solid var(--rune-border)',
                }}
              />
            </div>

            <div>
              <label htmlFor="char-backstory" className="block text-sm font-medium mb-1.5">
                Latar cerita
              </label>
              <textarea
                id="char-backstory"
                value={backstory}
                onChange={(e) => setBackstory(e.target.value)}
                rows={4}
                placeholder="Ceritakan dunia, peran, sejarah, dan hubungan awal karakter denganmu."
                className="w-full rounded-xl p-3.5 text-sm leading-relaxed outline-none resize-y"
                style={{
                  backgroundColor: 'var(--rune-input)',
                  color: 'var(--rune-text)',
                  border: '1px solid var(--rune-border)',
                }}
              />
            </div>

            <div>
              <label htmlFor="char-greeting" className="block text-sm font-medium mb-1.5">
                Sapaan pembuka
              </label>
              <textarea
                id="char-greeting"
                value={greeting}
                onChange={(e) => setGreeting(e.target.value)}
                rows={4}
                placeholder="*menatap ke luar jendela lalu tersenyum tipis* Akhirnya kamu datang juga."
                className="w-full rounded-xl p-3.5 text-sm leading-relaxed outline-none resize-y"
                style={{
                  backgroundColor: 'var(--rune-input)',
                  color: 'var(--rune-text)',
                  border: '1px solid var(--rune-border)',
                }}
              />
              <p className="mt-1.5 text-xs" style={{ color: 'var(--rune-text-muted)' }}>
                Gunakan tanda *bintang* untuk aksi/narasi agar tampil miring saat di ruang chat.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="char-api" className="block text-sm font-medium mb-1.5">
                  Profil API / Model
                </label>
                <select
                  id="char-api"
                  value={apiProfileId}
                  onChange={(e) => setApiProfileId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl px-3.5 text-sm outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--rune-input)',
                    color: 'var(--rune-text)',
                    border: '1px solid var(--rune-border)',
                  }}
                >
                  {apiProfiles.map((p) => (
                    <option key={p.id} value={p.id} style={{ background: '#18212A', color: '#FFFFFF' }}>
                      {p.name} ({p.model || 'tanpa model'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-sm font-medium mb-1.5">Panjang balasan</span>
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-xl min-h-[44px]"
                  style={{
                    backgroundColor: 'var(--rune-input)',
                    border: '1px solid var(--rune-border)',
                  }}
                >
                  {(['pendek', 'sedang', 'panjang'] as ResponseLengthId[]).map((len) => {
                    const active = responseLength === len;
                    const label = len === 'pendek' ? 'Pendek' : len === 'sedang' ? 'Sedang' : 'Panjang';
                    return (
                      <button
                        key={len}
                        type="button"
                        onClick={() => setResponseLength(len)}
                        className="rounded-lg text-xs font-medium transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--rune-accent)' : 'transparent',
                          color: active ? 'var(--rune-accent-text)' : 'var(--rune-text)',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Wallpaper selector */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-sm font-medium">Wallpaper ruang chat</span>
                <button
                  type="button"
                  onClick={() => wallpaperInputRef.current?.click()}
                  className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{ color: 'var(--rune-accent)' }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah sendiri</span>
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {WALLPAPER_PRESETS.map((preset) => {
                  const active = wallpaper === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setWallpaper(preset.id)}
                      className="relative aspect-[3/4] rounded-xl overflow-hidden text-left cursor-pointer"
                      style={{
                        border: active
                          ? '2px solid var(--rune-accent)'
                          : '1px solid var(--rune-border)',
                        background:
                          preset.kind === 'gradient' ? preset.value : 'var(--rune-bg)',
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
                      <span
                        className="absolute inset-x-0 bottom-0 p-1.5 text-[10px] font-medium text-white truncate"
                        style={{
                          background: 'linear-gradient(to top, rgba(0,0,0,0.75), transparent)',
                        }}
                      >
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              <input
                ref={wallpaperInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleWallpaperUpload}
              />
            </div>
          </div>
        </div>
      </form>
    </section>
  );
}
