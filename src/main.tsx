import '@fontsource-variable/newsreader';
import '@fontsource-variable/outfit';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Classic worker script (not type:module). WebKit on iPhone, including
  // a Home Screen app added from Chrome, can register that and nothing else.
  registerSW({
    immediate: true,
    onRegisterError() {
      // Online unlock still works when registration fails.
    },
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing root element.');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
