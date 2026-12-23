import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ApiProfile } from '../types';
import { normalizeBaseUrl } from '../utils/roleplay';

interface ApiProfilesPaneProps {
  profiles: ApiProfile[];
  onBack: () => void;
  onSaveProfile: (profile: {
    id?: string;
    name: string;
    baseUrl: string;
    model: string;
    apiKey?: string;
  }) => Promise<void>;
  onDeleteProfile: (id: string) => Promise<void>;
}

export function ApiProfilesPane({
  profiles,
  onBack,
  onSaveProfile,
  onDeleteProfile,
}: ApiProfilesPaneProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isFormOpen = creating || editingId !== null;

  const openCreate = () => {
    setCreating(true);
    setEditingId(null);
    setName('');
    setBaseUrl('');
    setApiKey('');
    setModel('');
    setShowKey(false);
    setError(null);
  };

  const openEdit = (profile: ApiProfile) => {
    setCreating(false);
    setEditingId(profile.id);
    setName(profile.name);
    setBaseUrl(profile.baseUrl);
    setApiKey('');
    setModel(profile.model);
    setShowKey(false);
    setError(null);
  };

  const closeForm = () => {
    setCreating(false);
    setEditingId(null);
    setApiKey('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama profil wajib diisi.');
      return;
    }
    const cleanBaseUrl = normalizeBaseUrl(baseUrl);
    if (!cleanBaseUrl || !cleanBaseUrl.startsWith('http')) {
      setError('Base URL harus diawali dengan https:// atau http://.');
      return;
    }
    if (!model.trim()) {
      setError('Nama model wajib diisi.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSaveProfile({
        id: editingId ?? undefined,
        name: name.trim(),
        baseUrl: cleanBaseUrl,
        model: model.trim(),
        apiKey: apiKey.trim() ? apiKey.trim() : undefined,
      });
      setNotice('Profil API disimpan. Kunci dienkripsi di penyimpanan lokal perangkat.');
      closeForm();
      window.setTimeout(() => setNotice(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil API.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="flex flex-col h-full flex-1 min-w-0" aria-label="Profil API">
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
          <h2 className="text-base font-semibold truncate">Profil API</h2>
        </div>

        {!isFormOpen && (
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--rune-accent)',
              color: 'var(--rune-accent-text)',
            }}
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto rune-scrollbar px-4 sm:px-8 py-6">
        <div className="max-w-2xl mx-auto space-y-5 pb-8">
          <p className="text-sm leading-relaxed" style={{ color: 'var(--rune-text-muted)' }}>
            Tambahkan layanan AI yang kompatibel dengan format OpenAI (<span className="font-mono text-xs">/chat/completions</span>).
            API key disimpan terenkripsi di perangkat ini dan tidak pernah dimasukkan ke dalam folder
            Rune atau file cadangan.
          </p>

          {notice && (
            <div
              className="rounded-xl px-4 py-3 text-xs"
              style={{
                backgroundColor: 'var(--rune-accent-soft)',
                color: 'var(--rune-text)',
              }}
            >
              {notice}
            </div>
          )}

          {isFormOpen ? (
            <form onSubmit={handleSubmit} className="rune-panel rounded-2xl p-5 space-y-4">
              <h3 className="text-base font-semibold">
                {creating ? 'Profil API Baru' : 'Edit Profil API'}
              </h3>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl px-3.5 py-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--rune-danger-soft)',
                    color: 'var(--rune-danger)',
                  }}
                >
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="api-name" className="block text-sm font-medium mb-1.5">
                  Nama profil
                </label>
                <input
                  id="api-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Gemini Pribadi atau OpenRouter"
                  className="w-full min-h-[44px] rounded-xl px-3.5 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--rune-input)',
                    color: 'var(--rune-text)',
                    border: '1px solid var(--rune-border)',
                  }}
                />
              </div>

              <div>
                <label htmlFor="api-baseurl" className="block text-sm font-medium mb-1.5">
                  Base URL
                </label>
                <input
                  id="api-baseurl"
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://openrouter.ai/api/v1"
                  className="w-full min-h-[44px] rounded-xl px-3.5 text-sm font-mono outline-none"
                  style={{
                    backgroundColor: 'var(--rune-input)',
                    color: 'var(--rune-text)',
                    border: '1px solid var(--rune-border)',
                  }}
                />
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setBaseUrl('https://generativelanguage.googleapis.com/v1beta/openai');
                      if (!model) setModel('gemini-2.5-flash');
                    }}
                    className="underline cursor-pointer"
                    style={{ color: 'var(--rune-accent)' }}
                  >
                    Isi contoh Gemini
                  </button>
                  <span style={{ color: 'var(--rune-text-subtle)' }}>·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setBaseUrl('https://openrouter.ai/api/v1');
                      if (!model) setModel('google/gemini-2.5-flash');
                    }}
                    className="underline cursor-pointer"
                    style={{ color: 'var(--rune-accent)' }}
                  >
                    Isi contoh OpenRouter
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="api-key" className="block text-sm font-medium mb-1.5">
                  API Key
                </label>
                <div className="relative">
                  <input
                    id="api-key"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    autoComplete="off"
                    placeholder={
                      editingId
                        ? 'Kosongkan bila tidak ingin mengganti key tersimpan'
                        : 'Tempel API key di sini'
                    }
                    className="w-full min-h-[44px] rounded-xl pl-3.5 pr-12 text-sm font-mono outline-none"
                    style={{
                      backgroundColor: 'var(--rune-input)',
                      color: 'var(--rune-text)',
                      border: '1px solid var(--rune-border)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    aria-label={showKey ? 'Sembunyikan API key' : 'Tampilkan API key'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ color: 'var(--rune-text-muted)' }}
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="api-model" className="block text-sm font-medium mb-1.5">
                  Nama model
                </label>
                <input
                  id="api-model"
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Contoh: gemini-2.5-flash atau openai/gpt-4.1-mini"
                  className="w-full min-h-[44px] rounded-xl px-3.5 text-sm font-mono outline-none"
                  style={{
                    backgroundColor: 'var(--rune-input)',
                    color: 'var(--rune-text)',
                    border: '1px solid var(--rune-border)',
                  }}
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium cursor-pointer"
                  style={{
                    backgroundColor: 'var(--rune-hover)',
                    color: 'var(--rune-text)',
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-medium disabled:opacity-50 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--rune-accent)',
                    color: 'var(--rune-accent-text)',
                  }}
                >
                  {saving ? 'Menyimpan…' : 'Simpan profil'}
                </button>
              </div>
            </form>
          ) : (
            <div className="rune-panel rune-divide rounded-2xl overflow-hidden">
              {profiles.map((profile) => (
                <div
                  key={profile.id}
                  className="p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{profile.name}</div>
                    <div
                      className="text-xs font-mono truncate mt-0.5"
                      style={{ color: 'var(--rune-text-muted)' }}
                    >
                      {profile.model}
                    </div>
                    <div
                      className="text-xs mt-1 truncate"
                      style={{ color: 'var(--rune-text-subtle)' }}
                    >
                      {profile.baseUrl} ·{' '}
                      <span
                        style={{
                          color: profile.hasKey ? 'var(--rune-accent)' : 'var(--rune-warn)',
                        }}
                      >
                        {profile.hasKey ? 'API key tersimpan' : 'API key belum diisi'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(profile)}
                      aria-label={`Edit ${profile.name}`}
                      className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
                      style={{ color: 'var(--rune-text-muted)' }}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {profiles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(profile.id)}
                        aria-label={`Hapus ${profile.name}`}
                        className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
                        style={{ color: 'var(--rune-danger)' }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
