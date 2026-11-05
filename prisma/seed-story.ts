/**
 * Additive story-content seed — fills the CFMOTO-style detail-page chapters
 * (tagline, hero callouts, engine image, design gallery, features, lifestyle)
 * for the showcase bikes. NEVER deletes rows: safe to re-run.
 * Run: bun prisma/seed-story.ts
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const J = JSON.stringify;

interface Story {
  tagline: string;
  engineImage: string;
  designImages: string[];
  lifestyleImages: string[];
  features: { title: string; description: string; image?: string }[];
  heroCallouts: { label: string; x: number; y: number }[];
  description?: string; // replaces only when provided
}

const STORY: Record<string, Story> = {
  'cfmoto-450sr-s': {
    tagline: 'Race-bred, road-ready — a supersport tuned for the hills.',
    description:
      'A true supersport for the hills: the 450SR S wraps CFMoto’s twin-cylinder platform in wind-tunnel bodywork with quickshifter, ride modes and Brembo-equipped stopping power.\n\nOn the Baglung Highway it is in its element — stable at speed, playful in the bends, and guaranteed to turn every fuel stop into a conversation.\n\nAt its heart sits a 449cc liquid-cooled parallel twin built for the way we ride in Nepal — pulling cleanly from 3,000 rpm in third gear out of a hairpin with the same eagerness it shows above 8,000 rpm on the straights past Mardi. The assist-and-slipper clutch keeps the lever feather-light in Pokhara’s stop-go traffic and forgives a rushed downshift into a corner.',
    engineImage: '/images/srs-engine.png',
    designImages: ['/images/srs-design-1.png', '/images/srs-design-2.png', '/images/srs-design-3.png'],
    lifestyleImages: ['/images/srs-life-1.png', '/images/srs-life-2.png', '/images/srs-life-3.png'],
    features: [
      {
        title: 'Smart cockpit',
        description:
          'The 5-inch curved TFT display pairs with the CFMOTO RIDE app for turn-by-turn navigation, call alerts and live ride data. Two ride modes — Sport and Rain — reshape the throttle response to match the road in front of you.',
        image: '/images/srs-feature-tft.png',
      },
      {
        title: 'Brembo stopping power',
        description:
          'A radial Brembo master cylinder leans on twin front discs through a gold-anodised caliper, with dual-channel ABS tuned to stay out of the way until you truly need it.',
        image: '/images/srs-feature-brakes.png',
      },
      {
        title: 'TCS & Quickshifter+',
        description:
          'Traction control watches the rear tyre on wet Baglung Highway asphalt, while Quickshifter+ blips up and down the gearbox without touching the clutch — pure supersport flow.',
        image: '/images/srs-feature-tcs.png',
      },
    ],
    heroCallouts: [
      { label: 'Brembo brake caliper', x: 77, y: 74 },
      { label: 'TFT dash & ride modes', x: 64, y: 27 },
      { label: '449cc parallel twin', x: 45, y: 56 },
    ],
  },
  'cfmoto-450mt': {
    tagline: 'Every road, every weather, every elevation.',
    description:
      'Built for the roads that leave the map, the 450MT is Pokhara’s adventure benchmark. A torquey 449cc twin, 200 mm of suspension travel, spoked wheels and genuine touring ergonomics take you from Buddha Chowk to Muktinath without a second thought.\n\nWith switchable ABS, a large TFT display, cruise-friendly power delivery and factory racks ready for your gear, the MT is the bike the Annapurna circuit was waiting for.\n\nThe 449cc parallel twin is tuned for torque where adventure actually happens — low and middle — so steep gravel switchbacks above Kalopani feel like a first-gear walk. Liquid cooling keeps it composed through the Terai heat, and the 17.5-litre tank stretches fuel stops to well over 350 kilometres.',
    engineImage: '/images/mt-engine.png',
    designImages: ['/images/mt-design-1.png', '/images/mt-design-2.png'],
    lifestyleImages: ['/images/mt-life-1.png', '/images/mt-life-2.png'],
    features: [
      {
        title: 'Adventure ready',
        description:
          'Tubeless spoked wheels, 200 mm of suspension travel at both ends and a steel trellis frame tuned for luggage — the MT arrives dressed for the rubble beyond the tarmac, with engine bars and LED aux lights fitted from the factory.',
        image: '/images/mt-design-2.png',
      },
      {
        title: 'Built for the high passes',
        description:
          'Switchable ABS lets you decide when the rear should break loose on descents, and the 825 mm seat with slim tank junction keeps you planted when the trail turns technical. This is the machine the Annapurna circuit was waiting for.',
      },
    ],
    heroCallouts: [
      { label: 'LED aux lights', x: 79, y: 40 },
      { label: 'Tubeless spoked wheels', x: 26, y: 72 },
    ],
  },
};

async function main() {
  for (const [slug, story] of Object.entries(STORY)) {
    const row = await db.motorcycle.findUnique({ where: { slug } });
    if (!row) {
      console.log(`skip ${slug} — not found in database`);
      continue;
    }
    await db.motorcycle.update({
      where: { slug },
      data: {
        tagline: story.tagline,
        engineImage: story.engineImage,
        designImages: J(story.designImages),
        lifestyleImages: J(story.lifestyleImages),
        features: J(story.features),
        heroCallouts: J(story.heroCallouts),
        ...(story.description ? { description: story.description } : {}),
      },
    });
    console.log(`updated story content for ${slug}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
