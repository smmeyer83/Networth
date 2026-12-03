# Net Worth

A private, single-user net worth dashboard you can install on an iPhone Home Screen. There are no accounts and no server. The site is static. The only financial file it ships is `public/data.enc.json`, which is ciphertext.

On open, the app asks for a passphrase and decrypts that file in the browser with WebCrypto:

- PBKDF2-SHA256, 600,000 iterations
- AES-256-GCM
- a random 16-byte salt and a random 12-byte IV stored in the file

A wrong passphrase shows an error and leaves the file sealed. The passphrase and the decrypted snapshot are kept in memory only. They are not written to `localStorage`, `sessionStorage`, IndexedDB, or cookies. After the app has been in the background for 3 minutes, it locks and drops the numbers. Putting it in the app switcher also hides the figures immediately. Reload or a restored back-forward cache locks it as well.

The service worker caches the app shell and the encrypted file so the dashboard can open offline after it has been loaded once online.

## Sample file

`sample-data.json` is fictional. The committed `public/data.enc.json` is that file encrypted with the test passphrase:

```
sample-passphrase
```

That passphrase is public and weak. Use it only to try the sample. Real data needs a long passphrase (five or more random words is a reasonable start). Anyone who can open the site can download the ciphertext and guess offline.

## Snapshot schema

Balances are US dollars. The app rounds each balance to the cent. `apr` is a percent: `6.25` means 6.25%, not `0.0625`. `last4` is a string so leading zeros survive. `history` and `notes` are optional. Net worth is assets minus liabilities; you do not store the headline number.

Asset `category` values:

| id | Shown as |
| --- | --- |
| `cash` | Cash & bank |
| `brokerage` | Brokerage |
| `retirement` | Retirement |
| `crypto` | Crypto |
| `real_estate` | Real estate |
| `vehicle` | Vehicles |
| `business` | Business equity |
| `other` | Other |

A few aliases are accepted (`cash/bank`, `401k`, `real estate`, `vehicles`, and similar). Liability categories are `credit_card`, `loan`, and `mortgage` (aliases such as `credit card` work too).

```json
{
  "asOf": "2026-11-30",
  "notes": "Optional freeform notes.",
  "assets": [
    {
      "category": "cash",
      "name": "Everyday checking",
      "institution": "Northwind Bank",
      "last4": "4419",
      "balance": 12840.22,
      "note": "Optional"
    }
  ],
  "liabilities": [
    {
      "category": "credit_card",
      "name": "Everyday card",
      "institution": "Northline",
      "last4": "1884",
      "balance": 2140.18,
      "apr": 22.99,
      "minimumPayment": 65
    }
  ],
  "history": [
    { "date": "2026-01-01", "netWorth": 800000 }
  ]
}
```

`asOf`, each history `date`, and every balance are required on their objects. `institution`, `last4`, `note`, `apr`, and `minimumPayment` can be omitted.

## Encrypted file format

`data.enc.json` looks like this. The ciphertext is base64 of the AES-GCM output, which already includes the 16-byte authentication tag.

```json
{
  "v": 1,
  "kdf": "PBKDF2-SHA256",
  "iterations": 600000,
  "salt": "<base64, 16 bytes>",
  "iv": "<base64, 12 bytes>",
  "ciphertext": "<base64>"
}
```

The app rejects files below 100,000 or above 2,000,000 iterations.

## Encrypt your real snapshot

Keep the plaintext out of git. `private/` and `*.private.json` are ignored.

### Command line

The passphrase is read from the environment, not from arguments.

```bash
NET_WORTH_PASSPHRASE='your long passphrase' \
  node scripts/encrypt.mjs private/snapshot.private.json public/data.enc.json
```

The script checks the schema, encrypts, decrypts to confirm the round trip, and only then writes the file. It does not print the passphrase. Rebuild and redeploy after replacing `public/data.enc.json`.

### Browser tool

`encrypt.html` is a local page. It is not linked from the dashboard, and `npm run build` does not copy it into `dist/`. GitHub Pages never serves it. Open it from the dev server at [http://127.0.0.1:47321/Networth/encrypt.html](http://127.0.0.1:47321/Networth/encrypt.html). Paste the JSON or choose a file, enter the passphrase twice, and download `data.enc.json`.

Prefer the command line. Do not type a real passphrase into any hosted page.

## Run locally

```bash
npm install
npm test
npm run dev
```

The dev server is [http://127.0.0.1:47321/Networth/](http://127.0.0.1:47321/Networth/). The `/Networth/` prefix matches the GitHub Pages project URL. WebCrypto requires localhost or https.

```bash
npm run build
npm run test:pwa
npm run preview
```

Preview serves the production build at [http://127.0.0.1:47331/Networth/](http://127.0.0.1:47331/Networth/), including the service worker.

## Deploy to GitHub Pages

The published site is a **project site** at [https://smmeyer83.github.io/Networth/](https://smmeyer83.github.io/Networth/).

That URL is the repository `Networth` on the account `smmeyer83`. It is separate from the user site repository `smmeyer83.github.io`, which stays at the root of `https://smmeyer83.github.io/`. Do not put this app in the user-site repository.

The default build base is `/Networth/`. The manifest `id`, `scope`, and `start_url` are `/Networth/`. The service worker is registered at `/Networth/sw.js` with scope `/Networth/`. Icon and apple-touch-icon URLs are under `/Networth/` as well. `npm run build` writes only the dashboard to `dist/`: the sample `data.enc.json`, the shell, and the service worker. `encrypt.html`, `sample-data.json`, and anything in `private/` stay out of `dist/`.

`.github/workflows/pages.yml` builds that directory and deploys it with GitHub Actions. Pushing `main` is what publishes. Replace `public/data.enc.json` with a newly encrypted file and push when the real snapshot is ready. Commit that ciphertext only. Do not commit the plaintext, the passphrase, or a second encrypted file.

`index.html` sends `noindex`. GitHub Pages only reads `robots.txt` from the host root (`https://smmeyer83.github.io/robots.txt`), which belongs to the user site. The meta tag on this app still asks crawlers not to index the page. To also block the path from the host robots file, add `Disallow: /Networth/` there.

### What to set on GitHub

1. Sign in as **smmeyer83**.
2. Create a repository named exactly **`Networth`**. Leave it empty: no generated README, no .gitignore, no license. The name has to be `Networth` or the project URL will not be `/Networth/`.
3. Make it **public**. GitHub Free serves Pages from public repositories. A private repository needs GitHub Pro before Pages will publish it.
4. Leave the default branch as **`main`**.
5. Do not add a custom domain on this repository. A custom domain would replace `smmeyer83.github.io`.
6. Settings → Pages → Build and deployment → Source: **GitHub Actions**. Do not choose “Deploy from a branch”. A branch deploy would publish the whole repository, including `sample-data.json` and `encrypt.html`.
7. Settings → Actions → General → Actions permissions: allow actions so the workflow can run.

### Publish

From a clone of this project:

```bash
git remote add origin git@github.com:smmeyer83/Networth.git
git push -u origin main
```

If `origin` already points somewhere else, push this `main` branch to that GitHub URL with a different remote name. Open the Actions tab. The workflow **Deploy GitHub Pages** checks out the code, runs `npm ci` and `npm run build`, refuses the artifact if `encrypt.html` or `sample-data.json` is present, and uploads `dist/`.

The first successful run creates the `github-pages` environment. When the deploy job is green, open [https://smmeyer83.github.io/Networth/](https://smmeyer83.github.io/Networth/). The sample passphrase is `sample-passphrase` until `public/data.enc.json` is replaced.

The service worker asks the network for `data.enc.json` first and uses the cached ciphertext when the network is down. The Home Screen app keeps its own cache, separate from the Chrome tab, so open the icon once while online after each deploy.

### Add to the iPhone Home Screen from Chrome

Chrome on iPhone uses WebKit, the same engine as every other browser on iOS. There is no desktop-Chrome install prompt (`beforeinstallprompt` does not exist there). iOS 16.4 and later let Chrome put a site on the Home Screen, and the manifest’s `display: standalone` is what makes that icon open as its own app instead of a bookmark.

The phone has to be on **iOS 16.4 or newer**, and Chrome should be current (the share-sheet action shipped in Chrome 115). The site has to be **https**. WebCrypto and the service worker are unavailable on plain http, and a Home Screen icon will not decrypt there. Localhost is only for development on a computer.

1. Open [https://smmeyer83.github.io/Networth/](https://smmeyer83.github.io/Networth/) in Chrome. Add that page. The encrypt tool is not on this site.
2. Tap **Share** on the right side of the address bar (the square with an arrow pointing up).
3. Scroll the share sheet and tap **Add to Home Screen**. If it is missing, scroll to the bottom of the sheet, tap **Edit Actions**, and turn **Add to Home Screen** on.
4. The name should already be **Net Worth**, from the manifest short name and `apple-mobile-web-app-title`. If the sheet shows **Open as Web App**, leave it on. Turning it off saves a bookmark that opens in a browser tab instead of a standalone window.
5. Tap **Add**.
6. Leave Chrome and tap the new **Net Worth** icon. It opens fullscreen, without Chrome’s toolbar, in a WebKit web app. The status bar is translucent over the dark page, and the layout pads for the notch and the home indicator.
7. Stay on that first screen while you are online. The icon has its own storage, separate from the Chrome tab, so the service worker installs only after the icon itself is opened. That first online open caches the shell and `data.enc.json`. Later opens work offline.
8. Enter the passphrase and leave the app in front until it unlocks. Decryption is PBKDF2-SHA256 and AES-GCM inside WebKit. On an iPhone that can take a few seconds. A wrong passphrase shows an error and does not save anything.

Safari uses the same WebKit pieces: Share, then Add to Home Screen. The apple touch icon, `apple-mobile-web-app-capable`, and the standalone manifest are already in the build.

If the icon has not been opened for a long time, iOS may drop the cached files. Open it once online again. The passphrase is still never stored.

## What stays off the device

- The passphrase
- The decrypted JSON and the balances on screen
- Any account, backend, or analytics call

The service worker is allowed to store the static shell and `data.enc.json` only. That file is ciphertext.
