import { prisma } from '../database/client.js';

async function main() {
  console.log('\n================== 1. PG-BOSS QUEUE JOBS (pgboss.job) ==================');
  try {
    const jobs = await prisma.$queryRawUnsafe(`
      SELECT 
        id, 
        name as queue, 
        state, 
        retry_count as retries, 
        data,
        output,
        created_on, 
        started_on, 
        completed_on 
      FROM pgboss.job 
      ORDER BY created_on DESC 
      LIMIT 10;
    `);

    if (!jobs || jobs.length === 0) {
      console.log('No jobs found in pgboss.job.');
    } else {
      console.table(jobs);
      console.log('Latest Job Payload (data):', JSON.stringify(jobs[0].data, null, 2));
      console.log('Latest Job Failure Error (output):', JSON.stringify(jobs[0].output, null, 2));
    }
  } catch (err) {
    console.log('pgboss.job query note:', err.message);
  }

  console.log('\n================== 2. APPLICATION NOTIFICATION LOGS ==================');
  try {
    const logs = await prisma.notificationLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    if (!logs || logs.length === 0) {
      console.log('No notification logs found.');
    } else {
      console.table(
        logs.map((l) => ({
          ID: l.id.slice(0, 8) + '...',
          Recipient: l.recipient,
          Template: l.template,
          Status: l.status,
          Attempts: l.attempts,
          Error: l.error ? l.error.slice(0, 35) + '...' : 'none',
          Created: l.createdAt ? l.createdAt.toISOString().slice(11, 19) : '-',
          SentAt: l.sentAt ? l.sentAt.toISOString().slice(11, 19) : '-',
        }))
      );
    }
  } catch (err) {
    console.error('NotificationLog query error:', err.message);
  }

  console.log('========================================================================\n');
}

main()
  .catch((e) => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });

