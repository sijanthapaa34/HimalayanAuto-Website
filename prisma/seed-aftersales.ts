/**
 * One-off: add the After Sales content keys to the existing database without
 * touching any other data. Run: bun prisma/seed-aftersales.ts
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

const content: Record<string, string> = {
  // ── Hero ────────────────────────────────────────────────────────────
  aftersales_kicker: 'WORKSHOP · WARRANTY · GENUINE PARTS',
  aftersales_title: 'After sales that keeps you riding.',
  aftersales_text:
    'Buying the bike is only the beginning. Our factory-trained technicians, genuine CFMoto parts and transparent service menu keep your machine ready — from the daily Pokhara commute to the Annapurna circuit.',
  aftersales_image: '/images/showroom.png',

  // ── Photo tiles — row 1 (workshop services) ─────────────────────────
  aftersales_service1_title: 'Periodic maintenance',
  aftersales_service1_text:
    'Factory-schedule services with genuine filters, fluids and a 20-point inspection.',
  aftersales_service1_image: '/images/as-maintenance.png',
  aftersales_service1_link: '#service-booking',
  aftersales_service2_title: 'Warranty & claims',
  aftersales_service2_text:
    'Every new CFMoto carries the full factory warranty, handled in-house — diagnose, claim, repair.',
  aftersales_service2_image: '/images/as-warranty.png',
  aftersales_service2_link: '#service-booking',
  aftersales_service3_title: 'Crash & repair work',
  aftersales_service3_text:
    'From dropped-bike scuffs to full accident rebuilds with genuine body and mechanical parts.',
  aftersales_service3_image: '/images/as-repair.png',
  aftersales_service3_link: 'contact',
  aftersales_service4_title: 'Tyres, chains & consumables',
  aftersales_service4_text:
    'Tyre fitting, chain-sprocket replacement, brakes and batteries — fitted while you wait.',
  aftersales_service4_image: '/images/chainkit.png',
  aftersales_service4_link: 'parts',

  // ── Photo tiles — row 2 ─────────────────────────────────────────────
  aftersales_service5_title: 'Genuine spare parts',
  aftersales_service5_text:
    'Factory CFMoto parts on the shelf — filters, brakes, chains and body panels.',
  aftersales_service5_image: '/images/oilfilter.png',
  aftersales_service5_link: 'parts',
  aftersales_service6_title: 'Accessories & riding gear',
  aftersales_service6_text:
    'Helmets, jackets, luggage and genuine CFMoto accessories fitted while you wait.',
  aftersales_service6_image: '/images/jacket.png',
  aftersales_service6_link: 'accessories',
  aftersales_service7_title: 'Explore the range',
  aftersales_service7_text:
    'Every CFMoto model on our floor — naked, sport, adventure and trail.',
  aftersales_service7_image: '/images/mc-450mt.png',
  aftersales_service7_link: 'models',

  // ── Photo tiles — row 3 ─────────────────────────────────────────────
  aftersales_service8_title: 'Book a test ride',
  aftersales_service8_text:
    'Feel the bike before you sign — scheduled rides from Buddha Chowk, Pokhara.',
  aftersales_service8_image: '/images/hero-450mt.png',
  aftersales_service8_link: 'test-ride',
  aftersales_service9_title: 'Visit the showroom',
  aftersales_service9_text:
    'Buddha Chowk-10, Pokhara — open six days a week, walk-ins welcome.',
  aftersales_service9_image: '/images/as-showroom.png',
  aftersales_service9_link: 'contact',
  aftersales_service10_title: 'Our story',
  aftersales_service10_text:
    'Why riders across Gandaki buy, trade and service with us at Buddha Chowk.',
  aftersales_service10_image: '/images/mc-300nk.png',
  aftersales_service10_link: 'about',

  // ── Warranty band ───────────────────────────────────────────────────
  aftersales_warranty_title: 'Ride backed by warranty',
  aftersales_warranty_text:
    'Every CFMoto sold at Buddha Chowk is covered by the official CFMOTO Nepal factory warranty when serviced to schedule with genuine parts. Book with us and the paperwork takes care of itself.',

  // ── Support FAQ ─────────────────────────────────────────────────────
  aftersales_support_title: 'Support',
  aftersales_support_text:
    'Straight answers about buying, owning and servicing your CFMoto — pick a topic or call the workshop.',

  aftersales_faq1_category: 'Motorcycles',
  aftersales_faq1_question: 'Which CFMoto motorcycle is perfect for me?',
  aftersales_faq1_answer:
    'Our motorcycles differ in many ways — naked, sport, adventure and trail — and each offers a different experience. You can explore the range on this site, book a test ride, and choose the motorcycle that fits you best by walking into our showroom at Buddha Chowk, Pokhara.',

  aftersales_faq2_category: 'Motorcycles',
  aftersales_faq2_question: 'Where can I buy a CFMoto motorcycle in Pokhara?',
  aftersales_faq2_answer:
    'At our authorized CFMoto showroom at Buddha Chowk-10, Pokhara. Every motorcycle we sell arrives with the full factory warranty and is serviced here by factory-trained technicians.',

  aftersales_faq3_category: 'Motorcycles',
  aftersales_faq3_question: 'What is the frame number of my motorcycle?',
  aftersales_faq3_answer:
    'The frame number is stamped on the right-hand side of the steering head tube and is also printed in your blue book. Our service desk can help you locate and note it during any visit.',

  aftersales_faq4_category: 'Motorcycles',
  aftersales_faq4_question: 'What is the engine number of my motorcycle?',
  aftersales_faq4_answer:
    'The engine number is stamped on the right-hand side of the crankcase. You will need it for insurance, ownership transfer and some warranty claims — ask us if you cannot find it.',

  aftersales_faq5_category: 'Service & warranty',
  aftersales_faq5_question: 'How often should I service my CFMoto?',
  aftersales_faq5_answer:
    'The first service is due around 500–1,000 km, then roughly every 3,000 km depending on the model and how you ride. The exact schedule is in your owner’s manual — and our service advisors remind you when the next one is due.',

  aftersales_faq6_category: 'Service & warranty',
  aftersales_faq6_question: 'How do I book a service?',
  aftersales_faq6_answer:
    'WhatsApp us, call the workshop, or fill in the booking form at the bottom of this page. Our service advisor calls back within working hours to confirm the slot and quote.',

  aftersales_faq7_category: 'Service & warranty',
  aftersales_faq7_question: 'What does the CFMoto warranty cover?',
  aftersales_faq7_answer:
    'Every new CFMoto sold here carries the official CFMOTO Nepal factory warranty when serviced to schedule with genuine parts. The exact duration and terms vary by model — ask our team and we will walk you through yours.',

  aftersales_faq8_category: 'Service & warranty',
  aftersales_faq8_question: 'Do you service motorcycles bought elsewhere?',
  aftersales_faq8_answer:
    'Yes. Every CFMoto is welcome in our workshop, whether it was bought from us or another dealer — same technicians, same genuine parts, same care.',

  aftersales_faq9_category: 'Spare parts',
  aftersales_faq9_question: 'Are genuine CFMoto parts always in stock?',
  aftersales_faq9_answer:
    'Fast-moving consumables — filters, brake pads, chains, spark plugs — are kept on the shelf. Specialty parts are ordered from the national distributor and usually arrive within a few working days.',

  aftersales_faq10_category: 'Spare parts',
  aftersales_faq10_question: 'Can you order a part that is not listed?',
  aftersales_faq10_answer:
    'Yes. Bring your frame and engine number (or just tell us the model and year) and we will order the exact part and call you the day it arrives.',

  aftersales_faq11_category: 'General',
  aftersales_faq11_question: 'What are your opening hours?',
  aftersales_faq11_answer:
    'The showroom and workshop are open Sunday to Friday, 10:00–18:00. Walk-ins are welcome for both sales and service.',

  aftersales_faq12_category: 'General',
  aftersales_faq12_question: 'Where exactly are you located?',
  aftersales_faq12_answer:
    'At Buddha Chowk-10, Pokhara — you will find the directions link on our Contact page, or simply search for CFMoto Pokhara in your maps app.',

  // ── Booking block ───────────────────────────────────────────────────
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
