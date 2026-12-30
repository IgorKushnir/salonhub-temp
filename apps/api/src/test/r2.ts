import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

/** A local server that answers like the S3 API of R2 and remembers the files of one bucket. */
export async function startR2() {
  const files = new Map<string, { content: Buffer; headers: Record<string, unknown> }>();
  const state = { broken: false };
  const server = createServer((request, response) => {
    const parts: Buffer[] = [];
    request.on('data', (part: Buffer) => parts.push(part));
    request.on('end', () => {
      const { pathname, searchParams } = new URL(request.url!, 'http://r2');
      const content = Buffer.concat(parts);
      if (state.broken) {
        response.writeHead(403).end('<Error><Code>AccessDenied</Code></Error>');
      } else if (request.method === 'PUT') {
        files.set(pathname.replace('/images/', ''), { content, headers: request.headers });
        response.writeHead(200).end();
      } else if (request.method === 'POST' && searchParams.has('delete')) {
        for (const [, key] of content.toString().matchAll(/<Key>(.*?)<\/Key>/g)) files.delete(key!);
        response.writeHead(200).end('<DeleteResult></DeleteResult>');
      } else {
        response.writeHead(400).end();
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    files,
    state,
    env: {
      R2_ENDPOINT: `http://127.0.0.1:${port}`,
      R2_BUCKET: 'images',
      R2_ACCESS_KEY_ID: 'key',
      R2_SECRET_ACCESS_KEY: 'secret',
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
