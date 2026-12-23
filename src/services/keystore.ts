/**
 * Local encrypted API key storage (web equivalent of Android Keystore).
 * API keys are encrypted with AES-GCM via Web Crypto API and stored separately
 * from Rune folder JSON files and backups so keys never leak into exports.
 */

const IDB_NAME = 'rune_keystore_v1';
const IDB_STORE = 'keys';
const MASTER_KEY_ID = 'aes_master_key';
const SECRET_STORAGE_KEY = 'rune_encrypted_api_keys_v1';

interface EncryptedPayload {
  iv: string;
  data: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getOrCreateMasterKey(): Promise<CryptoKey> {
  const db = await openKeyDb();

  const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(MASTER_KEY_ID);
    req.onsuccess = () => resolve(req.result as CryptoKey | undefined);
    req.onerror = () => reject(req.error);
  });

  if (existing) {
    db.close();
    return existing;
  }

  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const req = tx.objectStore(IDB_STORE).put(key, MASTER_KEY_ID);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });

  db.close();
  return key;
}

function readEnvelopeMap(): Record<string, EncryptedPayload> {
  try {
    const raw = localStorage.getItem(SECRET_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function writeEnvelopeMap(map: Record<string, EncryptedPayload>): void {
  localStorage.setItem(SECRET_STORAGE_KEY, JSON.stringify(map));
}

export async function saveApiKey(profileId: string, apiKey: string): Promise<void> {
  const cleanKey = apiKey.trim();
  const map = readEnvelopeMap();

  if (!cleanKey) {
    delete map[profileId];
    writeEnvelopeMap(map);
    return;
  }

  if (typeof crypto !== 'undefined' && crypto.subtle && typeof indexedDB !== 'undefined') {
    const masterKey = await getOrCreateMasterKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(cleanKey);
    const cipherBuffer = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      masterKey,
      encoded
    );
    map[profileId] = {
      iv: bytesToBase64(iv),
      data: bytesToBase64(new Uint8Array(cipherBuffer)),
    };
    writeEnvelopeMap(map);
    return;
  }

  throw new Error('Peramban tidak mendukung penyimpanan kunci terenkripsi.');
}

export async function getApiKey(profileId: string): Promise<string | null> {
  const map = readEnvelopeMap();
  const entry = map[profileId];
  if (!entry) return null;

  if (typeof crypto !== 'undefined' && crypto.subtle && typeof indexedDB !== 'undefined') {
    try {
      const masterKey = await getOrCreateMasterKey();
      const iv = base64ToBytes(entry.iv);
      const cipher = base64ToBytes(entry.data);
      const plainBuffer = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        masterKey,
        cipher
      );
      return new TextDecoder().decode(plainBuffer);
    } catch {
      return null;
    }
  }

  return null;
}

export async function deleteApiKey(profileId: string): Promise<void> {
  const map = readEnvelopeMap();
  if (profileId in map) {
    delete map[profileId];
    writeEnvelopeMap(map);
  }
}

export function hasStoredApiKey(profileId: string): boolean {
  const map = readEnvelopeMap();
  return Boolean(map[profileId]);
}
