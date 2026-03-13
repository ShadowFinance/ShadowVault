import type { StoredNote } from "../types";

const STORAGE_KEY = "shadowvault_notes_v1";
const ENCRYPTED_KEY = "shadowvault_notes_enc_v1";

// ─── AES-GCM helpers ────────────────────────────────────────────────────────

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt.buffer as ArrayBuffer, iterations: 100_000, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encrypt(data: string, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const encoder = new TextEncoder();
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv.buffer as ArrayBuffer },
    key,
    encoder.encode(data)
  );
  // Pack: salt(16) + iv(12) + ciphertext
  const packed = new Uint8Array(16 + 12 + ciphertext.byteLength);
  packed.set(salt, 0);
  packed.set(iv, 16);
  packed.set(new Uint8Array(ciphertext), 28);
  return btoa(String.fromCharCode(...packed));
}

async function decrypt(encoded: string, password: string): Promise<string> {
  const packed = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const salt = new Uint8Array(packed.buffer.slice(0, 16));
  const iv = new Uint8Array(packed.buffer.slice(16, 28));
  const ciphertext = new Uint8Array(packed.buffer.slice(28));
  const key = await deriveKey(password, salt);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv.buffer as ArrayBuffer }, key, ciphertext.buffer as ArrayBuffer);
  return new TextDecoder().decode(plaintext);
}

// ─── NoteStore ──────────────────────────────────────────────────────────────

export class NoteStore {
  private static STORAGE_KEY = STORAGE_KEY;

  static async encryptAndSave(notes: StoredNote[], password: string): Promise<void> {
    const json = JSON.stringify(notes);
    const encrypted = await encrypt(json, password);
    localStorage.setItem(ENCRYPTED_KEY, encrypted);
  }

  static async loadAndDecrypt(password: string): Promise<StoredNote[]> {
    const encrypted = localStorage.getItem(ENCRYPTED_KEY);
    if (!encrypted) return [];
    const json = await decrypt(encrypted, password);
    return JSON.parse(json) as StoredNote[];
  }

  static addNote(note: StoredNote): void {
    const notes = NoteStore.getAllNotes();
    const existing = notes.findIndex((n) => n.commitment === note.commitment);
    if (existing >= 0) {
      notes[existing] = note;
    } else {
      notes.push(note);
    }
    localStorage.setItem(NoteStore.STORAGE_KEY, JSON.stringify(notes));
  }

  static markNoteSpent(nullifierHash: string): void {
    const notes = NoteStore.getAllNotes();
    const updated = notes.map((n) =>
      n.nullifierHash === nullifierHash ? { ...n, spent: true } : n
    );
    localStorage.setItem(NoteStore.STORAGE_KEY, JSON.stringify(updated));
  }

  static getAllNotes(): StoredNote[] {
    const raw = localStorage.getItem(NoteStore.STORAGE_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw) as StoredNote[];
    } catch {
      return [];
    }
  }

  static getUnspentNotes(assetId?: string): StoredNote[] {
    const notes = NoteStore.getAllNotes();
    return notes.filter(
      (n) => !n.spent && (assetId === undefined || n.assetId === assetId)
    );
  }

  static getTotalBalance(assetId: string): bigint {
    const notes = NoteStore.getUnspentNotes(assetId);
    return notes.reduce((sum, n) => sum + BigInt(n.amount), 0n);
  }

  static clear(): void {
    localStorage.removeItem(NoteStore.STORAGE_KEY);
    localStorage.removeItem(ENCRYPTED_KEY);
  }
}
