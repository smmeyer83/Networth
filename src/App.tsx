import { useCallback, useState } from 'react';
import { Dashboard } from './components/Dashboard.tsx';
import { LockScreen } from './components/LockScreen.tsx';
import type { Snapshot } from './lib/schema.ts';
import { useAutoLock } from './useAutoLock.ts';

export default function App() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [concealed, setConcealed] = useState(false);
  const lock = useCallback(() => {
    setSnapshot(null);
    setConcealed(false);
  }, []);
  useAutoLock(snapshot !== null, lock, setConcealed);

  if (!snapshot) return <LockScreen onUnlocked={setSnapshot} />;
  return <Dashboard snapshot={snapshot} concealed={concealed} onLock={lock} />;
}
