import { DeleteObjectsCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable, Logger } from '@nestjs/common';
import { unavailable } from '../../common/errors';
import { S3Config } from '../../configs/s3.config';
import { ImageStorage } from './image-storage';

const TIMEOUT_MS = 20_000;
/** The most that S3 removes in one request. */
const MAX_REMOVED = 1000;

const storageUnavailable = () =>
  unavailable('IMAGE_STORAGE_UNAVAILABLE', 'Images cannot be uploaded now');

/** Amazon S3 or a compatible storage, such as Cloudflare R2. */
@Injectable()
export class S3ImageStorage extends ImageStorage {
  private readonly logger = new Logger('ImageStorage');
  private readonly client: S3Client;

  constructor(private readonly config: S3Config) {
    super();
    this.client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.access_key_id,
        secretAccessKey: config.secret_access_key,
      },
      // R2 does not support all the checksums that the SDK adds by default.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  public async upload(key: string, content: Buffer, content_type: string): Promise<void> {
    if (!this.config.enabled) throw storageUnavailable();
    const command = new PutObjectCommand({
      Bucket: this.config.bucket,
      Key: key,
      Body: content,
      ContentType: content_type,
      // A key is never used for another file.
      CacheControl: 'public, max-age=31536000, immutable',
    });
    try {
      await this.client.send(command, { abortSignal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (error) {
      this.logger.error(`File not stored (${(error as Error).name}): ${key}`);
      throw storageUnavailable();
    }
  }

  public async remove(keys: string[]): Promise<void> {
    if (!this.config.enabled) return;
    for (let start = 0; start < keys.length; start += MAX_REMOVED) {
      await this.removePart(keys.slice(start, start + MAX_REMOVED));
    }
  }

  private async removePart(keys: string[]): Promise<void> {
    const command = new DeleteObjectsCommand({
      Bucket: this.config.bucket,
      Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
    });
    try {
      const { Errors = [] } = await this.client.send(command, {
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      });
      for (const { Key, Code } of Errors) this.logger.error(`File not removed (${Code}): ${Key}`);
    } catch (error) {
      this.logger.error(`Files not removed (${(error as Error).name}): ${keys.join(', ')}`);
    }
  }
}
