'use client';

import { useEffect } from 'react';
import { Button } from '../Button';
import { CoverImage } from '../CoverImage';
import { Modal } from '../Modal';

export interface ImageViewerProps {
  images: { id: string; src: string | null }[];
  /** The shown image, or `null` when the viewer is closed. */
  index: number | null;
  onChange: (index: number | null) => void;
  /** What the images belong to: the title, and the letter of a placeholder. */
  title: string;
  closeLabel: string;
  previousLabel: string;
  nextLabel: string;
  /** For example "2 of 3". */
  positionLabel: (position: number, total: number) => string;
}

/** Images of one set, one at a time. The arrow keys move between them, and Escape closes. */
export function ImageViewer({
  images,
  index,
  onChange,
  title,
  closeLabel,
  previousLabel,
  nextLabel,
  positionLabel,
}: ImageViewerProps) {
  const total = images.length;
  const image = index === null ? undefined : images[index];

  useEffect(() => {
    if (index === null || total < 2) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      onChange((index + step + total) % total);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [index, total, onChange]);

  if (index === null || !image) return null;
  const position = positionLabel(index + 1, total);
  const move = (step: number) => () => onChange((index + step + total) % total);
  return (
    <Modal
      open
      onClose={() => onChange(null)}
      title={title}
      closeLabel={closeLabel}
      className="sm:max-w-4xl"
      footer={
        total > 1 ? (
          <div className="flex w-full items-center justify-between gap-4">
            <Button variant="primary-outline" aria-label={previousLabel} onClick={move(-1)}>
              <span aria-hidden="true">←</span>
            </Button>
            <span role="status" className="text-sm text-text-secondary">
              {position}
            </span>
            <Button variant="primary-outline" aria-label={nextLabel} onClick={move(1)}>
              <span aria-hidden="true">→</span>
            </Button>
          </div>
        ) : null
      }
    >
      <CoverImage
        key={image.id}
        src={image.src}
        name={title}
        alt={`${title}: ${position}`}
        fit="contain"
        eager
        className="h-96 max-h-[60vh] w-full"
      />
    </Modal>
  );
}
