/**
 * One-off maintenance script: add the homepage event content keys to the
 * EXISTING database without touching any other data (no wipe, no reseed).
 * Run: bun prisma/seed-events.ts
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

const EVENTS: Record<string, string> = {
  event1_title: 'Dashain–Tihar Ride Fest',
  event1_date: 'This month',
  event1_location: 'CFMoto Pokhara — Buddha Chowk',
  event1_text:
    'Test ride the full 2026 lineup, festival offers on the 450MT and a free riding jacket with every booking this month.',
  event1_image: '/images/hero-450mt.png',
  event2_title: 'Sunday Group Ride — Sarangkot',
  event2_date: 'Every Sunday · 7:00 AM',
  event2_location: 'Meet at the showroom',
  event2_text:
    'Owner-led sunrise ride to the Sarangkot viewpoint. Open to every CFMoto and Zeeho rider — breakfast on us at the top.',
  event2_image: '/images/mc-450mt.png',
  event3_title: 'Free Safety Check Camp',
  event3_date: 'Last Friday of the month',
  event3_location: 'Workshop — Buddha Chowk',
  event3_text:
    'Bring your CFMoto in for a complimentary 20-point inspection by our factory-trained technicians. No appointment needed.',
  event3_image: '/images/showroom.png',
};

async function main() {
  for (const [key, value] of Object.entries(EVENTS)) {
    await db.siteContent.upsert({
      where: { key },
      update: {}, // keep any value a staff member has already set
      create: { key, value },
    });
  }
  console.log(`Ensured ${Object.keys(EVENTS).length} event content keys.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
