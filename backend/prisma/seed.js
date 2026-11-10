import { Prisma, UserRole, EventStatus, ModerationStatus } from '@prisma/client';
import { prisma } from '../src/database/client.js';
import { supabaseAdmin } from '../src/config/supabase.js';

/**
 * Ensures default platform settings and initial fee history exist.
 */
async function seedPlatformConfiguration() {
  let settings = await prisma.platformSettings.findFirst({
    orderBy: { createdAt: 'desc' },
  });

  if (!settings) {
    settings = await prisma.platformSettings.create({
      data: {
        platformFeePercent: new Prisma.Decimal('5.00'),
        minPayoutAmount: new Prisma.Decimal('500.00'),
      },
    });
    console.log(
      `Created default platform settings (fee=${settings.platformFeePercent}%, minPayout=${settings.minPayoutAmount} ETB)`
    );
  } else {
    console.log('Platform settings already configured.');
  }

  const existingFeeHistory = await prisma.platformFeeHistory.findFirst();
  if (!existingFeeHistory) {
    await prisma.platformFeeHistory.create({
      data: {
        platformFeePercent: settings.platformFeePercent,
        reason: 'Initial platform fee configuration',
      },
    });
    console.log('Created initial platform fee history entry.');
  }
}

/**
 * Ensures an administrator user exists, syncing with Supabase Auth when credentials are provided.
 */
async function seedAdminUser() {
  const existingAdmin = await prisma.user.findFirst({
    where: { role: UserRole.ADMIN },
  });

  if (existingAdmin) {
    console.log(`Admin user already exists: ${existingAdmin.username || existingAdmin.id}`);
    return existingAdmin;
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@rally.events';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (adminPassword && supabaseAdmin?.auth?.admin) {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: { full_name: 'System Admin' },
    });

    if (!error && data?.user?.id) {
      const admin = await prisma.user.upsert({
        where: { id: data.user.id },
        create: {
          id: data.user.id,
          name: 'System Admin',
          username: 'admin',
          role: UserRole.ADMIN,
        },
        update: {
          role: UserRole.ADMIN,
        },
      });
      console.log(`Seeded Supabase-backed admin user: ${admin.username} (${admin.id})`);
      return admin;
    }

    console.warn(`Supabase admin provisioning skipped: ${error?.message || 'unknown error'}`);
  }

  try {
    const admin = await prisma.user.create({
      data: {
        name: 'System Admin',
        username: 'admin',
        role: UserRole.ADMIN,
      },
    });
    console.log(`Created admin user: ${admin.username} (${admin.id})`);
    return admin;
  } catch (err) {
    console.warn(
      'Skipped standalone admin user insert (provide SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to provision via Supabase Auth):',
      err.message
    );
    return null;
  }
}

/**
 * Optionally seeds a sample published event and ticket tiers in non-production environments
 * when an organizer account already exists.
 */
async function seedSampleEventForExistingOrganizer() {
  if (process.env.NODE_ENV === 'production' || process.env.SEED_SAMPLE_DATA !== 'true') {
    return;
  }

  const organizer = await prisma.user.findFirst({
    where: { role: UserRole.ORGANIZER },
  });

  if (!organizer) {
    console.log('No organizer user found; skipping sample event seed.');
    return;
  }

  const existingEvent = await prisma.event.findFirst({
    where: { organizerId: organizer.id },
  });

  if (existingEvent) {
    console.log(`Organizer already has sample event: ${existingEvent.title}`);
    return;
  }

  const startAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const endAt = new Date(startAt.getTime() + 4 * 60 * 60 * 1000);

  const event = await prisma.event.create({
    data: {
      organizerId: organizer.id,
      title: 'Rally Launch Summit',
      description: 'Community technology and creator gathering in Addis Ababa.',
      category: 'Technology',
      location: 'Addis Ababa, Skylight Convention Hall',
      startAt,
      endAt,
      status: EventStatus.PUBLISHED,
      moderationStatus: ModerationStatus.APPROVED,
      ticketTypes: {
        create: [
          {
            name: 'General Admission',
            description: 'Standard full-day conference access',
            price: new Prisma.Decimal('250.00'),
            quantity: 200,
            purchaseLimit: 5,
          },
          {
            name: 'VIP Pass',
            description: 'Priority seating and speaker lounge access',
            price: new Prisma.Decimal('750.00'),
            quantity: 50,
            purchaseLimit: 2,
          },
        ],
      },
    },
  });

  console.log(`Seeded sample event: ${event.title} (${event.id})`);
}

async function main() {
  console.log('Starting database seed...');
  await seedPlatformConfiguration();
  await seedAdminUser();
  await seedSampleEventForExistingOrganizer();
  console.log('Database seed completed.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
