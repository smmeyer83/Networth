import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = path.join(root, 'dist');

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

const pagesBase = '/Networth/';

const index = await readFile(path.join(dist, 'index.html'), 'utf8');
assert.match(index, /apple-mobile-web-app-capable/);
assert.match(index, /mobile-web-app-capable/);
assert.match(index, /apple-mobile-web-app-status-bar-style/);
assert.match(index, /apple-mobile-web-app-title/);
assert.match(index, /apple-touch-icon/);
assert.match(index, /sizes="180x180"/);
assert.match(index, /noindex/);
assert.match(index, /viewport-fit=cover/);
assert.match(index, /rel="manifest"/);
assert.match(index, /\/Networth\/apple-touch-icon\.png/);
assert.doesNotMatch(index, /encrypt\.html/);
assert.doesNotMatch(index, /sample-passphrase/);
assert.equal(await exists(path.join(dist, 'encrypt.html')), true);
const encrypt = await readFile(path.join(dist, 'encrypt.html'), 'utf8');
assert.match(encrypt, /\/Networth\//);
assert.doesNotMatch(encrypt, /sample-passphrase/);
for (const match of encrypt.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const ref = match[1];
  if (ref.startsWith('data:') || ref.startsWith('#') || ref.startsWith('mailto:')) continue;
  assert.equal(ref.startsWith(pagesBase), true, ref);
}

const robots = await readFile(path.join(dist, 'robots.txt'), 'utf8');
assert.match(robots, /Disallow:\s*\//);

assert.equal(await exists(path.join(dist, 'sample-data.json')), false);
assert.equal(await exists(path.join(dist, '.nojekyll')), true);
assert.equal(await exists(path.join(dist, 'data.enc.json')), true);
assert.equal(await exists(path.join(dist, 'sw.js')), true);
assert.equal(await exists(path.join(dist, 'apple-touch-icon.png')), true);

const manifestName = index.match(/href="([^"]*manifest[^"]*)"/)?.[1];
assert.ok(manifestName, 'manifest link missing');
assert.match(manifestName, /^\/Networth\/manifest\.webmanifest$/);
const manifestPath = path.join(dist, manifestName.slice(pagesBase.length));
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
assert.equal(manifest.name, 'Net Worth');
assert.equal(manifest.short_name, 'Net Worth');
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.id, pagesBase);
assert.equal(manifest.start_url, pagesBase);
assert.equal(manifest.scope, pagesBase);
assert.ok(manifest.icons.some((icon) => icon.sizes === '180x180' && icon.type === 'image/png'));
assert.ok(manifest.icons.some((icon) => icon.sizes === '192x192' && icon.purpose === 'any'));
assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512'));
assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));
assert.equal(
  manifest.icons.some((icon) => String(icon.purpose).includes('maskable') && String(icon.purpose).includes('any')),
  false,
);
for (const icon of manifest.icons) {
  assert.equal(icon.src.startsWith(pagesBase), true, icon.src);
}

const sw = await readFile(path.join(dist, 'sw.js'), 'utf8');
assert.match(sw, /net-worth-vault/);
assert.match(sw, /NetworkFirst/);
assert.match(sw, /clientsClaim/);
assert.match(sw, /data\\.enc\\.json/);
assert.doesNotMatch(sw, /sample-passphrase/);
assert.doesNotMatch(sw, /navigationPreload|periodicSync|beforeinstallprompt/);
assert.doesNotMatch(sw, /type:\s*["']module["']/);

const scripts = (await walk(dist)).filter((file) => file.endsWith('.js'));
const bundled = await Promise.all(scripts.map((file) => readFile(file, 'utf8')));
const js = bundled.join('\n');
assert.match(js, /\/Networth\/sw\.js/);
assert.match(js, /\/Networth\//);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

for (const file of await walk(dist)) {
  if (!/\.(js|html|css|webmanifest|txt|svg)$/.test(file)) continue;
  if (file.endsWith(`${path.sep}data.enc.json`)) continue;
  const text = await readFile(file, 'utf8');
  assert.doesNotMatch(text, /sample-passphrase/, file);
  assert.doesNotMatch(text, /Northwind Bank/, file);
  const base = path.basename(file);
  if (base !== 'sw.js' && !base.startsWith('workbox-')) {
    assert.doesNotMatch(text, /\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b/, file);
  }
}

console.log('pwa build checks passed');
