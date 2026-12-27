import { HttpException } from '@nestjs/common';
import dataSource from '../database/data-source';
import { inviteAdmin, parseArguments, USAGE, UsageError } from './invite-command';

async function main() {
  const input = parseArguments(process.argv.slice(2));
  await dataSource.initialize();
  try {
    console.log(await inviteAdmin(dataSource, input));
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  if (error instanceof UsageError) console.error(`${error.message}\n\n${USAGE}`);
  // A refusal, for example because the person is an admin already.
  else console.error(error instanceof HttpException ? error.message : error);
  process.exitCode = 1;
});
