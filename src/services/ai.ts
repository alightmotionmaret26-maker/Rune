import type {
  ApiProfile,
  Character,
  CharacterMemory,
  ChatMessage,
  UserProfile,
} from '../types';
import {
  buildChatMessages,
  buildMemorySummaryPrompt,
  normalizeBaseUrl,
  translateApiError,
  type OpenAIChatMessage,
} from '../utils/roleplay';
import { getApiKey } from './keystore';

export interface CompletionParams {
  apiProfile: ApiProfile;
  messages: OpenAIChatMessage[];
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export async function callOpenAICompatible({
  apiProfile,
  messages,
  temperature = 0.85,
  maxTokens = 2048,
  signal,
}: CompletionParams): Promise<string> {
  const apiKey = await getApiKey(apiProfile.id);
  if (!apiKey) {
    throw new Error(
      `API key untuk profil "${apiProfile.name}" belum diisi. Buka Pengaturan lalu Profil API untuk memasukkannya.`
    );
  }

  const baseUrl = normalizeBaseUrl(apiProfile.baseUrl);
  if (!baseUrl) {
    throw new Error(
      `Base URL untuk profil "${apiProfile.name}" masih kosong. Periksa kembali di menu Profil API.`
    );
  }

  if (!apiProfile.model.trim()) {
    throw new Error(
      `Nama model untuk profil "${apiProfile.name}" masih kosong. Isi nama model di menu Profil API.`
    );
  }

  const endpoint = `${baseUrl}/chat/completions`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: apiProfile.model.trim(),
        messages,
        temperature,
        max_tokens: maxTokens,
      }),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Permintaan dibatalkan.');
    }
    const msg = err instanceof Error ? err.message : '';
    throw new Error(translateApiError(undefined, msg));
  }

  if (!response.ok) {
    let serverMessage = '';
    try {
      const errorJson = await response.json();
      serverMessage =
        errorJson?.error?.message || errorJson?.message || JSON.stringify(errorJson);
    } catch {
      try {
        serverMessage = await response.text();
      } catch {
        serverMessage = '';
      }
    }
    throw new Error(translateApiError(response.status, serverMessage));
  }

  let data: {
    choices?: Array<{
      message?: { content?: string | Array<{ text?: string }> };
    }>;
  };
  try {
    data = await response.json();
  } catch {
    throw new Error('Balasan dari layanan AI tidak dapat dibaca.');
  }

  const rawContent = data?.choices?.[0]?.message?.content;
  const text = Array.isArray(rawContent)
    ? rawContent.map((part) => part?.text ?? '').join('')
    : typeof rawContent === 'string'
      ? rawContent
      : '';

  if (!text.trim()) {
    throw new Error('Model mengembalikan balasan kosong. Coba ulangi beberapa saat lagi.');
  }

  return text.trim();
}

export async function generateCharacterReply(params: {
  character: Character;
  userProfile: UserProfile;
  memory?: CharacterMemory;
  apiProfile: ApiProfile;
  history: ChatMessage[];
  signal?: AbortSignal;
}): Promise<string> {
  const messages = buildChatMessages(
    params.character,
    params.userProfile,
    params.memory,
    params.history,
    20
  );

  return callOpenAICompatible({
    apiProfile: params.apiProfile,
    messages,
    temperature: 0.85,
    maxTokens: 2048,
    signal: params.signal,
  });
}

export async function summarizeLongTermMemory(params: {
  character: Character;
  userProfile: UserProfile;
  existingMemory: string;
  recentMessages: ChatMessage[];
  apiProfile: ApiProfile;
}): Promise<string> {
  const messages = buildMemorySummaryPrompt(
    params.existingMemory,
    params.recentMessages.slice(-24),
    params.character.name,
    params.userProfile.name
  );

  return callOpenAICompatible({
    apiProfile: params.apiProfile,
    messages,
    temperature: 0.3,
    maxTokens: 900,
  });
}
