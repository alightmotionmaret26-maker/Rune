import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChatMessages,
  buildSystemPrompt,
  countWords,
  formatDateDivider,
  insertActionMarkers,
  normalizeBaseUrl,
  parseRoleplayText,
  shouldTriggerMemoryUpdate,
  sortCharactersByLatest,
  stripAsterisksForPreview,
  translateApiError,
} from './roleplay';
import type { Character, ChatMessage, UserProfile } from '../types';

test('parseRoleplayText splits actions and dialogue cleanly and hides asterisks', () => {
  const parsed = parseRoleplayText('*menutup buku lalu menatapmu* Kamu telat lagi.');
  assert.deepEqual(parsed, [
    { type: 'action', text: 'menutup buku lalu menatapmu' },
    { type: 'dialogue', text: ' Kamu telat lagi.' },
  ]);
});

test('parseRoleplayText handles unclosed asterisk safely without dropping text', () => {
  const parsed = parseRoleplayText('Halo *belum selesai');
  assert.deepEqual(parsed, [
    { type: 'dialogue', text: 'Halo ' },
    { type: 'dialogue', text: '*belum selesai' },
  ]);
});

test('stripAsterisksForPreview removes markers and collapses newlines', () => {
  assert.equal(
    stripAsterisksForPreview('*tersenyum tipis*\nSelamat datang kembali.'),
    'tersenyum tipis Selamat datang kembali.'
  );
});

test('insertActionMarkers places cursor inside ** when nothing selected', () => {
  const result = insertActionMarkers('Halo ', 5, 5);
  assert.equal(result.value, 'Halo **');
  assert.equal(result.cursorStart, 6);
  assert.equal(result.cursorEnd, 6);
});

test('insertActionMarkers wraps selected text in single asterisks', () => {
  const result = insertActionMarkers('Ia duduk di kursi', 3, 8);
  assert.equal(result.value, 'Ia *duduk* di kursi');
  assert.equal(result.cursorStart, 10);
});

test('buildSystemPrompt includes roleplay rules, memory, user profile, and length instruction', () => {
  const char: Character = {
    id: 'c1',
    name: 'Kirana',
    avatar: '',
    traits: 'Tenang dan jeli',
    backstory: 'Penjaga arsip tua.',
    greeting: 'Halo.',
    apiProfileId: 'api_1',
    wallpaper: 'default',
    responseLength: 'panjang',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
  const user: UserProfile = { name: 'Rina', avatar: '', description: 'Suka sejarah' };
  const prompt = buildSystemPrompt(
    char,
    user,
    { summary: 'Menemukan kunci perak.', updatedAt: null, lastSummarizedCount: 0 },
    'panjang'
  );
  assert.match(prompt, /Kirana/);
  assert.match(prompt, /DILARANG menulis ucapan, pikiran, perasaan batin, atau tindakan milik pengguna/);
  assert.match(prompt, /Menemukan kunci perak\./);
  assert.match(prompt, /PANJANG/);
  assert.match(prompt, /Rina/);
});

test('buildChatMessages sends system prompt plus at most 20 recent messages using activeVersion', () => {
  const char: Character = {
    id: 'c1',
    name: 'Kirana',
    avatar: '',
    traits: '',
    backstory: '',
    greeting: '',
    apiProfileId: 'api_1',
    wallpaper: 'default',
    responseLength: 'sedang',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
  const user: UserProfile = { name: 'Aji', avatar: '', description: '' };
  const history: ChatMessage[] = Array.from({ length: 25 }, (_, i) => ({
    id: `m_${i}`,
    role: i % 2 === 0 ? 'user' : 'assistant',
    versions: [`versi lama ${i}`, `versi aktif ${i}`],
    activeVersion: 1,
    timestamp: new Date(2026, 11, 1, 10, i).toISOString(),
  }));

  const payload = buildChatMessages(char, user, undefined, history, 20);
  assert.equal(payload.length, 21);
  assert.equal(payload[0].role, 'system');
  assert.equal(payload[1].content, 'versi aktif 5');
  assert.equal(payload[20].content, 'versi aktif 24');
});

test('shouldTriggerMemoryUpdate triggers every 20 new messages', () => {
  assert.equal(shouldTriggerMemoryUpdate(19, 0), false);
  assert.equal(shouldTriggerMemoryUpdate(20, 0), true);
  assert.equal(shouldTriggerMemoryUpdate(39, 20), false);
  assert.equal(shouldTriggerMemoryUpdate(40, 20), true);
});

test('countWords counts Indonesian words reliably', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('  Hujan turun   perlahan malam ini. '), 5);
});

test('sortCharactersByLatest orders characters by latest message timestamp descending', () => {
  const baseChar = {
    avatar: '',
    traits: '',
    backstory: '',
    greeting: '',
    apiProfileId: 'api_1',
    wallpaper: 'default',
    responseLength: 'sedang' as const,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
  const c1: Character = { ...baseChar, id: 'a', name: 'A' };
  const c2: Character = { ...baseChar, id: 'b', name: 'B' };
  const sorted = sortCharactersByLatest([c1, c2], {
    a: [{ id: '1', role: 'user', versions: ['lama'], activeVersion: 0, timestamp: '2026-12-20T08:00:00Z' }],
    b: [{ id: '2', role: 'user', versions: ['baru'], activeVersion: 0, timestamp: '2026-12-22T08:00:00Z' }],
  });
  assert.deepEqual(
    sorted.map((c) => c.id),
    ['b', 'a']
  );
});

test('formatDateDivider returns Indonesian labels for today and yesterday', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  assert.equal(formatDateDivider('2026-12-23T08:00:00Z', now), 'Hari ini');
  assert.equal(formatDateDivider('2026-12-22T08:00:00Z', now), 'Kemarin');
});

test('normalizeBaseUrl strips trailing slash and chat/completions suffix', () => {
  assert.equal(
    normalizeBaseUrl('https://openrouter.ai/api/v1/chat/completions/'),
    'https://openrouter.ai/api/v1'
  );
});

test('translateApiError produces clear Indonesian messages for key, model, quota, and network', () => {
  assert.match(translateApiError(401), /API key/i);
  assert.match(translateApiError(404), /Model atau alamat base URL/i);
  assert.match(translateApiError(429), /Kuota/i);
  assert.match(translateApiError(undefined, 'Failed to fetch'), /koneksi internet/i);
});
