import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseUrl = process.argv[2];
const mode = process.argv[3] ?? 'ui';
if (!baseUrl) {
  console.error('Usage: node scripts/smoke.mjs <url> [ui|pwa]');
  process.exit(1);
}

const artifacts = '/opt/cursor/artifacts';
await mkdir(artifacts, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  colorScheme: 'dark',
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
});

const page = await context.newPage();
const cdp = await context.newCDPSession(page);
try {
  await cdp.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top: 47, left: 0, bottom: 34, right: 0 },
  });
} catch {
  /* Desktop Chromium may not expose safe-area overrides. The CSS still uses env(). */
}

await page.goto(baseUrl, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

await page.getByRole('heading', { name: 'Net Worth' }).waitFor();
assert.equal(await page.getByText('811,001').count(), 0);
assert.equal(await page.getByText('Northwind').count(), 0);
await page.screenshot({ path: `${artifacts}/lock-screen.png` });

const passphrase = page.getByRole('textbox', { name: 'Passphrase', exact: true });
await passphrase.fill('not-the-passphrase');
await page.getByRole('button', { name: 'Unlock' }).click();
await page.getByRole('alert').waitFor();
const alertText = await page.getByRole('alert').innerText();
assert.match(alertText, /doesn’t match/i);
assert.equal(await page.getByText('811,001').count(), 0);
await page.screenshot({ path: `${artifacts}/lock-screen-error.png` });

await passphrase.fill('sample-passphrase');
await page.getByRole('button', { name: 'Unlock' }).click();
await page.getByRole('heading', { name: /811,000\.73/ }).waitFor({ timeout: 30_000 });
await page.getByRole('heading', { name: 'History' }).waitFor();
await page.getByRole('button', { name: /Cash & bank/ }).waitFor();
await page.getByText('Home mortgage', { exact: true }).waitFor();
await page.getByText(/22\.99% APR/).first().waitFor();
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: `${artifacts}/dashboard-iphone.png` });
await page.screenshot({ path: `${artifacts}/dashboard.png`, fullPage: true });

const storage = await page.evaluate(() => ({
  local: localStorage.length,
  session: sessionStorage.length,
}));
assert.deepEqual(storage, { local: 0, session: 0 });

await page.getByRole('button', { name: 'Lock' }).click();
await passphrase.waitFor();
assert.equal(await page.getByText('811,001').count(), 0);
assert.equal(await page.getByText('Northwind').count(), 0);

const robots = await page.request.get(new URL('robots.txt', baseUrl).href);
assert.equal(robots.ok(), true);
assert.match(await robots.text(), /Disallow:\s*\//);

const html = await page.content();
assert.match(html, /apple-mobile-web-app-capable/);
assert.match(html, /noindex/);
assert.doesNotMatch(html, /encrypt\.html/);

const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
assert.ok(manifestHref);
const manifestResponse = await page.request.get(new URL(manifestHref, baseUrl).href);
const manifest = await manifestResponse.json();
assert.equal(manifest.name, 'Net Worth');
assert.equal(manifest.short_name, 'Net Worth');
assert.equal(manifest.display, 'standalone');
assert.ok(manifest.icons.length >= 2);

if (mode === 'pwa') {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload({ waitUntil: 'networkidle' });
  await passphrase.waitFor();
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  assert.equal(controlled, true);

  await passphrase.fill('sample-passphrase');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.getByRole('heading', { name: /811,000\.73/ }).waitFor({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Lock' }).click();

  await context.setOffline(true);
  await page.reload({ waitUntil: 'commit' });
  await passphrase.waitFor({ timeout: 15_000 });
  await passphrase.fill('sample-passphrase');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.getByRole('heading', { name: /811,000\.73/ }).waitFor({ timeout: 30_000 });
  await context.setOffline(false);
}

await browser.close();
console.log(`smoke passed (${mode})`);
