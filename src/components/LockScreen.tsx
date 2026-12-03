import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { BACKGROUND_LOCK_MINUTES } from '../lib/constants.ts';
import { SchemaError, parseSnapshot, type Snapshot } from '../lib/schema.ts';
import { VaultError, decryptString } from '../lib/vault.ts';
import { Mark } from './Mark.tsx';

function vaultFileUrl(): URL {
  return new URL('data.enc.json', document.baseURI);
}

/**
 * The Home Screen icon on iPhone has its own service-worker cache, separate
 * from the Chrome tab. Wait until that worker controls the page, then fetch,
 * so the encrypted file is available offline on the next launch.
 */
async function fetchVault(): Promise<Response> {
  if ('serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      if (registrations.length > 0 && navigator.serviceWorker.controller === null) {
        await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((resolve) => {
            window.setTimeout(resolve, 2500);
          }),
        ]);
      }
    } catch {
      // Online unlock still works if the worker never registers.
    }
  }
  return fetch(vaultFileUrl());
}

export function LockScreen({ onUnlocked }: { onUnlocked: (snapshot: Snapshot) => void }) {
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [passphrase, setPassphrase] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const warm = () => {
      if (!cancelled) {
        void fetchVault().catch(() => {
          /* Unlock reports a missing file. This only warms the encrypted-file cache. */
        });
      }
    };
    warm();
    if (!('serviceWorker' in navigator)) {
      return () => {
        cancelled = true;
      };
    }
    const onController = () => warm();
    navigator.serviceWorker.addEventListener('controllerchange', onController);
    void navigator.serviceWorker.ready.then(() => warm());
    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onController);
    };
  }, []);

  useEffect(() => {
    if (error) inputRef.current?.focus();
  }, [error]);

  async function unlock(value: string) {
    setBusy(true);
    setError(null);
    try {
      let response: Response;
      try {
        response = await fetchVault();
      } catch {
        setError('You’re offline, and this device doesn’t have the encrypted file yet.');
        return;
      }
      if (!response.ok) {
        setError('The encrypted file is missing from this site.');
        return;
      }
      let envelope: unknown;
      try {
        envelope = await response.json();
      } catch {
        setError('The encrypted file isn’t valid JSON.');
        return;
      }
      const plaintext = await decryptString(envelope, value);
      let parsed: unknown;
      try {
        parsed = JSON.parse(plaintext) as unknown;
      } catch {
        setError('The file opened, but the contents aren’t JSON.');
        return;
      }
      onUnlocked(parseSnapshot(parsed));
    } catch (caught) {
      if (caught instanceof VaultError && caught.code === 'passphrase') {
        setError('That passphrase doesn’t match this file.');
      } else if (caught instanceof SchemaError) {
        setError(`The passphrase worked, but the snapshot needs a fix: ${caught.message}`);
      } else if (caught instanceof VaultError) {
        setError(caught.message);
      } else {
        setError('Couldn’t open the encrypted file.');
      }
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || passphrase.length === 0) return;
    void unlock(passphrase);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 pt-[calc(env(safe-area-inset-top)+32px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="pt-8">
        <Mark />
        <p className="mt-8 text-[11px] font-medium tracking-[0.18em] text-gold uppercase">
          Private snapshot
        </p>
        <h1 className="mt-3 font-serif text-[48px] leading-none tracking-[-0.03em] text-cream">
          Net Worth
        </h1>
        <p className="mt-4 max-w-[34ch] text-[15px] leading-6 text-muted">
          Encrypted on this device. The passphrase decrypts your numbers in the browser and is
          never saved.
        </p>
      </div>

      <form className="mt-10" autoComplete="off" onSubmit={onSubmit} aria-busy={busy}>
        <label htmlFor={inputId} className="text-[13px] font-medium text-cream">
          Passphrase
        </label>
        <div className="relative mt-2">
          <input
            ref={inputRef}
            id={inputId}
            type={visible ? 'text' : 'password'}
            value={passphrase}
            onChange={(event) => {
              setPassphrase(event.target.value);
              if (error) setError(null);
            }}
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            disabled={busy}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="h-12 w-full rounded-2xl border border-line bg-panel px-4 pr-16 text-base text-cream outline-none placeholder:text-faint disabled:opacity-60"
          />
          <button
            type="button"
            className="absolute top-1/2 right-2 h-9 -translate-y-1/2 rounded-xl px-3 text-[13px] text-muted"
            aria-pressed={visible}
            aria-label={visible ? 'Hide passphrase' : 'Show passphrase'}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? 'Hide' : 'Show'}
          </button>
        </div>
        {error ? (
          <p id={errorId} role="alert" className="mt-3 text-[14px] leading-5 text-coral">
            {error}
          </p>
        ) : (
          <p className="mt-3 text-[13px] leading-5 text-faint">
            {busy
              ? 'Checking the passphrase. Keep this screen open. On an iPhone it can take a few seconds.'
              : 'A wrong passphrase leaves the file sealed.'}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || passphrase.length === 0}
          className="mt-5 h-12 w-full rounded-2xl bg-gold text-[15px] font-medium text-ink disabled:opacity-40"
        >
          {busy ? 'Unlocking…' : 'Unlock'}
        </button>
      </form>

      <p className="mt-auto pt-10 text-[12px] leading-5 text-faint">
        Leaving the app for {BACKGROUND_LOCK_MINUTES} minutes locks it and forgets the numbers.
        The encrypted file can stay on this device for offline use. The passphrase does not.
      </p>
    </main>
  );
}
