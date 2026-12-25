import dataSource from './data-source';
import { seed } from './seed.service';

async function main() {
  await dataSource.initialize();
  try {
    await seed(dataSource);
    console.log('Seeded cities and catalog');
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
