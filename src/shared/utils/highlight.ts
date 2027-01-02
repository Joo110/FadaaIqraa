/**
 * The same folding the server applies before it compares two texts: marks and tatweel are dropped, the forms of
 * alef, yeh, heh and kaf are brought together, digits become Latin digits, Latin letters lose case and accents, and
 * everything that is neither a letter nor a digit separates words.
 */
const FOLDED: Readonly<Record<string, string>> = {
  '\u0622': '\u0627',
  '\u0623': '\u0627',
  '\u0625': '\u0627',
  '\u0671': '\u0627',
  '\u0672': '\u0627',
  '\u0673': '\u0627',
  '\u0675': '\u0627',
  '\u0649': '\u064A',
  '\u06CC': '\u064A',
  '\u06D2': '\u064A',
  '\u06D0': '\u064A',
  '\u0629': '\u0647',
  '\u06C1': '\u0647',
  '\u06BE': '\u0647',
  '\u06D5': '\u0647',
  '\u06C0': '\u0647',
  '\u06C3': '\u0647',
  '\u06A9': '\u0643',
  '\u06AA': '\u0643',
  '\u0131': 'i',
  '\u00DF': 'ss',
  '\u00E6': 'ae',
  '\u0153': 'oe',
  '\u00F8': 'o',
  '\u0142': 'l',
  '\u0111': 'd',
};

const MARK = /\p{Mn}|\p{Me}|\p{Cf}|\u0640/u;
const WORD_CHARACTER = /[\p{L}\p{N}]/u;

function foldCharacter(character: string): string {
  let folded = '';

  for (const part of character.normalize('NFD')) {
    if (MARK.test(part)) {
      continue;
    }

    const lower = part.toLowerCase();
    const code = lower.codePointAt(0) ?? 0;

    if (code >= 0x0660 && code <= 0x0669) {
      folded += String(code - 0x0660);
    } else if (code >= 0x06f0 && code <= 0x06f9) {
      folded += String(code - 0x06f0);
    } else if (FOLDED[lower] !== undefined) {
      folded += FOLDED[lower];
    } else if (WORD_CHARACTER.test(lower)) {
      folded += lower;
    } else {
      folded += ' ';
    }
  }

  return folded;
}

/** The words of a query, folded, each once. */
export function searchWords(query: string): string[] {
  const folded = Array.from(query, foldCharacter).join('');

  return Array.from(new Set(folded.split(' ').filter((word) => word.length > 0)));
}

export interface TextPart {
  text: string;
  match: boolean;
}

/**
 * Splits a text where it holds one of the words of the query, comparing folded letters but returning the text as it
 * was written. A text without a match comes back as one part.
 */
export function highlightParts(text: string, words: readonly string[]): TextPart[] {
  if (!text || words.length === 0) {
    return [{ text, match: false }];
  }

  // Every folded character remembers which character of the original it came from.
  const characters = Array.from(text);
  let folded = '';
  const origin: number[] = [];

  characters.forEach((character, index) => {
    for (const part of foldCharacter(character)) {
      folded += part;
      origin.push(index);
    }
  });

  const marked = new Array<boolean>(characters.length).fill(false);
  let found = false;

  for (const word of words) {
    let from = 0;

    while (word.length > 0) {
      const at = folded.indexOf(word, from);

      if (at < 0) {
        break;
      }

      for (let position = at; position < at + word.length; position++) {
        const index = origin[position];

        if (index !== undefined) {
          marked[index] = true;
        }
      }

      found = true;
      from = at + word.length;
    }
  }

  if (!found) {
    return [{ text, match: false }];
  }

  // Marks that follow a matched letter belong to it, so a word is not cut in the middle of a letter.
  for (let index = 1; index < characters.length; index++) {
    if (marked[index - 1] && !marked[index] && foldCharacter(characters[index] ?? '') === '') {
      marked[index] = true;
    }
  }

  const parts: TextPart[] = [];

  characters.forEach((character, index) => {
    const match = marked[index] ?? false;
    const last = parts[parts.length - 1];

    if (last && last.match === match) {
      last.text += character;
    } else {
      parts.push({ text: character, match });
    }
  });

  return parts;
}
