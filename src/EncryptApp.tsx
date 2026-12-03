import { useId, useState, type FormEvent } from 'react';
import { SchemaError, parseSnapshot } from './lib/schema.ts';
import { ITERATIONS, VaultError, decryptString, encryptString } from './lib/vault.ts';
import { Mark } from './components/Mark.tsx';

const MAX_CHARS = 2_000_000;

const EXAMPLE = `{
  "asOf": "2026-11-30",
  "notes": "Optional.",
  "assets": [
    {
      "category": "cash",
      "name": "Checking",
      "institution": "Example Bank",
      "last4": "1234",
      "balance": 1000.5,
      "note": "Optional"
    }
  ],
  "liabilities": [
    {
      "category": "credit_card",
      "name": "Card",
      "balance": 200,
      "apr": 19.99,
      "minimumPayment": 25
    }
  ],
  "history": [
    { "date": "2026-01-01", "netWorth": 800 }
  ]
}`;

export function EncryptApp() {
  const passphraseId = useId();
  const confirmId = useId();
  const jsonId = useId();
  const [passphrase, setPassphrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [raw, setRaw] = useState('');
  const [filename, setFilename] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const mismatch = confirm.length > 0 && confirm !== passphrase;

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_CHARS) {
      setMessage({ tone: 'error', text: 'That file is larger than 2 MB.' });
      return;
    }
    setRaw(await file.text());
    setFilename(file.name);
    setMessage(null);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (passphrase.length === 0) {
      setMessage({ tone: 'error', text: 'Enter a passphrase.' });
      return;
    }
    if (passphrase !== confirm) {
      setMessage({ tone: 'error', text: 'Passphrase and confirmation don’t match.' });
      return;
    }
    if (raw.trim().length === 0) {
      setMessage({ tone: 'error', text: 'Paste the snapshot JSON or choose a file.' });
      return;
    }
    if (raw.length > MAX_CHARS) {
      setMessage({ tone: 'error', text: 'That JSON is larger than 2 MB.' });
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      setMessage({ tone: 'error', text: 'That text isn’t valid JSON.' });
      return;
    }
    try {
      parseSnapshot(parsed);
    } catch (error) {
      const text = error instanceof SchemaError ? error.message : 'The snapshot doesn’t match the schema.';
      setMessage({ tone: 'error', text });
      return;
    }

    setBusy(true);
    try {
      const plaintext = JSON.stringify(parsed);
      const envelope = await encryptString(plaintext, passphrase);
      const roundTrip = await decryptString(envelope, passphrase);
      if (roundTrip !== plaintext) {
        throw new Error('Round-trip check failed. Nothing was downloaded.');
      }
      const blob = new Blob([`${JSON.stringify(envelope, null, 2)}\n`], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'data.enc.json';
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setPassphrase('');
      setConfirm('');
      setShow(false);
      setMessage({
        tone: 'ok',
        text: 'Downloaded data.enc.json. It decrypted cleanly with this passphrase before the download. Close the tab when you finish, and publish only the encrypted file.',
      });
    } catch (error) {
      const text =
        error instanceof VaultError || error instanceof Error
          ? error.message
          : 'Encryption failed.';
      setMessage({ tone: 'error', text });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-[720px] px-5 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <p className="rounded-2xl border border-coral/40 bg-coral/10 px-4 py-3 text-[14px] leading-6 text-coral">
        Local tool. Don’t type a real passphrase into a hosted copy of this page. Run it on your own
        machine, download data.enc.json, and upload only that file.
      </p>

      <div className="mt-8 flex items-center gap-4">
        <Mark size={44} />
        <div>
          <p className="text-[11px] font-medium tracking-[0.16em] text-gold uppercase">Not linked from the app</p>
          <h1 className="mt-1 font-serif text-[36px] leading-none text-cream">Encrypt snapshot</h1>
        </div>
      </div>
      <p className="mt-4 max-w-[62ch] text-[15px] leading-6 text-muted">
        PBKDF2-SHA256, {ITERATIONS.toLocaleString('en-US')} iterations, then AES-256-GCM with a random
        salt and IV. The passphrase is used in memory and cleared after a successful download. It is
        not written to storage.
      </p>

      <form className="mt-8" autoComplete="off" onSubmit={onSubmit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={passphraseId} className="text-[13px] font-medium text-cream">
              Passphrase
            </label>
            <input
              id={passphraseId}
              type={show ? 'text' : 'password'}
              value={passphrase}
              onChange={(event) => setPassphrase(event.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={busy}
              className="mt-2 h-12 w-full rounded-2xl border border-line bg-panel px-4 text-base text-cream outline-none disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor={confirmId} className="text-[13px] font-medium text-cream">
              Confirm passphrase
            </label>
            <input
              id={confirmId}
              type={show ? 'text' : 'password'}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={busy}
              aria-invalid={mismatch || undefined}
              className="mt-2 h-12 w-full rounded-2xl border border-line bg-panel px-4 text-base text-cream outline-none disabled:opacity-60"
            />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <button
            type="button"
            className="h-10 rounded-xl px-2 text-[13px] text-muted"
            aria-pressed={show}
            onClick={() => setShow((current) => !current)}
          >
            {show ? 'Hide passphrase' : 'Show passphrase'}
          </button>
          {mismatch ? <p className="text-[13px] text-coral">Those don’t match yet.</p> : <span />}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <label htmlFor={jsonId} className="text-[13px] font-medium text-cream">
            Plaintext JSON
          </label>
          <label className="inline-flex h-10 cursor-pointer items-center rounded-full border border-line px-4 text-[13px] text-cream">
            Choose file
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                void onFile(file);
                event.target.value = '';
              }}
            />
          </label>
        </div>
        {filename ? <p className="mt-2 text-[12px] text-faint">Loaded {filename}. Nothing was uploaded.</p> : null}
        <textarea
          id={jsonId}
          value={raw}
          onChange={(event) => setRaw(event.target.value)}
          spellCheck={false}
          placeholder={EXAMPLE}
          disabled={busy}
          className="mt-2 min-h-72 w-full rounded-2xl border border-line bg-panel px-4 py-3 font-mono text-[13px] leading-5 text-cream outline-none disabled:opacity-60"
        />
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={busy || passphrase.length === 0 || raw.trim().length === 0 || mismatch}
            className="h-12 rounded-2xl bg-gold px-5 text-[15px] font-medium text-ink disabled:opacity-40"
          >
            {busy ? 'Encrypting…' : 'Encrypt and download'}
          </button>
          <button
            type="button"
            className="h-12 rounded-2xl border border-line px-5 text-[15px] text-cream"
            onClick={() => {
              setRaw('');
              setFilename(null);
              setMessage(null);
            }}
          >
            Clear plaintext
          </button>
        </div>
        {message ? (
          <p role="alert" className={`mt-4 text-[14px] leading-6 ${message.tone === 'ok' ? 'text-sage' : 'text-coral'}`}>
            {message.text}
          </p>
        ) : null}
      </form>

      <section className="mt-10 text-[13px] leading-6 text-faint">
        <h2 className="text-[11px] font-medium tracking-[0.16em] uppercase">Shape</h2>
        <p className="mt-2">
          Balances are US dollars. <code className="text-muted">apr</code> is a percent, so 6.25 means
          6.25%. Asset categories: cash, brokerage, retirement, crypto, real_estate, vehicle, business,
          other. Liability categories: credit_card, loan, mortgage. history is optional. The equivalent
          command is <code className="text-muted">node scripts/encrypt.mjs</code>, which reads
          NET_WORTH_PASSPHRASE from the environment.
        </p>
      </section>
    </main>
  );
}
