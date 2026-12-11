/**
 * End-to-end encryption of the remote's frames. The key is 32 random bytes
 * that travel only in the QR code's URL fragment, so the relay sees
 * ciphertext. AES-GCM authenticates every frame; the sender's role is the
 * additional data, so a frame cannot be reflected back to its sender.
 */
import type { TalkRemoteRole } from '@entities/talk-remote';
import { fromBase64Url, randomBase64Url, toBase64Url } from '@shared/lib';

const KEY_BYTES = 32;
const IV_BYTES = 12;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** A fresh key, as base64url. */
export const newKey = (): string => randomBase64Url(KEY_BYTES);

export async function importKey(text: string): Promise<CryptoKey> {
  const raw = fromBase64Url(text);
  if (raw.length !== KEY_BYTES) throw new TypeError('A remote key holds 32 bytes');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Encrypts `text` sent by `sender`: base64url of the IV followed by the ciphertext. */
export async function seal(key: CryptoKey, sender: TalkRemoteRole, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(sender) },
    key,
    encoder.encode(text),
  );
  const out = new Uint8Array(IV_BYTES + sealed.byteLength);
  out.set(iv);
  out.set(new Uint8Array(sealed), IV_BYTES);
  return toBase64Url(out);
}

/** Decrypts a frame sent by `sender`; rejects anything tampered with or sealed with another key. */
export async function unseal(key: CryptoKey, sender: TalkRemoteRole, data: string): Promise<string> {
  const bytes = fromBase64Url(data);
  if (bytes.length <= IV_BYTES) throw new TypeError('Frame too short');
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(0, IV_BYTES), additionalData: encoder.encode(sender) },
    key,
    bytes.slice(IV_BYTES),
  );
  return decoder.decode(plain);
}
