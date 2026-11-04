/**
 * One-off: add the After Sales content keys to the existing database without
 * touching any other data. Run: bun prisma/seed-aftersales.ts
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

const content: Record<string, string> = {
  aftersales_kicker: 'WORKSHOP · WARRANTY · GENUINE PARTS',
  aftersales_title: 'After sales that keeps you riding.',
  aftersales_text:
    'Buying the bike is only the beginning. Our factory-trained technicians, genuine CFMoto parts and transparent service menu keep your machine ready — from the daily Pokhara commute to the Annapurna circuit.',
  aftersales_image: '/images/showroom.png',
  aftersales_service1_title: 'Periodic maintenance',
  aftersales_service1_text:
    'Factory-schedule services with genuine filters, fluids and a 20-point inspection — the honest way to protect your warranty and your resale value.',
  aftersales_service2_title: 'Warranty & claims',
  aftersales_service2_text:
    'Every new CFMoto carries the full factory warranty, handled in-house. We diagnose, claim and repair — you just ride.',
  aftersales_service3_title: 'Crash & repair work',
  aftersales_service3_text:
    'From dropped-bike scuffs to full accident rebuilds, our workshop restores your CFMoto with genuine body and mechanical parts.',
  aftersales_service4_title: 'Tyres, chains & consumables',
  aftersales_service4_text:
    'Tyre fitting, chain-sprocket replacement, brakes and batteries — wear parts in stock and fitted while you wait wherever possible.',
  aftersales_warranty_title: 'Ride backed by warranty',
  aftersales_warranty_text:
    'Every CFMoto sold at Buddha Chowk is covered by the official CFMOTO Nepal factory warranty when serviced to schedule with genuine parts. Book with us and the paperwork takes care of itself.',
  aftersales_booking_title: 'Book your CFMoto in',
  aftersales_booking_text:
    'Tell us what your machine needs — our service advisor calls back within working hours to confirm the slot and quote.',
  workshop_hours: 'Sun–Fri 10:00–18:00 · Walk-ins welcome',
};

async function main() {
  for (const [key, value] of Object.entries(content)) {
    await db.siteContent.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }
  const count = await db.siteContent.count();
  console.log(`After Sales content keys upserted. SiteContent rows: ${count}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
