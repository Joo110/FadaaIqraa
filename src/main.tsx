import '@fontsource-variable/noto-sans-arabic';
import '@fontsource-variable/noto-sans';
// Bengali has no glyphs in the two fonts above. The file is split by script, so it is only downloaded by a browser
// that actually shows Bengali text.
import '@fontsource-variable/noto-sans-bengali';
import './styles/globals.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/App';

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root element was not found.');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
