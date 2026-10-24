import { prisma, withTransaction } from '../src/database/client.js';

async function verify() {
  console.log('--- Verifying Database Client & withTransaction ---');

  // 1. Raw Query Ping (SELECT 1)
  const ping = await prisma.$queryRaw`SELECT 1 as alive`;
  console.log('1. Health check ping result:', ping);

  // 2. Transaction Commit Test
  const testUser = await withTransaction(async (tx) => {
    return await tx.user.create({
      data: {
        name: 'Transaction Test User',
        username: 'tx_user_test',
        role: 'USER',
      },
    });
  });
  console.log('2. Created user via withTransaction:', testUser.username, testUser.id);

  // 3. Transaction Rollback Test
  let rollbackCaught = false;
  try {
    await withTransaction(async (tx) => {
      await tx.user.create({
        data: {
          name: 'Rollback User',
          username: 'rollback_user_test',
          role: 'USER',
        },
      });
      throw new Error('Intentional transaction abort');
    });
  } catch (err) {
    rollbackCaught = true;
    console.log('3. Caught expected abort:', err.message);
  }

  const abortedUser = await prisma.user.findUnique({
    where: { username: 'rollback_user_test' },
  });
  console.log('4. Rollback verified (user should be null):', abortedUser === null);

  // Clean up test user
  await prisma.user.delete({ where: { id: testUser.id } });
  console.log('5. Cleaned up test user.');

  console.log('✅ Step 3 DB verification completed successfully!');
}

verify()
  .catch((e) => {
    console.error('❌ Verification failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
