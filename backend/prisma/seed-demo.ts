import 'dotenv/config';
import { BookingStatus, PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import { z } from 'zod';

const demoEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  ADMIN_SEED_NAME: z.string().trim().min(2).optional(),
  ADMIN_SEED_EMAIL: z.string().trim().email().optional(),
  ADMIN_SEED_PASSWORD: z.string().min(12).optional(),
});

interface DemoEventSpec {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  daysAhead: number;
  ticketPriceCents: number;
  totalSeats: number;
}

const DEMO_EVENTS: DemoEventSpec[] = [
  {
    eventCode: 'TECH2027',
    name: 'AI Engineering Summit 2027',
    venue: 'Pragati Maidan, New Delhi',
    category: 'Conference',
    daysAhead: 20,
    ticketPriceCents: 150000,
    totalSeats: 200,
  },
  {
    eventCode: 'JAZZ2027',
    name: 'Midnight Jazz Gala',
    venue: 'NCPA Tata Theatre, Mumbai',
    category: 'Concert',
    daysAhead: 35,
    ticketPriceCents: 250000,
    totalSeats: 120,
  },
  {
    eventCode: 'NODE2027',
    name: 'PostgreSQL & Prisma Deep Dive',
    venue: 'Indiranagar Tech Hub, Bengaluru',
    category: 'Workshop',
    daysAhead: 12,
    ticketPriceCents: 99900,
    totalSeats: 60,
  },
  {
    eventCode: 'CRIC2027',
    name: 'Champions Charity T20 Night',
    venue: 'M. Chinnaswamy Stadium, Bengaluru',
    category: 'Sports',
    daysAhead: 45,
    ticketPriceCents: 120000,
    totalSeats: 300,
  },
  {
    eventCode: 'LAUGH2027',
    name: 'Late Night Standup Collective',
    venue: 'Canvas Laugh Club, Gurugram',
    category: 'Comedy',
    daysAhead: 8,
    ticketPriceCents: 75000,
    totalSeats: 10,
  },
  {
    eventCode: 'PLAY2027',
    name: 'Modern Indian Theatre Showcase',
    venue: 'Kamani Auditorium, New Delhi',
    category: 'Theatre',
    daysAhead: 52,
    ticketPriceCents: 60000,
    totalSeats: 150,
  },
  {
    eventCode: 'FREE2027',
    name: 'Open Source Builders Meetup',
    venue: 'T-Hub Phase 2, Hyderabad',
    category: 'Conference',
    daysAhead: 15,
    ticketPriceCents: 0,
    totalSeats: 90,
  },
  {
    eventCode: 'SOLDOUT27',
    name: 'Indie Acoustic Sunset Session',
    venue: 'Mehboob Studio, Mumbai',
    category: 'Concert',
    daysAhead: 28,
    ticketPriceCents: 180000,
    totalSeats: 4,
  },
];

function futureDateDaysAhead(days: number): Date {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  return date;
}

async function seedDemoData(): Promise<void> {
  const env = demoEnvSchema.parse(process.env);

  if (env.NODE_ENV !== 'development') {
    throw new Error('Demo seed can only run when NODE_ENV=development.');
  }

  if (env.DATABASE_URL.toLowerCase().includes('event_booking_test')) {
    throw new Error('Refusing to seed demo data into event_booking_test.');
  }

  const prisma = new PrismaClient();

  try {
    let adminUsers = await prisma.user.findMany({
      where: { role: UserRole.ADMIN },
      orderBy: { createdAt: 'asc' },
      take: 2,
    });

    if (adminUsers.length === 0) {
      if (!env.ADMIN_SEED_NAME || !env.ADMIN_SEED_EMAIL || !env.ADMIN_SEED_PASSWORD) {
        throw new Error(
          'No ADMIN user exists in the database. Run `npm --prefix backend run db:seed` first.',
        );
      }
      const passwordHash = await bcrypt.hash(env.ADMIN_SEED_PASSWORD, 12);
      const createdAdmin = await prisma.user.create({
        data: {
          name: env.ADMIN_SEED_NAME,
          email: env.ADMIN_SEED_EMAIL.toLowerCase(),
          passwordHash,
          role: UserRole.ADMIN,
        },
      });
      adminUsers = [createdAdmin];
    }

    const admin = adminUsers[0];

    let customerUsers = await prisma.user.findMany({
      where: { role: UserRole.USER },
      orderBy: { createdAt: 'asc' },
      take: 2,
    });

    if (customerUsers.length === 0) {
      const demoPasswordHash = await bcrypt.hash('DemoUserPassword123', 12);
      const demoCustomer = await prisma.user.create({
        data: {
          name: 'Demo Attendee',
          email: 'demo.user@example.com',
          passwordHash: demoPasswordHash,
          role: UserRole.USER,
        },
      });
      customerUsers = [demoCustomer];
    }

    const result = await prisma.$transaction(async (tx) => {
      let createdEventsCount = 0;
      const eventsByCode = new Map<string, Awaited<ReturnType<typeof tx.event.create>>>();

      for (const spec of DEMO_EVENTS) {
        const existing = await tx.event.findUnique({
          where: { eventCode: spec.eventCode },
        });
        if (existing) {
          eventsByCode.set(spec.eventCode, existing);
          continue;
        }

        const created = await tx.event.create({
          data: {
            eventCode: spec.eventCode,
            name: spec.name,
            venue: spec.venue,
            category: spec.category,
            startsAt: futureDateDaysAhead(spec.daysAhead),
            ticketPriceCents: spec.ticketPriceCents,
            totalSeats: spec.totalSeats,
            availableSeats: spec.totalSeats,
            createdById: admin.id,
          },
        });
        eventsByCode.set(spec.eventCode, created);
        createdEventsCount += 1;
      }

      const bookingPlans: Array<{
        userId: string;
        eventCode: string;
        tickets: number;
        status: BookingStatus;
      }> = [];

      const primaryCustomer = customerUsers[0];
      bookingPlans.push(
        { userId: primaryCustomer.id, eventCode: 'TECH2027', tickets: 2, status: BookingStatus.CONFIRMED },
        { userId: primaryCustomer.id, eventCode: 'LAUGH2027', tickets: 4, status: BookingStatus.CONFIRMED },
        { userId: primaryCustomer.id, eventCode: 'JAZZ2027', tickets: 1, status: BookingStatus.CANCELLED },
        { userId: primaryCustomer.id, eventCode: 'SOLDOUT27', tickets: 2, status: BookingStatus.CONFIRMED },
      );

      if (customerUsers[1]) {
        bookingPlans.push(
          { userId: customerUsers[1].id, eventCode: 'JAZZ2027', tickets: 2, status: BookingStatus.CONFIRMED },
          { userId: customerUsers[1].id, eventCode: 'SOLDOUT27', tickets: 2, status: BookingStatus.CONFIRMED },
        );
      }

      for (const adminUser of adminUsers) {
        bookingPlans.push(
          { userId: adminUser.id, eventCode: 'NODE2027', tickets: 2, status: BookingStatus.CONFIRMED },
          { userId: adminUser.id, eventCode: 'PLAY2027', tickets: 1, status: BookingStatus.CANCELLED },
        );
      }

      const seededUserIds = new Set<string>();
      for (const userId of new Set(bookingPlans.map((p) => p.userId))) {
        const count = await tx.booking.count({ where: { userId } });
        if (count === 0) {
          seededUserIds.add(userId);
        }
      }

      let createdBookingsCount = 0;
      for (const plan of bookingPlans) {
        if (!seededUserIds.has(plan.userId)) {
          continue;
        }
        const targetEvent = eventsByCode.get(plan.eventCode);
        if (!targetEvent || targetEvent.deletedAt) {
          continue;
        }
        if (plan.status === BookingStatus.CONFIRMED && targetEvent.availableSeats < plan.tickets) {
          continue;
        }

        const totalPriceCents = targetEvent.ticketPriceCents * plan.tickets;
        if (plan.status === BookingStatus.CONFIRMED) {
          const updatedEvent = await tx.event.update({
            where: { id: targetEvent.id },
            data: { availableSeats: { decrement: plan.tickets } },
          });
          eventsByCode.set(plan.eventCode, updatedEvent);
        }

        await tx.booking.create({
          data: {
            userId: plan.userId,
            eventId: targetEvent.id,
            tickets: plan.tickets,
            ticketPriceCents: targetEvent.ticketPriceCents,
            totalPriceCents,
            status: plan.status,
            cancelledAt: plan.status === BookingStatus.CANCELLED ? new Date() : null,
          },
        });
        createdBookingsCount += 1;
      }

      return { createdEventsCount, createdBookingsCount };
    });

    console.log(
      `Demo seed complete: created ${result.createdEventsCount} event(s) and ${result.createdBookingsCount} booking(s) in development DB.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

seedDemoData().catch((error: unknown) => {
  console.error('Failed to seed development demo data:', error);
  process.exit(1);
});
