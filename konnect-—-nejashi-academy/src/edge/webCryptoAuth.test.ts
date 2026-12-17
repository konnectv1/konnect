import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPasswordWeb,
  sanitizeVideoFilename,
  signHmacTokenWeb,
  verifyHmacTokenWeb,
  verifyPasswordWeb,
  verifyRoleAccessCodeWeb,
} from './webCryptoAuth';

test('WebCrypto PBKDF2 password hashing and verification work identically across runtimes', async () => {
  const hash = await hashPasswordWeb('MySecret2026!');
  assert.equal(await verifyPasswordWeb('MySecret2026!', hash), true);
  assert.equal(await verifyPasswordWeb('WrongPassword', hash), false);
});

test('WebCrypto role authorization checks validate Teacher and Admin codes without plaintext storage', async () => {
  assert.equal(await verifyRoleAccessCodeWeb('teacher', 'Nejashi2026'), true);
  assert.equal(await verifyRoleAccessCodeWeb('teacher', 'bad-code'), false);
  assert.equal(await verifyRoleAccessCodeWeb('admin', 'NejashiAcademy2026'), true);
  assert.equal(await verifyRoleAccessCodeWeb('admin', 'Nejashi2026'), false);
  assert.equal(await verifyRoleAccessCodeWeb('teacher', 'CustomOverride', 'CustomOverride'), true);
});

test('WebCrypto HMAC session token signing and verification reject tampering', async () => {
  const secret = 'test_secret_key_for_hmac_verification';
  const token = await signHmacTokenWeb('usr_12345', secret);
  assert.equal(await verifyHmacTokenWeb(token, secret), 'usr_12345');
  assert.equal(await verifyHmacTokenWeb(token + 'x', secret), null);
});

test('Video filename sanitizer strips path traversal and enforces supported video formats', () => {
  const good = sanitizeVideoFilename('../../lectures/calculus 101.mp4');
  assert.ok(good);
  assert.equal(good.base, 'calculus_101.mp4');
  assert.equal(good.mime, 'video/mp4');
  assert.equal(sanitizeVideoFilename('malware.exe'), null);
});
