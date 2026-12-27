/** Without the types of Node.js, because this code also runs in browsers. */
declare const process: { env: Record<string, string | undefined> };

/**
 * Address of an image, or `null` when it has none, so that a placeholder is shown. It is always the
 * original file: how smaller variants are stored is decided together with the upload.
 */
export function mediaUrl(
  image: { storage_key: string } | null | undefined,
  // Next.js replaces exactly this expression in the code for the browser.
  base: string | undefined = process.env.NEXT_PUBLIC_MEDIA_URL,
): string | null {
  if (!image || !base) return null;
  const path = image.storage_key.split('/').map(encodeURIComponent).join('/');
  return `${base.replace(/\/$/, '')}/${path}`;
}
