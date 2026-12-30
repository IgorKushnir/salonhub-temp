'use client';

import { useId, useRef } from 'react';
import { Button } from '../Button';
import { CoverImage } from '../CoverImage';
import { Icon } from '../Icon';

export interface UploadedImageItem {
  id: string;
  /** `null` shows the first letter of the name. */
  src: string | null;
  alt: string;
  removeLabel: string;
}

export interface ImageUploadProps {
  images: UploadedImageItem[];
  /** Its first letter stands for an image that cannot be shown. */
  name: string;
  /** With one, a new image replaces the previous. */
  max?: number;
  /** MIME types that can be chosen. */
  accept: readonly string[];
  onSelect: (file: File) => void;
  onRemove: (id: string) => void;
  /** Text of the button that chooses a file. */
  uploadLabel: string;
  hint?: string;
  error?: string;
  /** While an image is uploaded or removed. */
  disabled?: boolean;
  /** Size and shape of each image. */
  imageClassName?: string;
}

/** Uploaded images with a button to remove each, and a button that chooses one more. */
export function ImageUpload({
  images,
  name,
  max = 1,
  accept,
  onSelect,
  onRemove,
  uploadLabel,
  hint,
  error,
  disabled = false,
  imageClassName = 'size-28 rounded-lg',
}: ImageUploadProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const text = error ?? hint;

  return (
    <div className="flex flex-col items-start gap-4">
      {images.length ? (
        <ul className="m-0 flex list-none flex-wrap gap-4 p-0">
          {images.map((image) => (
            <li key={image.id} className="flex flex-col items-center gap-2">
              <CoverImage src={image.src} name={name} alt={image.alt} className={imageClassName} />
              <Button
                variant="ghost"
                size="s"
                aria-label={image.removeLabel}
                disabled={disabled}
                onClick={() => onRemove(image.id)}
              >
                <span aria-hidden="true">✕</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {max === 1 || images.length < max ? (
        <>
          <input
            ref={input}
            type="file"
            hidden
            accept={accept.join(',')}
            aria-label={uploadLabel}
            onChange={({ target }) => {
              const [file] = target.files ?? [];
              // Otherwise choosing the same file again would change nothing.
              target.value = '';
              if (file) onSelect(file);
            }}
          />
          <Button
            variant="primary-outline"
            disabled={disabled}
            aria-describedby={text ? id : undefined}
            onClick={() => input.current?.click()}
          >
            <Icon name="image" />
            {uploadLabel}
          </Button>
        </>
      ) : null}
      {text ? (
        <p
          id={id}
          role={error ? 'alert' : undefined}
          className={`m-0 text-xs ${error ? 'text-danger' : 'text-text-secondary'}`}
        >
          {text}
        </p>
      ) : null}
    </div>
  );
}
