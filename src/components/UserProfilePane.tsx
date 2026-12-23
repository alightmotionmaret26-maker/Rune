import { useRef, useState } from 'react';
import { ArrowLeft, Check, Upload } from 'lucide-react';
import type { UserProfile } from '../types';
import { compressImageFile } from '../utils/image';
import { Avatar } from './Avatar';

interface UserProfilePaneProps {
  profile: UserProfile;
  onSave: (profile: UserProfile) => void;
  onBack: () => void;
}

export function UserProfilePane({ profile, onSave, onBack }: UserProfilePaneProps) {
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [description, setDescription] = useState(profile.description);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim() || 'Pengguna',
      avatar,
      description: description.trim(),
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <section className="flex flex-col h-full flex-1 min-w-0" aria-label="Profil Diriku">
      <header
        className="rune-header flex items-center justify-between gap-2 px-3 sm:px-5 h-[60px] shrink-0 border-b"
        style={{ borderColor: 'var(--rune-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: 'var(--rune-text)' }}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-semibold truncate">Profil Diriku</h2>
        </div>

        <button
          type="submit"
          form="user-profile-form"
          className="min-h-[38px] px-4 py-1.5 rounded-xl text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          style={{
            backgroundColor: 'var(--rune-accent)',
            color: 'var(--rune-accent-text)',
          }}
        >
          {saved && <Check className="w-4 h-4" />}
          <span>{saved ? 'Tersimpan' : 'Simpan'}</span>
        </button>
      </header>

      <form
        id="user-profile-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto rune-scrollbar px-4 sm:px-8 py-6"
      >
        <div className="max-w-xl mx-auto space-y-6">
          <div className="flex flex-col items-center text-center gap-3">
            <Avatar src={avatar} name={name || 'Diriku'} size="xl" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--rune-hover)',
                  color: 'var(--rune-text)',
                  border: '1px solid var(--rune-border)',
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Ubah foto</span>
              </button>
              {avatar && (
                <button
                  type="button"
                  onClick={() => setAvatar('')}
                  className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
                  style={{ color: 'var(--rune-text-muted)' }}
                >
                  Hapus
                </button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUpload}
            />
          </div>

          {error && (
            <p className="text-sm text-center" style={{ color: 'var(--rune-danger)' }} role="alert">
              {error}
            </p>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="my-name" className="block text-sm font-medium mb-1.5">
                Nama panggilan
              </label>
              <input
                id="my-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama yang dikenal oleh karakter"
                className="w-full min-h-[44px] rounded-xl px-3.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--rune-input)',
                  color: 'var(--rune-text)',
                  border: '1px solid var(--rune-border)',
                }}
              />
            </div>

            <div>
              <label htmlFor="my-description" className="block text-sm font-medium mb-1.5">
                Deskripsi singkat
              </label>
              <textarea
                id="my-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Ceritakan sedikit tentang dirimu dalam dunia roleplay agar karakter lebih mengenalmu."
                className="w-full rounded-xl p-3.5 text-sm leading-relaxed outline-none resize-y"
                style={{
                  backgroundColor: 'var(--rune-input)',
                  color: 'var(--rune-text)',
                  border: '1px solid var(--rune-border)',
                }}
              />
            </div>
          </div>

          <p className="text-xs leading-relaxed" style={{ color: 'var(--rune-text-muted)' }}>
            Profil ini otomatis disertakan dalam instruksi percakapan untuk setiap karakter dan
            disimpan di <span className="font-mono">Rune/profil.json</span>.
          </p>
        </div>
      </form>
    </section>
  );
}
