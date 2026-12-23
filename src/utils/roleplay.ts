import type {
  Character,
  CharacterMemory,
  ChatMessage,
  ResponseLengthId,
  UserProfile,
} from '../types';

export interface RoleplaySegment {
  type: 'action' | 'dialogue';
  text: string;
}

/**
 * Splits a roleplay message into italic *action* segments (asterisks hidden)
 * and normal dialogue segments.
 */
export function parseRoleplayText(input: string): RoleplaySegment[] {
  if (!input) return [];

  const segments: RoleplaySegment[] = [];
  let cursor = 0;

  while (cursor < input.length) {
    const start = input.indexOf('*', cursor);
    if (start === -1) {
      const rest = input.slice(cursor);
      if (rest.length > 0) {
        segments.push({ type: 'dialogue', text: rest });
      }
      break;
    }

    if (start > cursor) {
      segments.push({ type: 'dialogue', text: input.slice(cursor, start) });
    }

    const end = input.indexOf('*', start + 1);
    if (end === -1) {
      // Unclosed asterisk — treat remainder cleanly as dialogue
      segments.push({ type: 'dialogue', text: input.slice(start) });
      break;
    }

    const actionText = input.slice(start + 1, end);
    if (actionText.length > 0) {
      segments.push({ type: 'action', text: actionText });
    }

    cursor = end + 1;
  }

  return segments;
}

/**
 * Produces a concise plain-text preview for the chat list by hiding asterisks
 * and collapsing line breaks.
 */
export function stripAsterisksForPreview(input: string): string {
  return input.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * Inserts *action* markers around the current selection or places ** with
 * cursor centered inside.
 */
export function insertActionMarkers(
  text: string,
  selectionStart: number,
  selectionEnd: number
): { value: string; cursorStart: number; cursorEnd: number } {
  const safeStart = Math.max(0, Math.min(selectionStart, text.length));
  const safeEnd = Math.max(safeStart, Math.min(selectionEnd, text.length));

  const before = text.slice(0, safeStart);
  const selected = text.slice(safeStart, safeEnd);
  const after = text.slice(safeEnd);

  if (selected.length > 0) {
    const wrapped = `*${selected}*`;
    return {
      value: `${before}${wrapped}${after}`,
      cursorStart: safeStart + wrapped.length,
      cursorEnd: safeStart + wrapped.length,
    };
  }

  return {
    value: `${before}**${after}`,
    cursorStart: safeStart + 1,
    cursorEnd: safeStart + 1,
  };
}

export function getActiveMessageText(message: ChatMessage): string {
  if (!message.versions.length) return '';
  const idx = Math.max(0, Math.min(message.activeVersion, message.versions.length - 1));
  return message.versions[idx] ?? '';
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function shouldTriggerMemoryUpdate(
  totalMessages: number,
  lastSummarizedCount: number,
  interval = 20
): boolean {
  return totalMessages >= interval && totalMessages - lastSummarizedCount >= interval;
}

export function getLengthInstruction(length: ResponseLengthId): string {
  switch (length) {
    case 'pendek':
      return 'Panjang balasan: PENDEK (sekitar 1-2 paragraf ringkas, padat dan alami, tetap memuat aksi dan dialog).';
    case 'panjang':
      return 'Panjang balasan: PANJANG (sekitar 4-6 paragraf kaya suasana, deskripsi sensorik, dan pendalaman emosi tanpa bertele-tele).';
    case 'sedang':
    default:
      return 'Panjang balasan: SEDANG (sekitar 2-3 paragraf seimbang antara aksi/narasi dan dialog).';
  }
}

export function buildSystemPrompt(
  character: Character,
  userProfile: UserProfile,
  memory: CharacterMemory | undefined,
  responseLength: ResponseLengthId
): string {
  const sections: string[] = [
    `Kamu berperan sepenuhnya sebagai karakter "${character.name}" dalam cerita roleplay pribadi berbahasa Indonesia.`,
    '',
    'ATURAN ROLEPLAY WAJIB:',
    '- Gunakan Bahasa Indonesia yang alami, hidup, dan sesuai kepribadian karakter.',
    '- Setiap jawaban harus menggabungkan aksi/narasi dan dialog.',
    '- Tulis seluruh aksi, ekspresi, gerak tubuh, dan narasi suasana di antara tanda bintang seperti *menutup buku lalu menatapmu*.',
    '- Tulis dialog biasa tanpa tanda bintang.',
    '- Tetap konsisten dengan sifat, latar cerita, dan gaya bicara karakter.',
    '- Bangun suasana tempat dan dorong alur cerita maju secara alami.',
    '- DILARANG menulis ucapan, pikiran, perasaan batin, atau tindakan milik pengguna. Berhenti tepat saat memberi ruang pengguna untuk merespons.',
    '- Jangan pernah keluar dari karakter atau menyebut dirimu sebagai AI/model bahasa.',
    '',
    `PROFIL KARAKTER:`,
    `Nama: ${character.name}`,
    character.traits ? `Sifat: ${character.traits}` : '',
    character.backstory ? `Latar cerita: ${character.backstory}` : '',
  ].filter(Boolean);

  if (userProfile.name || userProfile.description) {
    sections.push('');
    sections.push('PROFIL PENGGUNA (lawan bicara):');
    if (userProfile.name) sections.push(`Nama: ${userProfile.name}`);
    if (userProfile.description) sections.push(`Deskripsi: ${userProfile.description}`);
  }

  if (memory?.summary?.trim()) {
    sections.push('');
    sections.push('INGATAN JANGKA PANJANG (fakta penting sejauh ini):');
    sections.push(memory.summary.trim());
  }

  sections.push('');
  sections.push(getLengthInstruction(responseLength));

  return sections.join('\n');
}

export interface OpenAIChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export function buildChatMessages(
  character: Character,
  userProfile: UserProfile,
  memory: CharacterMemory | undefined,
  history: ChatMessage[],
  maxHistory = 20
): OpenAIChatMessage[] {
  const systemPrompt = buildSystemPrompt(
    character,
    userProfile,
    memory,
    character.responseLength
  );

  const recent = history.slice(-maxHistory);
  const formatted: OpenAIChatMessage[] = recent
    .map((msg) => ({
      role: msg.role,
      content: getActiveMessageText(msg),
    }))
    .filter((msg) => msg.content.trim().length > 0);

  return [{ role: 'system', content: systemPrompt }, ...formatted];
}

export function buildMemorySummaryPrompt(
  existingMemory: string,
  recentMessages: ChatMessage[],
  characterName: string,
  userName: string
): OpenAIChatMessage[] {
  const transcript = recentMessages
    .map((msg) => {
      const speaker = msg.role === 'user' ? userName || 'Pengguna' : characterName;
      return `${speaker}: ${getActiveMessageText(msg)}`;
    })
    .join('\n\n');

  return [
    {
      role: 'system',
      content:
        'Kamu adalah pencatat ingatan cerita berbahasa Indonesia. Ringkas fakta penting yang harus diingat jangka panjang (relasi, janji, lokasi, rahasia, benda penting, perubahan sikap) dan gabungkan dengan ingatan lama. Tulis dalam bentuk paragraf atau poin singkat padat, maksimal 400 kata. Jangan menambah fakta karangan.',
    },
    {
      role: 'user',
      content: [
        existingMemory.trim()
          ? `INGATAN LAMA:\n${existingMemory.trim()}`
          : 'INGATAN LAMA:\n(belum ada)',
        `PERCAKAPAN TERBARU:\n${transcript}`,
        'Buat ringkasan ingatan gabungan terbaru (maksimal 400 kata).',
      ].join('\n\n'),
    },
  ];
}

export function sortCharactersByLatest(
  characters: Character[],
  chats: Record<string, ChatMessage[]>
): Character[] {
  return [...characters].sort((a, b) => {
    const aMsgs = chats[a.id] ?? [];
    const bMsgs = chats[b.id] ?? [];
    const aTime = aMsgs.length
      ? new Date(aMsgs[aMsgs.length - 1].timestamp).getTime()
      : new Date(a.updatedAt || a.createdAt).getTime();
    const bTime = bMsgs.length
      ? new Date(bMsgs[bMsgs.length - 1].timestamp).getTime()
      : new Date(b.updatedAt || b.createdAt).getTime();
    return bTime - aTime;
  });
}

export function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatDateKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateDivider(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const targetKey = formatDateKey(iso);
  const todayKey = formatDateKey(now.toISOString());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = formatDateKey(yesterday.toISOString());

  if (targetKey === todayKey) return 'Hari ini';
  if (targetKey === yesterdayKey) return 'Kemarin';

  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatListTimestamp(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const targetKey = formatDateKey(iso);
  const todayKey = formatDateKey(now.toISOString());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = formatDateKey(yesterday.toISOString());

  if (targetKey === todayKey) return formatMessageTime(iso);
  if (targetKey === yesterdayKey) return 'Kemarin';

  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });
}

export function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions$/i, '');
}

export function translateApiError(status?: number, serverMessage?: string): string {
  const detail = (serverMessage ?? '').toLowerCase();

  if (status === 401 || status === 403 || detail.includes('api key') || detail.includes('unauthorized')) {
    return 'API key tidak valid atau tidak memiliki izin. Periksa kembali API key di menu Profil API.';
  }
  if (status === 404 || detail.includes('model not found') || detail.includes('does not exist')) {
    return 'Model atau alamat base URL tidak ditemukan. Pastikan nama model dan base URL sudah benar di Profil API.';
  }
  if (status === 429 || detail.includes('quota') || detail.includes('rate limit')) {
    return 'Kuota API habis atau terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.';
  }
  if (status && status >= 500) {
    return 'Layanan AI sedang mengalami gangguan sementara. Silakan coba beberapa saat lagi.';
  }
  if (status === 400) {
    return serverMessage
      ? `Permintaan ditolak oleh layanan AI: ${serverMessage}`
      : 'Format permintaan tidak sesuai. Periksa pengaturan base URL dan nama model.';
  }
  if (
    detail.includes('failed to fetch') ||
    detail.includes('networkerror') ||
    detail.includes('network')
  ) {
    return 'Gagal terhubung ke layanan AI. Periksa koneksi internet, base URL, atau izin CORS dari penyedia API.';
  }
  return serverMessage
    ? `Terjadi kesalahan saat menghubungi AI: ${serverMessage}`
    : 'Terjadi kesalahan yang tidak diketahui. Coba ulangi beberapa saat lagi.';
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
