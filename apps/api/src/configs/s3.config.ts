import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';

const S3Schema = z.object({
  S3_ENDPOINT: z.url(),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
});
const NAMES = S3Schema.keyof().options;

@Injectable()
export class S3Config {
  readonly enabled: boolean;
  readonly endpoint: string = '';
  readonly region: string;
  readonly bucket: string = '';
  readonly access_key_id: string = '';
  readonly secret_access_key: string = '';

  constructor(config: ConfigService) {
    const values = Object.fromEntries(NAMES.map((name) => [name, config.get<string>(name)]));
    this.region = config.get<string>('S3_REGION') || 'auto';
    this.enabled = Object.values(values).some(Boolean);
    if (!this.enabled) return;

    const { data, error } = S3Schema.safeParse(values);
    if (error) {
      const names = error.issues.map((issue) => issue.path.join('.'));
      throw new Error(`Missing or wrong S3 settings: ${names.join(', ')}`);
    }
    this.endpoint = data.S3_ENDPOINT;
    this.bucket = data.S3_BUCKET;
    this.access_key_id = data.S3_ACCESS_KEY_ID;
    this.secret_access_key = data.S3_SECRET_ACCESS_KEY;
  }
}
