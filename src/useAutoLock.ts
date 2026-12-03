import { useEffect } from 'react';
import { BACKGROUND_LOCK_MS } from './lib/constants.ts';

/**
 * While the snapshot is unlocked, hide it as soon as the page is backgrounded
 * and drop it from memory after a few minutes. A page restored from the
 * back-forward cache is locked immediately because that restore keeps the
 * old JavaScript heap.
 */
export function useAutoLock(
  active: boolean,
  lock: () => void,
  setConcealed: (concealed: boolean) => void,
): void {
  useEffect(() => {
    if (!active) return;

    let hiddenAt = 0;
    let timer = 0;

    const conceal = () => {
      document.documentElement.classList.add('is-concealed');
      setConcealed(true);
    };

    const onHide = () => {
      hiddenAt = Date.now();
      conceal();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        lock();
      }, BACKGROUND_LOCK_MS);
    };

    const onShow = () => {
      window.clearTimeout(timer);
      const elapsed = hiddenAt === 0 ? 0 : Date.now() - hiddenAt;
      hiddenAt = 0;
      if (elapsed >= BACKGROUND_LOCK_MS) {
        lock();
        return;
      }
      document.documentElement.classList.remove('is-concealed');
      setConcealed(false);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onHide();
      else onShow();
    };

    const onPageHide = () => {
      onHide();
    };

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) lock();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);

    return () => {
      window.clearTimeout(timer);
      document.documentElement.classList.remove('is-concealed');
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [active, lock, setConcealed]);
}
