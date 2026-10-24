import { UserRole } from '@prisma/client';
import { prisma } from '../src/database/client.js';

async function main() {
  console.log('🌱 Starting seed...');

  // Seed sample admin user for local development if not already present
  const adminEmail = 'admin@rally.events';
  const existingAdmin = await prisma.user.findFirst({
    where: { role: UserRole.ADMIN },
  });

  if (!existingAdmin) {
    const admin = await prisma.user.create({
      data: {
        name: 'System Admin',
        username: 'admin',
        role: UserRole.ADMIN,
      },
    });
    console.log(`Created admin user: ${admin.username} (${admin.id})`);
  } else {
    console.log(`Admin user already exists: ${existingAdmin.username}`);
  }

  console.log('✅ Seed completed.');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
