import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { S3Config } from './s3.config';

const settings = {
  S3_ENDPOINT: 'https://s3.example.com',
  S3_BUCKET: 'images',
  S3_ACCESS_KEY_ID: 'key',
  S3_SECRET_ACCESS_KEY: 'secret-value',
};
const read = (values: Record<string, string>) => new S3Config(new ConfigService(values));

describe('S3Config', () => {
  it('is off while the settings are empty', () => {
    expect(read({ S3_ENDPOINT: '', S3_BUCKET: '' }).enabled).toBe(false);
  });

  it('reads the settings, with a default region', () => {
    expect(read(settings)).toMatchObject({ enabled: true, bucket: 'images', region: 'auto' });
    expect(read({ ...settings, S3_REGION: 'eu-central-1' }).region).toBe('eu-central-1');
  });

  it('refuses incomplete or wrong settings without showing their values', () => {
    const wrong = () => read({ ...settings, S3_ENDPOINT: 'wrong-url', S3_BUCKET: '' });
    expect(wrong).toThrow(/^Missing or wrong S3 settings: S3_ENDPOINT, S3_BUCKET$/);
  });
});
