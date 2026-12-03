import { AppDataSource } from './data-source';

async function main(): Promise<void> {
  const action = process.argv[2];
  if (action !== 'run' && action !== 'revert' && action !== 'show') {
    throw new Error('Use run, revert or show');
  }
  await AppDataSource.initialize();
  try {
    if (action === 'run')
      console.log(
        'Applied:',
        (await AppDataSource.runMigrations({ transaction: 'each' })).map(
          (m) => m.name,
        ),
      );
    if (action === 'revert') await AppDataSource.undoLastMigration();
    if (action === 'show')
      console.log('Pending migrations:', await AppDataSource.showMigrations());
  } finally {
    await AppDataSource.destroy();
  }
}
main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
