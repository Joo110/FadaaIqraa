const STORED_IMAGE = /^(?<folder>.*\/)o-(?<width>\d+)x(?<height>\d+)\.webp(?<rest>[?#].*)?$/;

/** The widths the API stores next to an uploaded image, when the image is wider than them. */
export const STORED_IMAGE_WIDTHS: readonly number[] = [160, 320, 640, 960, 1280, 1920];

export interface ResponsiveSource {
  srcSet: string;
  width: number;
  height: number;
}

/**
 * The smaller copies of an image that was uploaded to the platform, read from its address.
 *
 * The API names the full-size file `o-<width>x<height>.webp` and puts copies named `w<width>.webp` beside it for
 * every standard width below the original. From that name alone the browser can be offered the right size for the
 * screen, and told the shape of the picture before it arrives. Any other address gives `null`.
 */
export function responsiveSources(url: string | null | undefined): ResponsiveSource | null {
  const match = url ? STORED_IMAGE.exec(url) : null;

  if (!match?.groups) {
    return null;
  }

  const width = Number(match.groups.width);
  const height = Number(match.groups.height);
  const folder = match.groups.folder ?? '';

  if (!(width > 0 && height > 0)) {
    return null;
  }

  const smaller = STORED_IMAGE_WIDTHS.filter((candidate) => candidate < width).map((candidate) => `${folder}w${candidate}.webp ${candidate}w`);

  return { srcSet: [...smaller, `${url} ${width}w`].join(', '), width, height };
}

/** The smallest stored copy that is at least `minWidth` wide, for thumbnails in lists. */
export function thumbnailUrl(url: string, minWidth: number): string {
  const sources = responsiveSources(url);

  if (!sources) {
    return url;
  }

  const candidate = STORED_IMAGE_WIDTHS.find((width) => width >= minWidth && width < sources.width);

  return candidate ? url.replace(/o-\d+x\d+\.webp/, `w${candidate}.webp`) : url;
}
