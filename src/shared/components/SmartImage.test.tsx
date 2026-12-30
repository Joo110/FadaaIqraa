import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CARD_IMAGE_SIZES, SmartImage } from './SmartImage';

const UPLOADED = 'https://cdn.example.test/media/2026/12/abc123/o-1600x900.webp';

describe('SmartImage', () => {
  it('offers the stored sizes of an uploaded image and reserves its shape', () => {
    render(<SmartImage src={UPLOADED} alt="غلاف" fallback={<span>بديل</span>} />);
    const image = screen.getByRole('img', { name: 'غلاف' });

    expect(image).toHaveAttribute('src', UPLOADED);
    expect(image.getAttribute('srcset')).toBe(
      [160, 320, 640, 960, 1280].map((width) => `https://cdn.example.test/media/2026/12/abc123/w${width}.webp ${width}w`).join(', ') + `, ${UPLOADED} 1600w`,
    );
    expect(image).toHaveAttribute('sizes', CARD_IMAGE_SIZES);
    expect(image).toHaveAttribute('width', '1600');
    expect(image).toHaveAttribute('height', '900');
    expect(image).toHaveAttribute('loading', 'lazy');
  });

  it('takes the width the caller knows the image is drawn at', () => {
    render(<SmartImage src={UPLOADED} alt="شعار" sizes="192px" fallback={<span>بديل</span>} />);

    expect(screen.getByRole('img', { name: 'شعار' })).toHaveAttribute('sizes', '192px');
  });

  it('leaves an image kept elsewhere exactly as it is', () => {
    render(<SmartImage src="https://images.example.test/cover.jpg" alt="غلاف" sizes="192px" fallback={<span>بديل</span>} />);
    const image = screen.getByRole('img', { name: 'غلاف' });

    expect(image).toHaveAttribute('src', 'https://images.example.test/cover.jpg');
    expect(image).not.toHaveAttribute('srcset');
    expect(image).not.toHaveAttribute('sizes');
    expect(image).not.toHaveAttribute('width');
  });

  it('fetches the leading image first', () => {
    render(<SmartImage src={UPLOADED} alt="غلاف" priority="high" fallback={<span>بديل</span>} />);
    const image = screen.getByRole('img', { name: 'غلاف' });

    expect(image).toHaveAttribute('loading', 'eager');
    expect(image).toHaveAttribute('fetchpriority', 'high');
  });

  it('shows the fallback when there is no image or it cannot be loaded', () => {
    const { rerender } = render(<SmartImage src={null} alt="غلاف" fallback={<span>بديل</span>} />);
    expect(screen.getByText('بديل')).toBeInTheDocument();

    rerender(<SmartImage src={UPLOADED} alt="غلاف" fallback={<span>بديل</span>} />);
    fireEvent.error(screen.getByRole('img', { name: 'غلاف' }));

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('بديل')).toBeInTheDocument();
  });
});
