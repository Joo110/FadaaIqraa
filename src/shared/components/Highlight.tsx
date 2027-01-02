import { createContext, Fragment, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';

import { highlightParts, searchWords } from '@/shared/utils/highlight';

const HighlightContext = createContext<readonly string[]>([]);

/** Everything below marks the words of the query where `HighlightedText` shows a text. */
export function HighlightProvider({ query, children }: { query: string; children: ReactNode }) {
  const words = useMemo(() => searchWords(query), [query]);

  return <HighlightContext.Provider value={words}>{children}</HighlightContext.Provider>;
}

/**
 * A text with the searched words marked. Outside a search, or where no word of it occurs, it is the text and
 * nothing else. The parts between the marks stay plain text, so the spaces around a marked word are kept where
 * the name of a link or a button is read out.
 *
 * A marked word keeps the colour of its text in the light theme. In the dark theme it takes the full text colour:
 * the gold behind it is lighter than the surface, and the muted colour of a summary would fall to 3.3 to 1 on it.
 */
export function HighlightedText({ text }: { text: string }) {
  const words = useContext(HighlightContext);
  const parts = useMemo(() => highlightParts(text, words), [text, words]);

  if (words.length === 0 || !parts.some((part) => part.match)) {
    return <>{text}</>;
  }

  return (
    <>
      {parts.map((part, index) =>
        part.match ? (
          <mark key={index} className="rounded-sm bg-gold/35 px-0.5 text-inherit dark:text-ink">
            {part.text}
          </mark>
        ) : (
          <Fragment key={index}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}
