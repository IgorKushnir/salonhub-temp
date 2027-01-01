import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { S3Config } from '../../configs/s3.config';
import { S3ImageStorage } from './s3.provider';

/** A local server in place of S3: it records the requests and gives the prepared answer. */
let requests: { method?: string; url?: string; headers: IncomingHttpHeaders; body: string }[];
let answer: { status: number; body: string };
const server = createServer((request, response) => {
  const parts: Buffer[] = [];
  request.on('data', (part: Buffer) => parts.push(part));
  request.on('end', () => {
    const { method, url, headers } = request;
    requests.push({ method, url, headers, body: Buffer.concat(parts).toString() });
    response.writeHead(answer.status).end(answer.body);
  });
});

let storage: S3ImageStorage;
const create = (values: Record<string, string>) =>
  new S3ImageStorage(new S3Config(new ConfigService(values)));

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  storage = create({
    S3_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    S3_BUCKET: 'images',
    S3_ACCESS_KEY_ID: 'key',
    S3_SECRET_ACCESS_KEY: 'secret',
  });
});
afterAll(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => {
  requests = [];
  answer = { status: 200, body: '' };
});
afterEach(() => vi.restoreAllMocks());

const silenceLog = () => vi.spyOn(Logger.prototype, 'error').mockReturnValue();
const UNAVAILABLE = { status: 503, response: { code: 'IMAGE_STORAGE_UNAVAILABLE' } };
const DENIED = { status: 403, body: '<Error><Code>AccessDenied</Code></Error>' };

describe('upload', () => {
  it('stores the file under its key', async () => {
    await storage.upload('user/1/a.webp', Buffer.from('image'), 'image/webp');
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      method: 'PUT',
      body: 'image',
      headers: {
        'content-type': 'image/webp',
        'cache-control': 'public, max-age=31536000, immutable',
      },
    });
    expect(requests[0]!.url).toMatch(/^\/images\/user\/1\/a\.webp(\?|$)/);
  });

  it('answers 503 when S3 refuses the file', async () => {
    const log = silenceLog();
    answer = DENIED;
    await expect(storage.upload('a', Buffer.from('a'), 'image/webp')).rejects.toMatchObject(
      UNAVAILABLE,
    );
    expect(log).toHaveBeenCalledExactlyOnceWith('File not stored (AccessDenied): a');
  });
});

describe('remove', () => {
  const removedKeys = () =>
    requests.map(({ body }) => [...body.matchAll(/<Key>(.*?)<\/Key>/g)].map(([, key]) => key));

  it('removes files, at most 1000 in a request', async () => {
    answer.body = '<DeleteResult></DeleteResult>';
    const keys = Array.from({ length: 1001 }, (_, index) => `file-${index}`);
    await storage.remove(keys);
    expect(removedKeys()).toEqual([keys.slice(0, 1000), ['file-1000']]);
  });

  it('sends nothing without keys', async () => {
    await storage.remove([]);
    expect(requests).toEqual([]);
  });

  it('only logs files that were not removed', async () => {
    const log = silenceLog();
    answer = DENIED;
    await storage.remove(['a', 'b']);
    answer = {
      status: 200,
      body: '<DeleteResult><Error><Key>c</Key><Code>InternalError</Code></Error></DeleteResult>',
    };
    await storage.remove(['c']);
    expect(log.mock.calls).toEqual([
      ['Files not removed (AccessDenied): a, b'],
      ['File not removed (InternalError): c'],
    ]);
  });
});

it('without settings refuses uploads and removes nothing', async () => {
  const off = create({});
  await expect(off.upload('a', Buffer.from('a'), 'image/webp')).rejects.toMatchObject(UNAVAILABLE);
  await off.remove(['a']);
  expect(requests).toEqual([]);
});
