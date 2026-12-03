/**
 * Encrypted snapshot envelope.
 *
 * The plaintext is UTF-8 JSON. It is encrypted with AES-256-GCM.
 * The key is PBKDF2-SHA256, 600,000 iterations, a random 16-byte salt,
 * and a random 12-byte IV. WebCrypto appends the 16-byte auth tag to
 * the ciphertext; that combined buffer is what `ciphertext` stores.
 *
 * Nothing in this module writes the passphrase or plaintext to browser
 * storage. Callers must keep both in memory only.
 */

export const KDF = 'PBKDF2-SHA256';
export const ITERATIONS = 600_000;
export const MIN_ITERATIONS = 100_000;
export const MAX_ITERATIONS = 2_000_000;
const MAX_PASSPHRASE_LENGTH = 2000;

export type VaultErrorCode = 'passphrase' | 'format' | 'iterations' | 'empty';

export class VaultError extends Error {
  code: VaultErrorCode;

  constructor(message: string, code: VaultErrorCode) {
    super(message);
    this.name = 'VaultError';
    this.code = code;
  }
}

export interface Envelope {
  v: 1;
  kdf: typeof KDF;
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

function assertWebCrypto(): void {
  if (!globalThis.crypto?.subtle) {
    throw new VaultError(
      'This browser can’t decrypt here. Open the app on https or localhost.',
      'format',
    );
  }
}

function assertPassphrase(passphrase: string): void {
  if (typeof passphrase !== 'string' || passphrase.length === 0) {
    throw new VaultError('Enter a passphrase.', 'empty');
  }
  if (passphrase.length > MAX_PASSPHRASE_LENGTH) {
    throw new VaultError('That passphrase is too long.', 'empty');
  }
}

function assertIterations(iterations: number): void {
  if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
    throw new VaultError(
      'This file’s key settings aren’t allowed. Use PBKDF2-SHA256 with 100,000 to 2,000,000 iterations.',
      'iterations',
    );
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(value: unknown): Uint8Array {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new VaultError('This encrypted file is not in a recognized format.', 'format');
  }
  let binary: string;
  try {
    binary = atob(value.trim());
  } catch {
    throw new VaultError('This encrypted file is not in a recognized format.', 'format');
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function wipe(bytes: Uint8Array | undefined): void {
  bytes?.fill(0);
}

/** WebKit rejects views that do not own their whole ArrayBuffer. Always pass a fresh copy. */
function ownBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(bytes.byteLength);
  const copy = new Uint8Array(buffer);
  copy.set(bytes);
  return copy;
}

function isAuthFailure(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'OperationError';
}

async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usages: KeyUsage[],
): Promise<CryptoKey> {
  const passphraseBytes = ownBytes(new TextEncoder().encode(passphrase));
  const saltBytes = ownBytes(salt);
  try {
    const material = await crypto.subtle.importKey('raw', passphraseBytes, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        salt: saltBytes,
        iterations,
      },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      usages,
    );
  } finally {
    wipe(passphraseBytes);
    wipe(saltBytes);
  }
}

export async function encryptString(
  plaintext: string,
  passphrase: string,
  iterations: number = ITERATIONS,
): Promise<Envelope> {
  assertPassphrase(passphrase);
  assertIterations(iterations);
  assertWebCrypto();

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ivBytes = ownBytes(iv);
  const plainBytes = ownBytes(new TextEncoder().encode(plaintext));
  try {
    const key = await deriveKey(passphrase, salt, iterations, ['encrypt']);
    const ciphertext = new Uint8Array(
      await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivBytes }, key, plainBytes),
    );
    return {
      v: 1,
      kdf: KDF,
      iterations,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(ciphertext),
    };
  } finally {
    wipe(salt);
    wipe(iv);
    wipe(ivBytes);
    wipe(plainBytes);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readEnvelope(value: unknown): {
  iterations: number;
  salt: Uint8Array;
  iv: Uint8Array;
  ciphertext: Uint8Array;
} {
  if (!isRecord(value) || value.v !== 1 || value.kdf !== KDF) {
    throw new VaultError('This encrypted file is not in a recognized format.', 'format');
  }
  if (typeof value.iterations !== 'number') {
    throw new VaultError('This encrypted file is not in a recognized format.', 'format');
  }
  assertIterations(value.iterations);
  const salt = base64ToBytes(value.salt);
  const iv = base64ToBytes(value.iv);
  const ciphertext = base64ToBytes(value.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 17) {
    wipe(salt);
    wipe(iv);
    wipe(ciphertext);
    throw new VaultError('This encrypted file is not in a recognized format.', 'format');
  }
  return { iterations: value.iterations, salt, iv, ciphertext };
}

export async function decryptString(envelope: unknown, passphrase: string): Promise<string> {
  assertPassphrase(passphrase);
  assertWebCrypto();
  const parsed = readEnvelope(envelope);
  const ivBytes = ownBytes(parsed.iv);
  const cipherBytes = ownBytes(parsed.ciphertext);
  try {
    const key = await deriveKey(passphrase, parsed.salt, parsed.iterations, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivBytes }, key, cipherBytes);
    return new TextDecoder().decode(plain);
  } catch (error) {
    if (error instanceof VaultError) throw error;
    if (isAuthFailure(error)) {
      throw new VaultError('That passphrase doesn’t match this file.', 'passphrase');
    }
    throw new VaultError('This device couldn’t finish decryption. Stay on this screen and try again.', 'format');
  } finally {
    wipe(ivBytes);
    wipe(cipherBytes);
    wipe(parsed.salt);
    wipe(parsed.iv);
    wipe(parsed.ciphertext);
  }
}
