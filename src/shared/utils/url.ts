export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** A path of this site: it starts with one slash and holds no spaces or backslashes, so it cannot lead elsewhere. */
export function isSitePath(value: string): boolean {
  return value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') && !/\s/.test(value);
}

/** Where a button may lead: a page of this site, or a web address. */
export function isLink(value: string): boolean {
  return isSitePath(value) || isHttpUrl(value);
}
