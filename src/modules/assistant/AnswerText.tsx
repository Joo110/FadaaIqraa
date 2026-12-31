import { Fragment } from 'react';
import type { ReactNode } from 'react';

/**
 * Draws the text of an answer. The text comes from a language model and is never trusted as markup: it is split
 * into paragraphs, list items, bold runs and source numbers here, and everything else is shown exactly as written.
 */
const INLINE = /(\*\*[^*\n]+\*\*|\[\d{1,2}\])/g;
const BULLET = /^\s*(?:[-*•]|\d{1,2}[.)])\s+/;

function inline(text: string, sources: ReadonlySet<number>, onSource?: (index: number) => void): ReactNode[] {
  return text.split(INLINE).map((part, position) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={position}>{part.slice(2, -2)}</strong>;
    }

    const cited = /^\[(\d{1,2})\]$/.exec(part);

    if (cited) {
      const index = Number(cited[1]);

      // A number that names none of the sources of this answer is left as the plain text it is.
      if (sources.has(index)) {
        return (
          <button
            key={position}
            type="button"
            onClick={() => onSource?.(index)}
            className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold/25 px-1 align-baseline text-xs font-bold text-primary hover:bg-gold/50"
          >
            {index}
          </button>
        );
      }
    }

    return <Fragment key={position}>{part}</Fragment>;
  });
}

export interface AnswerTextProps {
  text: string;
  /** The numbers of the sources that came with the answer. */
  sourceIndexes: readonly number[];
  onSource?: (index: number) => void;
}

export function AnswerText({ text, sourceIndexes, onSource }: AnswerTextProps) {
  const sources = new Set(sourceIndexes);
  const blocks: ReactNode[] = [];
  let items: string[] = [];

  const flush = () => {
    if (items.length > 0) {
      const list = items;

      blocks.push(
        <ul key={`list-${blocks.length}`} className="flex list-disc flex-col gap-1 ps-5">
          {list.map((item, position) => (
            <li key={position}>{inline(item, sources, onSource)}</li>
          ))}
        </ul>,
      );
      items = [];
    }
  };

  for (const line of text.split('\n')) {
    if (BULLET.test(line)) {
      items.push(line.replace(BULLET, ''));
    } else {
      flush();

      if (line.trim() !== '') {
        blocks.push(<p key={`line-${blocks.length}`}>{inline(line.replace(/^#{1,6}\s+/, ''), sources, onSource)}</p>);
      }
    }
  }

  flush();

  return (
    <div dir="auto" className="flex flex-col gap-2 break-words text-base leading-7 [overflow-wrap:anywhere]">
      {blocks}
    </div>
  );
}
