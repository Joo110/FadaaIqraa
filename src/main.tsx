import '@fontsource-variable/noto-sans-arabic';
import '@fontsource-variable/noto-sans';
// Bengali has no glyphs in the two fonts above. The file is split by script, so it is only downloaded by a browser
// that actually shows Bengali text.
import '@fontsource-variable/noto-sans-bengali';
import './styles/globals.css';

import { StrictMode, startTransition } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/App';
import { primeFirstPaint } from './app/firstPaint';
import { createQueryClient } from './shared/api';

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root element was not found.');
}

const root = createRoot(container);
const queryClient = createQueryClient();

// The loading mark of index.html stays until it is known what stands on the first screen, which is usually at once.
void primeFirstPaint(queryClient).then(() => {
  // As a transition the first render is done in short steps instead of one long one, which on a phone would keep the
  // browser from doing anything else for a quarter of a second. The loading mark stays until the page is complete.
  startTransition(() => {
    root.render(
      <StrictMode>
        <App queryClient={queryClient} />
      </StrictMode>,
    );
  });
});
