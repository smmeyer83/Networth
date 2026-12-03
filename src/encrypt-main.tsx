import '@fontsource-variable/newsreader';
import '@fontsource-variable/outfit';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { EncryptApp } from './EncryptApp.tsx';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing root element.');

createRoot(root).render(
  <StrictMode>
    <EncryptApp />
  </StrictMode>,
);
