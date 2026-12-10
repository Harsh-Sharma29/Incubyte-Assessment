import 'dotenv/config';
import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import { z } from 'zod';

const seedEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  ADMIN_SEED_NAME: z.string().trim().min(2, 'ADMIN_SEED_NAME must be at least 2 characters'),
  ADMIN_SEED_EMAIL: z.string().trim().email('ADMIN_SEED_EMAIL must be a valid email'),
  ADMIN_SEED_PASSWORD: z
    .string()
    .min(12, 'ADMIN_SEED_PASSWORD must be at least 12 characters'),
});

async function seedAdmin(): Promise<void> {
  const env = seedEnvSchema.parse(process.env);

  if (env.NODE_ENV !== 'development') {
    throw new Error('Development admin seed can only run when NODE_ENV=development.');
  }

  const normalizedEmail = env.ADMIN_SEED_EMAIL.toLowerCase();
  const passwordHash = await bcrypt.hash(env.ADMIN_SEED_PASSWORD, 12);
  const prisma = new PrismaClient();

  try {
    const admin = await prisma.user.upsert({
      where: { email: normalizedEmail },
      update: {
        name: env.ADMIN_SEED_NAME,
        passwordHash,
        role: UserRole.ADMIN,
      },
      create: {
        name: env.ADMIN_SEED_NAME,
        email: normalizedEmail,
        passwordHash,
        role: UserRole.ADMIN,
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    console.log(`Seeded admin account: ${admin.email} (${admin.role})`);
  } finally {
    await prisma.$disconnect();
  }
}

seedAdmin().catch((error: unknown) => {
  console.error('Failed to seed development admin account:', error);
  process.exit(1);
});
