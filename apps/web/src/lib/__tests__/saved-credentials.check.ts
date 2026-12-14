import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { decryptPasswordWithKey, encryptPasswordWithKey } from '../saved-credentials';

if (!globalThis.crypto) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
}

async function run() {
  const key = await globalThis.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const secret = 'Choco@2023#Secure!';
  const encrypted = await encryptPasswordWithKey(key, secret);
  assert.notEqual(encrypted.ciphertext, secret);
  assert.ok(encrypted.iv.length > 0);
  const decrypted = await decryptPasswordWithKey(key, encrypted.iv, encrypted.ciphertext);
  assert.equal(decrypted, secret);

  const wrongKey = await globalThis.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  await assert.rejects(() => decryptPasswordWithKey(wrongKey, encrypted.iv, encrypted.ciphertext));

  console.log('ok  saved-credentials: AES-GCM encryption, decryption & key isolation');
}

run();
