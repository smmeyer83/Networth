import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaError, parseSnapshot } from '../src/lib/schema.ts';
import { ITERATIONS, KDF, MAX_ITERATIONS, MIN_ITERATIONS, decryptString, encryptString } from '../src/lib/vault.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const PASSPHRASE = 'sample-passphrase';

function assertWellFormedEnvelope(value, label) {
  assert.equal(typeof value, 'object', label);
  assert.ok(value !== null && !Array.isArray(value), label);
  assert.equal(value.v, 1, label);
  assert.equal(value.kdf, KDF, label);
  assert.equal(Number.isInteger(value.iterations), true, label);
  assert.ok(value.iterations >= MIN_ITERATIONS && value.iterations <= MAX_ITERATIONS, label);
  for (const field of ['salt', 'iv', 'ciphertext']) {
    assert.equal(typeof value[field], 'string', `${label} ${field}`);
    assert.ok(value[field].length > 0, `${label} ${field}`);
  }
  const salt = Buffer.from(value.salt, 'base64');
  const iv = Buffer.from(value.iv, 'base64');
  const ciphertext = Buffer.from(value.ciphertext, 'base64');
  assert.equal(salt.length, 16, label);
  assert.equal(iv.length, 12, label);
  assert.ok(ciphertext.length >= 17, label);
}

function flip(value) {
  const chars = value.split('');
  const index = Math.min(12, chars.length - 1);
  chars[index] = chars[index] === 'A' ? 'B' : 'A';
  return chars.join('');
}

const sample = JSON.parse(await readFile(path.join(root, 'sample-data.json'), 'utf8'));
const shipped = JSON.parse(await readFile(path.join(root, 'public/data.enc.json'), 'utf8'));
assertWellFormedEnvelope(shipped, 'public/data.enc.json');

const envelope = JSON.parse(await readFile(path.join(root, 'fixtures/sample.enc.json'), 'utf8'));
assertWellFormedEnvelope(envelope, 'fixtures/sample.enc.json');
assert.equal(envelope.iterations, ITERATIONS);

const plain = await decryptString(envelope, PASSPHRASE);
assert.deepEqual(JSON.parse(plain), sample);

await assert.rejects(
  decryptString(envelope, 'wrong-passphrase'),
  (error) => {
    assert.equal(error.code, 'passphrase');
    assert.match(error.message, /doesn’t match/);
    return true;
  },
);

await assert.rejects(decryptString({ ...envelope, ciphertext: flip(envelope.ciphertext) }, PASSPHRASE), (error) => {
  assert.equal(error.code, 'passphrase');
  return true;
});

await assert.rejects(decryptString({ ...envelope, iterations: 1000 }, PASSPHRASE), (error) => {
  assert.equal(error.code, 'iterations');
  return true;
});

await assert.rejects(encryptString('{}', ''), (error) => {
  assert.equal(error.code, 'empty');
  return true;
});

const first = await encryptString('{"ok":true}', 'correct horse battery');
const second = await encryptString('{"ok":true}', 'correct horse battery');
assert.equal(await decryptString(first, 'correct horse battery'), '{"ok":true}');
assert.notEqual(first.salt, second.salt);
assert.notEqual(first.iv, second.iv);
assert.notEqual(first.ciphertext, second.ciphertext);

const snapshot = parseSnapshot(sample);
assert.equal(snapshot.totals.assetsCents, 123270131);
assert.equal(snapshot.totals.liabilitiesCents, 42170058);
assert.equal(snapshot.totals.netWorthCents, 81100073);
assert.equal(snapshot.history.at(-1)?.netWorthCents, snapshot.totals.netWorthCents);
assert.equal(snapshot.asOf, '2026-11-30');
assert.equal(snapshot.assets[0].category, 'cash');
assert.equal(snapshot.liabilities[3].apr, 6.25);

const aliased = parseSnapshot({
  asOf: '2026-01-15',
  assets: [{ category: 'cash/bank', name: 'A', balance: 10.1, last4: '0123' }],
  liabilities: [{ category: 'credit card', name: 'B', balance: 1, apr: 19.5, minimumPayment: 25 }],
});
assert.equal(aliased.assets[0].category, 'cash');
assert.equal(aliased.assets[0].balanceCents, 1010);
assert.equal(aliased.assets[0].last4, '0123');
assert.equal(aliased.liabilities[0].category, 'credit_card');
assert.equal(aliased.liabilities[0].minimumPaymentCents, 2500);

assert.throws(() => parseSnapshot({ asOf: '2026-01-15' }), SchemaError);
assert.throws(
  () =>
    parseSnapshot({
      asOf: '2026-01-15',
      assets: [{ category: 'boats', name: 'Dinghy', balance: 1 }],
      liabilities: [],
    }),
  /unknown category/,
);

const storageApi = /\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|document\.cookie/;
const desktopOnlyApi =
  /beforeinstallprompt|showOpenFilePicker|showSaveFilePicker|showDirectoryPicker|userAgentData|launchQueue|periodicSync|BackgroundFetch|webkitRequestFileSystem|FileSystemHandle|documentPictureInPicture/;
async function assertNoStorage(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await assertNoStorage(full);
    } else if (/\.(tsx?|css|html|mjs)$/.test(entry.name)) {
      const text = await readFile(full, 'utf8');
      assert.doesNotMatch(text, storageApi, full);
      assert.doesNotMatch(text, desktopOnlyApi, full);
    }
  }
}
await assertNoStorage(path.join(root, 'src'));
for (const file of ['index.html', 'encrypt.html']) {
  const text = await readFile(path.join(root, file), 'utf8');
  assert.doesNotMatch(text, storageApi, file);
  assert.doesNotMatch(text, desktopOnlyApi, file);
  assert.doesNotMatch(text, /sample-passphrase/);
}

const indexHtml = await readFile(path.join(root, 'index.html'), 'utf8');
assert.match(indexHtml, /apple-mobile-web-app-capable/);
assert.match(indexHtml, /apple-touch-icon/);
assert.match(indexHtml, /noindex/);
assert.match(indexHtml, /viewport-fit=cover/);
assert.doesNotMatch(indexHtml, /encrypt\.html/);

console.log('crypto and schema checks passed');
