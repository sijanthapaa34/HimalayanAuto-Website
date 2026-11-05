/**
 * Seed the central database with realistic CFMoto Pokhara data.
 * Run: bun prisma/seed.ts
 */
import { PrismaClient } from '@prisma/client';
import { randomBytes, scryptSync } from 'crypto';

const db = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

const J = JSON.stringify;

async function main() {
  console.log('Clearing existing data…');
  await db.emailNotification.deleteMany();
  await db.auditLog.deleteMany();
  await db.siteContent.deleteMany();
  await db.inquiry.deleteMany();
  await db.stockMovement.deleteMany();
  await db.product.deleteMany();
  await db.motorcycle.deleteMany();
  await db.staffSession.deleteMany();
  await db.staff.deleteMany();

  console.log('Seeding staff…');
  const staff = await Promise.all(
    [
      { name: 'Tenzing Sherpa', email: 'owner@cfmotopokhara.com.np', role: 'OWNER', pw: 'owner123' },
      { name: 'Anisha Gurung', email: 'manager@cfmotopokhara.com.np', role: 'MANAGER', pw: 'manager123' },
      { name: 'Bikash Tamang', email: 'sales@cfmotopokhara.com.np', role: 'SALESPERSON', pw: 'sales123' },
      { name: 'Prakash Adhikari', email: 'inventory@cfmotopokhara.com.np', role: 'INVENTORY_MGR', pw: 'inventory123' },
      { name: 'Sunita Karki', email: 'parts@cfmotopokhara.com.np', role: 'PARTS_MGR', pw: 'parts123' },
    ].map((s) =>
      db.staff.create({
        data: { name: s.name, email: s.email, role: s.role, passwordHash: hashPassword(s.pw) },
      }),
    ),
  );
  const [owner, manager, sales] = staff;

  console.log('Seeding motorcycles…');
  type Mc = {
    slug: string; name: string; category: string; year: number; priceNpr: number;
    description: string; images: string[]; colors: { name: string; hex: string; image?: string }[];
    keySpecs: Record<string, string>; fullSpecs: Record<string, Record<string, string>>;
    tagline?: string; engineImage?: string; designImages?: string[]; lifestyleImages?: string[];
    features?: { title: string; description: string; image?: string }[];
    heroCallouts?: { label: string; x: number; y: number }[];
    unitsInStock: number; stockStatus: string; publishStatus: string; featured: boolean;
    seoTitle: string; seoDescription: string;
  };
  const motorcycles: Mc[] = [
    {
      slug: 'cfmoto-250nk', name: '250NK', category: 'Naked', year: 2026, priceNpr: 599900,
      description:
        'The 250NK is the gateway to premium riding — a featherweight naked with a liquid-cooled single, crisp throttle response and a chassis that turns Lakeside traffic into pure fun.\n\nWith a full-colour TFT display, LED lighting and Bosch ABS as standard, the 250NK delivers big-bike technology in an approachable, affordable package. Ideal for daily Pokhara commutes and evening runs up to Sarangkot.',
      images: ['/images/mc-250nk.png'], colors: [{ name: 'Midnight Black', hex: '#1a1a1a' }, { name: 'Neon Pulse', hex: '#cddc39' }],
      keySpecs: { engine: '249.2cc liquid-cooled single', power: '20 kW (27.5 hp) @ 9,750 rpm', torque: '22 Nm @ 7,500 rpm', weight: '151 kg', fuelCapacity: '17 L', seatHeight: '795 mm' },
      fullSpecs: {
        Engine: { Type: '249.2cc, single cylinder, liquid-cooled, DOHC 4-valve', 'Fuel System': 'Bosch EFI', 'Compression Ratio': '11.9 : 1', Cooling: 'Liquid' },
        Transmission: { Gearbox: '6-speed constant mesh', 'Final Drive': 'Sealed chain', Clutch: 'Wet multi-plate, assist/slipper' },
        'Chassis & Suspension': { Frame: 'Steel tubular trellis', 'Front Suspension': '41 mm USD telescopic fork', 'Rear Suspension': 'Mono-shock, preload adjustable', Brakes: 'Front 292 mm disc / rear 220 mm disc, Bosch dual-channel ABS' },
        'Dimensions & Electrical': { 'Seat Height': '795 mm', 'Wheelbase': '1,360 mm', 'Fuel Capacity': '17 L', Lighting: 'Full LED', Display: '5" TFT, phone connectivity' },
      },
      unitsInStock: 3, stockStatus: 'AVAILABLE', publishStatus: 'PUBLISHED', featured: true,
      seoTitle: 'CFMoto 250NK in Pokhara | Price NPR 5,99,900 | Buddha Chowk Showroom',
      seoDescription: 'Buy the CFMoto 250NK in Pokhara — NPR 5,99,900 ex-showroom incl. VAT. Available now at the authorized Buddha Chowk showroom. Book a test ride today.',
    },
    {
      slug: 'cfmoto-300nk', name: '300NK', category: 'Naked', year: 2026, priceNpr: 704900,
      description:
        'Bored out and bristling with intent, the 300NK pairs a 292cc single with a lightweight trellis frame for the sweet spot of city agility and highway composure on the Prithvi Highway.\n\nUpside-down forks, a slipper clutch and dual-channel ABS make it a confident step up for riders graduating from their first commuter.',
      images: ['/images/mc-300nk.png'], colors: [{ name: 'Steel Grey', hex: '#5b6770' }, { name: 'Phantom Black', hex: '#17181a' }],
      keySpecs: { engine: '292cc liquid-cooled single', power: '23.5 kW (32 hp) @ 8,500 rpm', torque: '25.3 Nm @ 7,000 rpm', weight: '165 kg', fuelCapacity: '15 L', seatHeight: '795 mm' },
      fullSpecs: {
        Engine: { Type: '292cc, single cylinder, liquid-cooled, DOHC 4-valve', 'Fuel System': 'Bosch EFI', Cooling: 'Liquid' },
        Transmission: { Gearbox: '6-speed', 'Final Drive': 'Sealed chain', Clutch: 'Assist & slipper, wet multi-plate' },
        'Chassis & Suspension': { Frame: 'Steel trellis', 'Front Suspension': '37 mm USD fork', 'Rear Suspension': 'Mono-shock, adjustable preload', Brakes: 'Dual-channel ABS, front 292 mm / rear 240 mm' },
        'Dimensions & Electrical': { 'Seat Height': '795 mm', 'Wheelbase': '1,390 mm', 'Fuel Capacity': '15 L', Lighting: 'Full LED', Display: 'TFT full colour' },
      },
      unitsInStock: 2, stockStatus: 'AVAILABLE', publishStatus: 'PUBLISHED', featured: false,
      seoTitle: 'CFMoto 300NK in Pokhara | Price NPR 7,04,900 | Buddha Chowk Showroom',
      seoDescription: 'CFMoto 300NK price in Pokhara — NPR 7,04,900 ex-showroom incl. VAT. USD forks, slipper clutch and ABS. In stock at Buddha Chowk.',
    },
    {
      slug: 'cfmoto-450nk', name: '450NK', category: 'Naked', year: 2026, priceNpr: 1120000,
      description:
        'The 450NK brings CFMoto’s parallel-twin platform to the street: 50 horsepower of linear shove, a 5" curved TFT with ride modes, and a chassis tuned for both tight switchbacks and fast highway pulls.\n\nIt is the thinking rider’s middleweight — modern, sharp, and unmistakably premium in Pokhara traffic.',
      images: ['/images/mc-450nk.png'], colors: [{ name: 'Charcoal Red', hex: '#2e2e30' }, { name: 'Nebula Black', hex: '#141416' }],
      keySpecs: { engine: '449cc liquid-cooled parallel twin', power: '37 kW (50.7 hp) @ 9,500 rpm', torque: '39 Nm @ 7,750 rpm', weight: '171 kg', fuelCapacity: '14 L', seatHeight: '800 mm' },
      fullSpecs: {
        Engine: { Type: '449cc, parallel twin, liquid-cooled, DOHC 8-valve', 'Fuel System': 'Bosch EFI, ride-by-wire', Cooling: 'Liquid' },
        Transmission: { Gearbox: '6-speed', Clutch: 'Assist & slipper', 'Final Drive': 'Sealed chain' },
        'Chassis & Suspension': { Frame: 'Steel tubular trellis', 'Front Suspension': '37 mm USD fork', 'Rear Suspension': 'Mono-shock, adjustable', Brakes: 'Dual-channel ABS, front 320 mm twin disc / rear 240 mm' },
        'Dimensions & Electrical': { 'Seat Height': '800 mm', 'Wheelbase': '1,390 mm', 'Fuel Capacity': '14 L', Display: '5" curved TFT, 2 ride modes', Lighting: 'Full LED' },
      },
      unitsInStock: 1, stockStatus: 'AVAILABLE', publishStatus: 'PUBLISHED', featured: false,
      seoTitle: 'CFMoto 450NK in Pokhara | Price NPR 11,20,000 | Buddha Chowk Showroom',
      seoDescription: 'CFMoto 450NK — the 50 hp parallel-twin naked. NPR 11,20,000 ex-showroom Pokhara incl. VAT. One unit available at Buddha Chowk.',
    },
    {
      slug: 'cfmoto-450mt', name: '450MT', category: 'Adventure Touring', year: 2026, priceNpr: 1269900,
      description:
        'Built for the roads that leave the map, the 450MT is Pokhara’s adventure benchmark. A torquey 449cc twin, 200 mm of suspension travel, spoked wheels and genuine touring ergonomics take you from Buddha Chowk to Muktinath without a second thought.\n\nWith switchable ABS, a large TFT display, cruise-friendly power delivery and factory racks ready for your gear, the MT is the bike the Annapurna circuit was waiting for.\n\nThe 449cc parallel twin is tuned for torque where adventure actually happens — low and middle — so steep gravel switchbacks above Kalopani feel like a first-gear walk. Liquid cooling keeps it composed through the Terai heat, and the 17.5-litre tank stretches fuel stops to well over 350 kilometres.',
      tagline: 'Every road, every weather, every elevation.',
      engineImage: '/images/mt-engine.png',
      designImages: ['/images/mt-design-1.png', '/images/mt-design-2.png'],
      lifestyleImages: ['/images/mt-life-1.png', '/images/mt-life-2.png'],
      features: [
        { title: 'Adventure ready', description: 'Tubeless spoked wheels, 200 mm of suspension travel at both ends and a steel trellis frame tuned for luggage — the MT arrives dressed for the rubble beyond the tarmac, with engine bars and LED aux lights fitted from the factory.', image: '/images/mt-design-2.png' },
        { title: 'Built for the high passes', description: 'Switchable ABS lets you decide when the rear should break loose on descents, and the 825 mm seat with slim tank junction keeps you planted when the trail turns technical. This is the machine the Annapurna circuit was waiting for.' },
      ],
      heroCallouts: [
        { label: 'LED aux lights', x: 79, y: 40 },
        { label: 'Tubeless spoked wheels', x: 26, y: 72 },
      ],
      images: ['/images/mc-450mt.png'], colors: [{ name: 'Tundra Green', hex: '#2f4f3e' }, { name: 'Slate Blue', hex: '#44606e' }],
      keySpecs: { engine: '449cc liquid-cooled parallel twin', power: '32.5 kW (44.3 hp) @ 8,500 rpm', torque: '39.3 Nm @ 7,000 rpm', weight: '189 kg', fuelCapacity: '17.5 L', seatHeight: '825 mm' },
      fullSpecs: {
        Engine: { Type: '449cc, parallel twin, liquid-cooled, DOHC 8-valve', 'Fuel System': 'Bosch EFI, ride-by-wire', Cooling: 'Liquid' },
        Transmission: { Gearbox: '6-speed', Clutch: 'Assist & slipper', 'Final Drive': 'Sealed chain (X-ring)' },
        'Chassis & Suspension': { Frame: 'Steel trellis, adventure-tuned', 'Front Suspension': '43 mm USD fork, 200 mm travel', 'Rear Suspension': 'Mono-shock, 200 mm travel, adjustable', Brakes: 'Switchable ABS, front 320 mm / rear 240 mm', Wheels: 'Spoked, tubeless-ready' },
        'Dimensions & Electrical': { 'Seat Height': '825 mm', 'Wheelbase': '1,475 mm', 'Fuel Capacity': '17.5 L', 'Ground Clearance': '220 mm', Display: 'TFT with connectivity', Lighting: 'Full LED with aux lights' },
      },
      unitsInStock: 2, stockStatus: 'AVAILABLE', publishStatus: 'PUBLISHED', featured: true,
      seoTitle: 'CFMoto 450MT in Pokhara | Price NPR 12,69,900 | Buddha Chowk Showroom',
      seoDescription: 'The CFMoto 450MT adventure tourer in Pokhara — NPR 12,69,900 ex-showroom incl. VAT. Available now at Buddha Chowk. Book your test ride.',
    },
    {
      slug: 'cfmoto-450sr-s', name: '450SR S', category: 'Supersport', year: 2026, priceNpr: 1349900,
      description:
        'A true supersport for the hills: the 450SR S wraps CFMoto’s twin-cylinder platform in wind-tunnel bodywork with quickshifter, ride modes and Brembo-equipped stopping power.\n\nOn the Baglung Highway it is in its element — stable at speed, playful in the bends, and guaranteed to turn every fuel stop into a conversation.\n\nAt its heart sits a 449cc liquid-cooled parallel twin built for the way we ride in Nepal — pulling cleanly from 3,000 rpm in third gear out of a hairpin with the same eagerness it shows above 8,000 rpm on the straights past Mardi. The assist-and-slipper clutch keeps the lever feather-light in Pokhara’s stop-go traffic and forgives a rushed downshift into a corner.',
      tagline: 'Race-bred, road-ready — a supersport tuned for the hills.',
      engineImage: '/images/srs-engine.png',
      designImages: ['/images/srs-design-1.png', '/images/srs-design-2.png', '/images/srs-design-3.png'],
      lifestyleImages: ['/images/srs-life-1.png', '/images/srs-life-2.png', '/images/srs-life-3.png'],
      features: [
        { title: 'Smart cockpit', description: 'The 5-inch curved TFT display pairs with the CFMOTO RIDE app for turn-by-turn navigation, call alerts and live ride data. Two ride modes — Sport and Rain — reshape the throttle response to match the road in front of you.', image: '/images/srs-feature-tft.png' },
        { title: 'Brembo stopping power', description: 'A radial Brembo master cylinder leans on twin front discs through a gold-anodised caliper, with dual-channel ABS tuned to stay out of the way until you truly need it.', image: '/images/srs-feature-brakes.png' },
        { title: 'TCS & Quickshifter+', description: 'Traction control watches the rear tyre on wet Baglung Highway asphalt, while Quickshifter+ blips up and down the gearbox without touching the clutch — pure supersport flow.', image: '/images/srs-feature-tcs.png' },
      ],
      heroCallouts: [
        { label: 'Brembo brake caliper', x: 77, y: 74 },
        { label: 'TFT dash & ride modes', x: 64, y: 27 },
        { label: '449cc parallel twin', x: 45, y: 56 },
      ],
      images: ['/images/mc-450sr.png'], colors: [{ name: 'Flame Red', hex: '#b3282d' }, { name: 'Racing Black', hex: '#101113' }],
      keySpecs: { engine: '449cc liquid-cooled parallel twin', power: '37 kW (50.7 hp) @ 9,750 rpm', torque: '39 Nm @ 8,000 rpm', weight: '179 kg', fuelCapacity: '14 L', seatHeight: '795 mm' },
      fullSpecs: {
        Engine: { Type: '449cc, parallel twin, liquid-cooled', 'Fuel System': 'Bosch EFI, ride-by-wire', Cooling: 'Liquid' },
        Transmission: { Gearbox: '6-speed with quickshifter', Clutch: 'Assist & slipper', 'Final Drive': 'Sealed chain' },
        'Chassis & Suspension': { Frame: 'Steel trellis', 'Front Suspension': '37 mm USD fork', 'Rear Suspension': 'Mono-shock, adjustable', Brakes: 'Dual-channel ABS, front 320 mm twin disc' },
        'Dimensions & Electrical': { 'Seat Height': '795 mm', 'Wheelbase': '1,395 mm', 'Fuel Capacity': '14 L', Display: '5" TFT, 2 ride modes', Lighting: 'Full LED' },
      },
      unitsInStock: 1, stockStatus: 'AVAILABLE', publishStatus: 'PUBLISHED', featured: true,
      seoTitle: 'CFMoto 450SR S in Pokhara | Price NPR 13,49,900 | Buddha Chowk Showroom',
      seoDescription: 'CFMoto 450SR S supersport in Pokhara — NPR 13,49,900 ex-showroom incl. VAT. Quickshifter, ride modes, ABS. Visit Buddha Chowk showroom.',
    },
    {
      slug: 'cfmoto-250-dual', name: '250 Dual', category: 'Dual-sport', year: 2026, priceNpr: 549900,
      description:
        'Light, tall and unbothered by tarmac shortages, the 250 Dual is the do-anything trail companion for the hills around Pokhara — equally at home on Astam dirt tracks and the ride to work.\n\nLong-travel suspension, ape-friendly ergonomics and a thumping single make it the most versatile entry in the CFMoto range.',
      images: ['/images/mc-250dual.png'], colors: [{ name: 'Alpine White', hex: '#e8e6e0' }, { name: 'Trail Orange', hex: '#d97b29' }],
      keySpecs: { engine: '249.6cc liquid-cooled single', power: '20 kW (27 hp) @ 9,000 rpm', torque: '22 Nm @ 7,500 rpm', weight: '142 kg', fuelCapacity: '12 L', seatHeight: '860 mm' },
      fullSpecs: {
        Engine: { Type: '249.6cc, single cylinder, liquid-cooled', 'Fuel System': 'Bosch EFI', Cooling: 'Liquid' },
        Transmission: { Gearbox: '6-speed', 'Final Drive': 'Sealed chain' },
        'Chassis & Suspension': { Frame: 'Chrome-moly steel', 'Front Suspension': '48 mm USD fork, long travel', 'Rear Suspension': 'Mono-shock, linkage', Brakes: 'ABS (switchable rear), front 292 mm / rear 240 mm', Wheels: '21"/18" spoked, knobby' },
        'Dimensions & Electrical': { 'Seat Height': '860 mm', 'Ground Clearance': '270 mm', 'Fuel Capacity': '12 L', Lighting: 'LED' },
      },
      unitsInStock: 1, stockStatus: 'RESERVED', publishStatus: 'PUBLISHED', featured: false,
      seoTitle: 'CFMoto 250 Dual in Pokhara | Price NPR 5,49,900 | Buddha Chowk Showroom',
      seoDescription: 'CFMoto 250 Dual-sport in Pokhara — NPR 5,49,900 ex-showroom incl. VAT. Trail-ready, road legal. Contact the Buddha Chowk showroom.',
    },
    {
      slug: 'cforce-520l', name: 'CFORCE 520L', category: 'ATV', year: 2026, priceNpr: 1299000,
      description:
        'The CFORCE 520L is the workhorse of the range — a 495cc EFI single, on-demand 4WD with locking differential and 12" clearance for farms, resorts and estates around Gandaki.\n\nElectric power steering, 3,000 lb winch mounts and a tow rating that laughs at mud make it the most capable quad in its class in Nepal.',
      images: ['/images/mc-cforce.png'], colors: [{ name: 'Forest Green', hex: '#2d4a33' }, { name: 'Realtree Camo', hex: '#5b5b40' }],
      keySpecs: { engine: '495cc liquid-cooled single, EFI', power: '26 kW (35 hp)', torque: '43 Nm', weight: '404 kg', fuelCapacity: '21 L', seatHeight: '910 mm' },
      fullSpecs: {
        Engine: { Type: '495cc, single cylinder, liquid-cooled, EFI', Drive: '2WD/4WD selectable, front differential lock' },
        Transmission: { Gearbox: 'CVT with H/L/N/R/P', 'Tow Capacity': '680 kg' },
        'Chassis & Suspension': { 'Front Suspension': 'Double A-arm', 'Rear Suspension': 'Double A-arm', Brakes: 'Hydraulic discs all corners' },
        'Dimensions & Electrical': { 'Ground Clearance': '275 mm', 'Fuel Capacity': '21 L', Wheels: '27" tyres on 12" rims', Extras: 'EPS, 3,000 lb winch ready' },
      },
      unitsInStock: 1, stockStatus: 'AVAILABLE', publishStatus: 'PUBLISHED', featured: false,
      seoTitle: 'CFMoto CFORCE 520L ATV in Pokhara | Price NPR 12,99,000',
      seoDescription: 'CFORCE 520L 4x4 ATV — NPR 12,99,000 ex-showroom Pokhara incl. VAT. EPS, winch-ready, farm and estate ready. Available at Buddha Chowk.',
    },
    {
      slug: 'zeeho-ae4', name: 'Zeeho AE4', category: 'Electric', year: 2026, priceNpr: 299900,
      description:
        'Zeeho’s AE4 brings silent, emission-free commuting to Pokhara’s streets. Removable lithium batteries, keyless start and a bright TFT dash make it the smartest way to cross town.\n\nCharge overnight from a household socket and ride for pennies — the future of the daily commute is already here.',
      images: ['/images/mc-zeeho.png'], colors: [{ name: 'Pearl White', hex: '#f2f2f0' }, { name: 'Cosmos Grey', hex: '#6d7378' }],
      keySpecs: { engine: '4000W hub motor (electric)', power: '4 kW peak', torque: 'Instant, 120 Nm at wheel', weight: '98 kg (with batteries)', fuelCapacity: 'Removable 2× 48V Li-ion', seatHeight: '770 mm' },
      fullSpecs: {
        Powertrain: { Motor: '4000W peak hub motor', Battery: '2× removable 48V 26Ah Li-ion', Charging: '6–8 h from household socket' },
        Performance: { 'Top Speed': '60 km/h', Range: 'Up to 70 km per charge', 'Climb Angle': '12°' },
        Features: { Display: 'TFT with app connectivity', Start: 'Keyless', Lighting: 'Full LED', Brakes: 'CBS discs front & rear' },
        Dimensions: { 'Seat Height': '770 mm', 'Wheelbase': '1,280 mm', 'Load Capacity': '150 kg' },
      },
      unitsInStock: 4, stockStatus: 'AVAILABLE', publishStatus: 'DRAFT', featured: false,
      seoTitle: 'Zeeho AE4 Electric Scooter in Pokhara | Price NPR 2,99,900',
      seoDescription: 'Zeeho AE4 electric scooter — NPR 2,99,900 with removable batteries. Coming soon to CFMoto Pokhara.',
    },
    {
      slug: 'cfmoto-650nk-2024', name: '650NK (2024)', category: 'Naked', year: 2024, priceNpr: 999900,
      description:
        'The previous-generation 650NK parallel twin. A handful of units were retailed through the network; remaining stock has been discontinued from the active lineup.',
      images: [], colors: [{ name: 'Stealth Black', hex: '#151517' }],
      keySpecs: { engine: '649.3cc parallel twin', power: '45 kW (61.2 hp)', torque: '56 Nm', weight: '206 kg', fuelCapacity: '17 L', seatHeight: '820 mm' },
      fullSpecs: { Engine: { Type: '649.3cc, parallel twin, liquid-cooled' }, Transmission: { Gearbox: '6-speed' }, 'Chassis & Suspension': { Frame: 'Steel trellis' }, 'Dimensions & Electrical': { 'Seat Height': '820 mm' } },
      unitsInStock: 0, stockStatus: 'UNAVAILABLE', publishStatus: 'ARCHIVED', featured: false,
      seoTitle: 'CFMoto 650NK (2024) — discontinued', seoDescription: 'Previous generation CFMoto 650NK. Contact the showroom for remaining units.',
    },
  ];

  const createdMc = new Map<string, string>();
  for (const m of motorcycles) {
    const row = await db.motorcycle.create({
      data: {
        slug: m.slug, name: m.name, category: m.category, year: m.year, priceNpr: m.priceNpr,
        description: m.description, images: J(m.images), colors: J(m.colors),
        keySpecs: J(m.keySpecs), fullSpecs: J(m.fullSpecs),
        tagline: m.tagline ?? '', engineImage: m.engineImage ?? '',
        designImages: J(m.designImages ?? []), lifestyleImages: J(m.lifestyleImages ?? []),
        features: J(m.features ?? []), heroCallouts: J(m.heroCallouts ?? []),
        unitsInStock: m.unitsInStock, stockStatus: m.stockStatus, publishStatus: m.publishStatus,
        featured: m.featured, seoTitle: m.seoTitle, seoDescription: m.seoDescription,
      },
    });
    createdMc.set(m.slug, row.id);
  }

  console.log('Seeding accessories & spare parts…');
  type Pr = {
    kind: 'ACCESSORY' | 'PART'; sku: string; barcode?: string; name: string; slug: string; category: string;
    description: string; image: string; priceNpr: number; costNpr: number; supplier?: string;
    qtyOnHand: number; minStock: number; compatibleWith: string[]; featured: boolean; publishStatus: string;
  };
  const products: Pr[] = [
    {
      kind: 'ACCESSORY', sku: 'CFM-ACC-HELMET-01', barcode: '6971234567890', name: 'CFMoto Full-Face Helmet ECE', slug: 'cfmoto-full-face-helmet', category: 'Helmets',
      description: 'ECE 22.05 certified full-face helmet with dual visor, anti-fog pinlock insert and removable liner. Matte black with steel blue graphics — matches any bike in the range.',
      image: '/images/helmet.png', priceNpr: 8500, costNpr: 6200, supplier: 'CFMoto Nepal (Rishi Trade Center)', qtyOnHand: 5, minStock: 2, compatibleWith: [], featured: true, publishStatus: 'PUBLISHED',
    },
    {
      kind: 'ACCESSORY', sku: 'CFM-ACC-GLOVE-02', name: 'Riding Gloves Touch-Tip', slug: 'riding-gloves-touch-tip', category: 'Riding Gear',
      description: 'Goat-leather riding gloves with hard knuckle armour, touchscreen fingertips and ventilated panels. Perfect grip for Pokhara’s warm afternoons.',
      image: '/images/gloves.png', priceNpr: 3200, costNpr: 2200, supplier: 'CFMoto Nepal (Rishi Trade Center)', qtyOnHand: 12, minStock: 4, compatibleWith: [], featured: false, publishStatus: 'PUBLISHED',
    },
    {
      kind: 'ACCESSORY', sku: 'CFM-ACC-JCKT-03', name: 'All-Season Textile Jacket', slug: 'all-season-textile-jacket', category: 'Riding Gear',
      description: 'Waterproof textile jacket with CE Level-2 armour at shoulders and elbows, thermal liner and 8 ventilation zips. Built for Himalayan weather swings.',
      image: '/images/jacket.png', priceNpr: 14500, costNpr: 10500, supplier: 'CFMoto Nepal (Rishi Trade Center)', qtyOnHand: 3, minStock: 2, compatibleWith: [], featured: true, publishStatus: 'PUBLISHED',
    },
    {
      kind: 'ACCESSORY', sku: 'CFM-ACC-TBAG-04', name: 'Magnetic Tank Bag 18L', slug: 'magnetic-tank-bag-18l', category: 'Luggage',
      description: '18-litre expandable magnetic tank bag with map pocket, rain cover and cable port. The ideal companion for the Annapurna loop.',
      image: '/images/tankbag.png', priceNpr: 6800, costNpr: 4900, supplier: 'Local supplier — Kathmandu', qtyOnHand: 0, minStock: 2, compatibleWith: ['cfmoto-450mt', 'cfmoto-450nk', 'cfmoto-300nk'], featured: false, publishStatus: 'PUBLISHED',
    },
    {
      kind: 'ACCESSORY', sku: 'CFM-ACC-MNT-05', name: 'Smartphone Mount Pro', slug: 'smartphone-mount-pro', category: 'Electronics',
      description: 'Aircraft-grade aluminium handlebar mount with vibration damping and one-touch locking cradle. Fits 4.7"–7" phones, including with cases.',
      image: '/images/mount.png', priceNpr: 2500, costNpr: 1600, supplier: 'Local supplier — Kathmandu', qtyOnHand: 8, minStock: 3, compatibleWith: [], featured: false, publishStatus: 'PUBLISHED',
    },
    {
      kind: 'PART', sku: 'CFM-450MT-BRAKE-PAD-FRONT', barcode: '6971234567906', name: 'Front Brake Pads — 450MT/450NK', slug: 'front-brake-pads-450mt', category: 'Brakes',
      description: 'Genuine CFMoto sintered front brake pads for the 450MT and 450NK. Strong initial bite, low fade, long service life — what our own workshop fits.',
      image: '/images/brakepad.png', priceNpr: 2900, costNpr: 1800, supplier: 'CFMoto Nepal (Rishi Trade Center)', qtyOnHand: 6, minStock: 4, compatibleWith: ['cfmoto-450mt', 'cfmoto-450nk', 'cfmoto-450sr-s'], featured: false, publishStatus: 'PUBLISHED',
    },
    {
      kind: 'PART', sku: 'CFM-OIL-FILTER-STD', name: 'Genuine Oil Filter', slug: 'genuine-oil-filter', category: 'Engine',
      description: 'Genuine spin-on oil filter for CFMoto singles and twins. Fits 250NK, 300NK, 450NK, 450MT and 450SR. Change every 4,000–6,000 km.',
      image: '/images/oilfilter.png', priceNpr: 950, costNpr: 550, supplier: 'CFMoto Nepal (Rishi Trade Center)', qtyOnHand: 20, minStock: 8, compatibleWith: ['cfmoto-250nk', 'cfmoto-300nk', 'cfmoto-450nk', 'cfmoto-450mt', 'cfmoto-450sr-s', 'cfmoto-250-dual'], featured: true, publishStatus: 'PUBLISHED',
    },
    {
      kind: 'PART', sku: 'CFM-450MT-CHAIN-KIT', name: 'Chain & Sprocket Kit — 450MT', slug: 'chain-sprocket-kit-450mt', category: 'Drivetrain',
      description: 'Complete gold X-ring chain and sprocket kit for the 450MT. OEM ratio, pre-stretched, with rivet master link.',
      image: '/images/chainkit.png', priceNpr: 14500, costNpr: 9800, supplier: 'CFMoto Nepal (Rishi Trade Center)', qtyOnHand: 2, minStock: 3, compatibleWith: ['cfmoto-450mt'], featured: false, publishStatus: 'PUBLISHED',
    },
    {
      kind: 'PART', sku: 'CFM-300NK-AIR-FILTER', name: 'Air Filter — 300NK/450NK', slug: 'air-filter-300nk', category: 'Engine',
      description: 'High-flow pleated air filter for the 300NK and 450NK. Dusty season? Swap at every other service for best performance.',
      image: '/images/airfilter.png', priceNpr: 1800, costNpr: 1100, supplier: 'CFMoto Nepal (Rishi Trade Center)', qtyOnHand: 5, minStock: 2, compatibleWith: ['cfmoto-300nk', 'cfmoto-450nk'], featured: false, publishStatus: 'PUBLISHED',
    },
    {
      kind: 'PART', sku: 'CFM-SPARK-IR-01', name: 'Iridium Spark Plug', slug: 'iridium-spark-plug', category: 'Engine',
      description: 'Iridium spark plug for all CFMoto singles and twins. Better cold starts, smoother idle, longer life.',
      image: '/images/oilfilter.png', priceNpr: 1200, costNpr: 700, supplier: 'CFMoto Nepal (Rishi Trade Center)', qtyOnHand: 10, minStock: 4, compatibleWith: ['cfmoto-250nk', 'cfmoto-300nk', 'cfmoto-450mt'], featured: false, publishStatus: 'DRAFT',
    },
  ];

  const createdPr = new Map<string, string>();
  for (const p of products) {
    const row = await db.product.create({
      data: {
        kind: p.kind, sku: p.sku, barcode: p.barcode ?? null, name: p.name, slug: p.slug, category: p.category,
        description: p.description, image: p.image, priceNpr: p.priceNpr, costNpr: p.costNpr, supplier: p.supplier ?? null,
        qtyOnHand: p.qtyOnHand, minStock: p.minStock, compatibleWith: J(p.compatibleWith),
        featured: p.featured, publishStatus: p.publishStatus,
      },
    });
    createdPr.set(p.sku, row.id);
    // initial stock movement so qtyOnHand is reconstructable
    await db.stockMovement.create({
      data: {
        productId: row.id, type: 'RECEIVE', qtyDelta: p.qtyOnHand,
        refDoc: 'OPEN-STOCK-2026', note: 'Opening stock', staffName: 'Sunita Karki',
      },
    });
  }

  console.log('Seeding website content…');
  const content: Record<string, string> = {
    announcement_active: 'true',
    announcement_text: 'Dashain–Tihar Offer: free riding jacket with every 450MT test ride booked this month.',
    hero_kicker: 'AUTHORIZED CFMOTO SHOWROOM · POKHARA',
    hero_title: 'Ride the Annapurna horizon.',
    hero_subtitle: 'New CFMoto motorcycles, genuine parts and expert service — from Buddha Chowk to the Annapurna circuit. Transparent prices, live availability, zero guesswork.',
    hero_image: '/images/hero-450mt.png',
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
    showroom_name: 'CFMoto Pokhara — Buddha Chowk',
    showroom_address: 'Buddha Chowk-10, Pokhara, Gandaki Province, Nepal',
    showroom_phone: '+977 61 560 789',
    showroom_whatsapp: '9779846012345',
    showroom_email: 'sales@cfmotopokhara.com.np',
    showroom_hours: 'Sun–Fri 10:00–18:00 · Saturday closed',
    showroom_map_url: 'https://maps.google.com/?q=Buddha+Chowk,+Pokhara,+Nepal',
    social_facebook: 'https://facebook.com/cfmotonepal',
    social_instagram: 'https://instagram.com/cfmotonepal',
    about_title: 'The authorized CFMoto home in Gandaki Province',
    about_text:
      'CFMoto Pokhara is the authorized CFMoto showroom at Buddha Chowk-10, part of the CFMOTO Nepal network operated by Rishi Trade Center Pvt. Ltd. — the official distributor of CFMoto motorcycles and Zeeho electric two-wheelers in Nepal.\n\nWe serve Pokhara city and the wider Gandaki corridor: commuting professionals upgrading their daily ride, touring riders preparing for the Annapurna circuit, and riders entering the premium segment for the first time. Every bike we sell is backed by factory warranty, genuine parts and technicians who know these machines inside out.\n\nDrop by for a chai, a proper look at the bikes, and straight answers on prices, EMI and exchange.',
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
    footer_note: 'Prices shown are ex-showroom Pokhara (NPR) including VAT and are indicative; confirm current pricing with the showroom.',
  };
  for (const [key, value] of Object.entries(content)) {
    await db.siteContent.create({ data: { key, value } });
  }

  console.log('Seeding inquiries & test rides…');
  const now = Date.now();
  const iso = (offsetHours: number) => new Date(now - offsetHours * 3600 * 1000).toISOString();
  const inquiries = [
    {
      type: 'TEST_RIDE', name: 'Dipesh Poudel', phone: '+977 9856023456', email: 'dipesh.poudel@example.com',
      message: 'Planning a Muktinath trip next month — would love to feel the 450MT first.', refType: 'MOTORCYCLE', refSlug: 'cfmoto-450mt', refLabel: 'CFMoto 450MT',
      preferredDate: new Date(now + 2 * 24 * 3600 * 1000).toISOString().slice(0, 10),
      status: 'NEW', assignedTo: null, internalNotes: '',
      history: [{ at: iso(3), action: 'Submitted via website test-ride form', by: 'Customer' }],
      createdAt: iso(3),
    },
    {
      type: 'MOTORCYCLE', name: 'Sarita Thapa', phone: '+977 9846011223', email: null,
      message: 'What is the EMI plan for the 300NK? Down payment and monthly installment details please.', refType: 'MOTORCYCLE', refSlug: 'cfmoto-300nk', refLabel: 'CFMoto 300NK',
      preferredDate: null, status: 'CONTACTED', assignedTo: 'Bikash Tamang',
      internalNotes: 'Called — wants finance options. Shared partner-bank rates, will visit Saturday.',
      history: [
        { at: iso(28), action: 'Submitted via website inquiry form', by: 'Customer' },
        { at: iso(26), action: 'Email notification sent to showroom', by: 'System' },
        { at: iso(22), action: 'Status changed to Contacted', by: 'Bikash Tamang' },
        { at: iso(21), action: 'Assigned to Bikash Tamang', by: 'Bikash Tamang' },
      ],
      createdAt: iso(28),
    },
    {
      type: 'ACCESSORY', name: 'Rohan Shrestha', phone: '+977 9861234567', email: 'rohan.s@example.com',
      message: 'Is the all-season jacket available in size L? Do you ship to Kathmandu?', refType: 'PRODUCT', refSlug: 'all-season-textile-jacket', refLabel: 'All-Season Textile Jacket',
      preferredDate: null, status: 'ASSIGNED', assignedTo: 'Sunita Karki', internalNotes: 'Size L in stock (3 units). Customer will pay transfer + courier.',
      history: [
        { at: iso(52), action: 'Submitted via website accessory inquiry', by: 'Customer' },
        { at: iso(50), action: 'Assigned to Sunita Karki', by: 'Anisha Gurung' },
      ],
      createdAt: iso(52),
    },
    {
      type: 'PART', name: 'Kiran Basnet', phone: '+977 9812345678', email: null,
      message: 'Need front brake pads and an oil filter for my 450MT. Can I get them fitted tomorrow?', refType: 'PRODUCT', refSlug: 'front-brake-pads-450mt', refLabel: 'Front Brake Pairs — 450MT/450NK',
      preferredDate: null, status: 'IN_PROGRESS', assignedTo: 'Sunita Karki', internalNotes: 'Parts reserved, service slot booked 11:00.',
      history: [
        { at: iso(70), action: 'Submitted via website parts inquiry', by: 'Customer' },
        { at: iso(69), action: 'Assigned to Sunita Karki', by: 'Sunita Karki' },
        { at: iso(68), action: 'Status changed to In progress — parts reserved', by: 'Sunita Karki' },
      ],
      createdAt: iso(70),
    },
    {
      type: 'GENERAL', name: 'Emily Carter', phone: '+977 9807654321', email: 'emily@example.com',
      message: 'Hi — visiting Pokhara for three weeks in March. Do you offer long-term adventure bike rental or purchase advice for the Annapurna circuit?', refType: null, refSlug: null, refLabel: null,
      preferredDate: null, status: 'CLOSED', assignedTo: 'Bikash Tamang', internalNotes: 'Replied with rental partners list + 450MT purchase info. Not in scope, closed.',
      history: [
        { at: iso(120), action: 'Submitted via website contact form', by: 'Customer' },
        { at: iso(118), action: 'Replied by email with rental partners info', by: 'Bikash Tamang' },
        { at: iso(96), action: 'Status changed to Closed', by: 'Bikash Tamang' },
      ],
      createdAt: iso(120),
    },
  ];
  const shopEmail = content.showroom_email;
  for (const iq of inquiries) {
    await db.inquiry.create({
      data: {
        type: iq.type, name: iq.name, phone: iq.phone, email: iq.email, message: iq.message,
        refType: iq.refType, refSlug: iq.refSlug, refLabel: iq.refLabel, preferredDate: iq.preferredDate,
        status: iq.status, assignedTo: iq.assignedTo, internalNotes: iq.internalNotes,
        history: J(iq.history), createdAt: new Date(iq.createdAt), updatedAt: new Date(iq.createdAt),
      },
    });
    await db.emailNotification.create({
      data: {
        toEmail: shopEmail,
        subject: `[${iq.type.replace('_', ' ')} inquiry] ${iq.name} — ${iq.refLabel ?? 'General'}`,
        body: `New inquiry received from the website.\n\nName: ${iq.name}\nPhone: ${iq.phone}\n${iq.email ? `Email: ${iq.email}\n` : ''}${iq.refLabel ? `Interested in: ${iq.refLabel}\n` : ''}${iq.preferredDate ? `Preferred date: ${iq.preferredDate}\n` : ''}\nMessage:\n${iq.message}\n\n— CFMoto Pokhara website`,
      },
    });
  }

  console.log('Seeding audit log…');
  const audits = [
    { action: 'PUBLISH', entityType: 'Motorcycle', entityId: createdMc.get('cfmoto-450mt')!, entityLabel: 'CFMoto 450MT', details: 'Published to public website', staffName: owner.name, staffRole: 'OWNER', hoursAgo: 240 },
    { action: 'STOCK_ADJUST', entityType: 'Product', entityId: createdPr.get('CFM-ACC-HELMET-01')!, entityLabel: 'CFMoto Full-Face Helmet ECE', details: 'RECEIVE +5 (ref OPEN-STOCK-2026)', staffName: 'Sunita Karki', staffRole: 'PARTS_MGR', hoursAgo: 200 },
    { action: 'UPDATE', entityType: 'Motorcycle', entityId: createdMc.get('cfmoto-250nk')!, entityLabel: 'CFMoto 250NK', details: 'priceNpr: 619,900 → 599,900', staffName: manager.name, staffRole: 'MANAGER', hoursAgo: 96 },
    { action: 'PUBLISH', entityType: 'Product', entityId: createdPr.get('CFM-OIL-FILTER-STD')!, entityLabel: 'Genuine Oil Filter', details: 'Published to public website', staffName: 'Sunita Karki', staffRole: 'PARTS_MGR', hoursAgo: 90 },
    { action: 'INQUIRY_UPDATE', entityType: 'Inquiry', entityId: 'seed-4', entityLabel: 'Kiran Basnet — parts inquiry', details: 'Assigned to Sunita Karki', staffName: 'Sunita Karki', staffRole: 'PARTS_MGR', hoursAgo: 69 },
    { action: 'LOGIN', entityType: 'Staff', entityId: owner.id, entityLabel: owner.name, details: 'Signed in', staffName: owner.name, staffRole: 'OWNER', hoursAgo: 8 },
  ];
  for (const a of audits) {
    await db.auditLog.create({
      data: {
        staffName: a.staffName, staffRole: a.staffRole, action: a.action, entityType: a.entityType,
        entityId: a.entityId, entityLabel: a.entityLabel, details: a.details,
        createdAt: new Date(now - a.hoursAgo * 3600 * 1000),
      },
    });
  }

  console.log('Seed complete ✔');
  console.log('Logins: owner@cfmotopokhara.com.np / owner123 · manager@… / manager123 · sales@… / sales123 · inventory@… / inventory123 · parts@… / parts123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
