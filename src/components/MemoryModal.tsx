import { useEffect, useState } from 'react';
import { RefreshCw, Trash2, X } from 'lucide-react';
import type { CharacterMemory } from '../types';
import { countWords, formatDateDivider, formatMessageTime } from '../utils/roleplay';

interface MemoryModalProps {
  open: boolean;
  characterName: string;
  memory: CharacterMemory;
  totalMessages: number;
  isSummarizing: boolean;
  summarizeError: string | null;
  onSave: (summary: string) => void;
  onClear: () => void;
  onSummarizeNow: () => void;
  onClose: () => void;
}

export function MemoryModal({
  open,
  characterName,
  memory,
  totalMessages,
  isSummarizing,
  summarizeError,
  onSave,
  onClear,
  onSummarizeNow,
  onClose,
}: MemoryModalProps) {
  const [draft, setDraft] = useState(memory.summary);

  useEffect(() => {
    if (open) setDraft(memory.summary);
  }, [open, memory.summary]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const words = countWords(draft);
  const sinceLast = Math.max(0, totalMessages - memory.lastSummarizedCount);
  const remaining = Math.max(0, 20 - sinceLast);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'rgba(6, 12, 18, 0.6)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="memory-modal-title"
      onClick={onClose}
    >
      <div
        className="rune-popover w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl flex flex-col max-h-[88vh]"
        style={{ color: 'var(--rune-text)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between gap-4 px-5 py-4 border-b"
          style={{ borderColor: 'var(--rune-border)' }}
        >
          <div>
            <h2 id="memory-modal-title" className="text-base font-semibold">
              Ingatan Jangka Panjang
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--rune-text-muted)' }}>
              {characterName} · {words} / ~400 kata
              {remaining > 0 ? ` · ${remaining} pesan lagi ke ringkasan otomatis` : ' · siap diringkas'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup ingatan"
            className="w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer"
            style={{ color: 'var(--rune-text-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto rune-scrollbar flex-1 space-y-4">
          <p className="text-sm leading-relaxed" style={{ color: 'var(--rune-text-muted)' }}>
            Setiap 20 pesan, Rune meringkas fakta penting dan menggabungkannya dengan ingatan ini.
            Kamu bisa membaca, mengedit, atau menghapusnya kapan saja.
          </p>

          <div>
            <label htmlFor="memory-textarea" className="sr-only">
              Isi ingatan jangka panjang
            </label>
            <textarea
              id="memory-textarea"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={8}
              placeholder="Belum ada catatan ingatan. Fakta penting dari percakapan akan tersimpan di sini."
              className="w-full rounded-xl p-3.5 text-sm leading-relaxed outline-none resize-y"
              style={{
                backgroundColor: 'var(--rune-input)',
                color: 'var(--rune-text)',
                border: '1px solid var(--rune-border)',
              }}
            />
          </div>

          {memory.updatedAt && (
            <p className="text-xs" style={{ color: 'var(--rune-text-subtle)' }}>
              Terakhir diperbarui: {formatDateDivider(memory.updatedAt)}, {formatMessageTime(memory.updatedAt)}
            </p>
          )}

          {summarizeError && (
            <div
              className="rounded-xl px-3.5 py-2.5 text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--rune-warn-soft)',
                color: 'var(--rune-warn)',
              }}
              role="alert"
            >
              {summarizeError}
            </div>
          )}
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-t"
          style={{ borderColor: 'var(--rune-border)' }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSummarizeNow}
              disabled={isSummarizing || totalMessages === 0}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 cursor-pointer"
              style={{
                backgroundColor: 'var(--rune-hover)',
                color: 'var(--rune-text)',
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSummarizing ? 'animate-spin' : ''}`} />
              <span>{isSummarizing ? 'Meringkas…' : 'Ringkas sekarang'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft('');
                onClear();
              }}
              disabled={!draft.trim() && !memory.summary.trim()}
              aria-label="Hapus ingatan"
              className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40 cursor-pointer"
              style={{
                backgroundColor: 'var(--rune-danger-soft)',
                color: 'var(--rune-danger)',
              }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onSave(draft.trim());
              onClose();
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--rune-accent)',
              color: 'var(--rune-accent-text)',
            }}
          >
            Simpan
          </button>
        </div>
      </div>
    </div>
  );
}
