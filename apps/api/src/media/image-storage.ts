import { DeleteObjectsCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Logger } from '@nestjs/common';

/** Where the files of uploaded images are kept. Anybody can read them by their key. */
export abstract class ImageStorage {
  /** Without it, images cannot be uploaded. */
  abstract readonly enabled: boolean;
  /** Throws when the file could not be stored. */
  abstract put(key: string, content: Buffer, content_type: string): Promise<void>;
  /** Never throws: a file that could not be removed is only logged. */
  abstract remove(keys: string[]): Promise<void>;
}

export class DisabledImageStorage extends ImageStorage {
  readonly enabled = false;
  put(): Promise<void> {
    return Promise.reject(new Error('No image storage is configured'));
  }
  remove(): Promise<void> {
    return Promise.resolve();
  }
}

export interface R2Config {
  endpoint: string;
  bucket: string;
  access_key_id: string;
  secret_access_key: string;
}

const TIMEOUT_MS = 20_000;
/** The most that one request may remove. */
const MAX_REMOVED = 1000;

/** Cloudflare R2 through its S3 API. */
export class R2ImageStorage extends ImageStorage {
  readonly enabled = true;
  private readonly logger = new Logger('ImageStorage');
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor({ endpoint, bucket, access_key_id, secret_access_key }: R2Config) {
    super();
    this.bucket = bucket;
    this.client = new S3Client({
      endpoint,
      region: 'auto',
      forcePathStyle: true,
      credentials: { accessKeyId: access_key_id, secretAccessKey: secret_access_key },
      // R2 does not support all the checksums that the SDK adds by default.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  async put(key: string, content: Buffer, content_type: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: content,
        ContentType: content_type,
        // A key is never used for another file.
        CacheControl: 'public, max-age=31536000, immutable',
      }),
      { abortSignal: AbortSignal.timeout(TIMEOUT_MS) },
    );
  }

  async remove(keys: string[]): Promise<void> {
    for (let start = 0; start < keys.length; start += MAX_REMOVED) {
      const part = keys.slice(start, start + MAX_REMOVED);
      try {
        const { Errors = [] } = await this.client.send(
          new DeleteObjectsCommand({
            Bucket: this.bucket,
            Delete: { Objects: part.map((Key) => ({ Key })), Quiet: true },
          }),
          { abortSignal: AbortSignal.timeout(TIMEOUT_MS) },
        );
        if (Errors.length)
          this.logNotRemoved(
            Errors.map(({ Key }) => Key),
            Errors[0]!.Code,
          );
      } catch (error) {
        this.logNotRemoved(part, (error as Error).name);
      }
    }
  }

  private logNotRemoved(keys: (string | undefined)[], reason: string | undefined) {
    this.logger.error(`Files not removed (${reason}): ${keys.join(', ')}`);
  }
}

/** The storage the environment describes. A half of the settings stops the start of the API. */
export function createImageStorage(config: Partial<R2Config>): ImageStorage {
  const { endpoint, bucket, access_key_id, secret_access_key } = config;
  if (!endpoint && !bucket && !access_key_id && !secret_access_key) {
    return new DisabledImageStorage();
  }
  if (!endpoint || !bucket || !access_key_id || !secret_access_key) {
    throw new Error(
      'Set all of R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY, or none',
    );
  }
  return new R2ImageStorage({ endpoint, bucket, access_key_id, secret_access_key });
}
