-- ── Point existing staff-curated records at photos that exist on disk ──
UPDATE website_banners SET image_url = '/uploads/hero-1.png'
  WHERE title = 'Adventure Starts Here' AND image_url = '/uploads/hero-1.webp';
UPDATE website_banners SET image_url = '/uploads/service-camp.png'
  WHERE title = 'Monsoon Service Camp' AND (image_url = '' OR image_url IS NULL);

UPDATE website_motorcycle_listings
  SET images = '["/uploads/moto-1.png","/uploads/moto-2.png"]'
  WHERE images LIKE '%moto-1.webp%';

UPDATE website_product_listings
  SET images = '["/uploads/helmet-1.png"]'
  WHERE images LIKE '%helmet-1.webp%';

UPDATE inventory_items SET image_url = '/uploads/helmet-1.png'
  WHERE sku = 'ACC-HELMET-MATTE-BLACK-L';

-- ── Second published color variant for the 450MT model ──
INSERT INTO variants (id, created_at, updated_at, color, color_hex, display_order, is_published, name, price_npr, slug, model_id)
SELECT UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 'Zebra Green', '#3F4A3C', 2, b'1', 'Zebra Green', 909900.00, '450mt-zebra-green', m.id
FROM motorcycle_models m WHERE m.slug = '450mt' AND m.deleted_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM variants v WHERE v.slug = '450mt-zebra-green')
LIMIT 1;

-- ── Two more AVAILABLE 450MT units (Zebra Green) ──
INSERT INTO motorcycles (id, created_at, updated_at, cost_price, engine_no, is_price_published, model_year, purchase_date, selling_price, status, stock_id, chassis_no, variant_id)
SELECT UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 795000.00, 'ENG8MT26B000421', b'1', 2025, '2026-01-12', 909900.00, 'AVAILABLE', 'CFM-PKH-2026-92196', 'LAXKMM1S1MA000421', v.id
FROM variants v WHERE v.slug = '450mt-zebra-green'
  AND NOT EXISTS (SELECT 1 FROM motorcycles mo WHERE mo.stock_id = 'CFM-PKH-2026-92196');
INSERT INTO motorcycles (id, created_at, updated_at, cost_price, engine_no, is_price_published, model_year, purchase_date, selling_price, status, stock_id, chassis_no, variant_id)
SELECT UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 795000.00, 'ENG8MT26B000422', b'1', 2025, '2026-02-02', 909900.00, 'AVAILABLE', 'CFM-PKH-2026-92197', 'LAXKMM1S1MA000422', v.id
FROM variants v WHERE v.slug = '450mt-zebra-green'
  AND NOT EXISTS (SELECT 1 FROM motorcycles mo WHERE mo.stock_id = 'CFM-PKH-2026-92197');

-- ── Publish those units as featured website listings ──
INSERT INTO website_motorcycle_listings
  (id, created_at, updated_at, discount_percent, hero_image, images, is_featured, highlights, published_at, status, tagline, motorcycle_id)
SELECT UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 0, '/uploads/moto-3.png',
       '["/uploads/moto-3.png","/uploads/moto-4.png"]', b'1',
       '["21L fuel tank","7-inch TFT display","Cruise control"]', NOW(6), 'PUBLISHED',
       'Zebra Green — dressed for the long haul', mo.id
FROM motorcycles mo
JOIN variants v ON v.id = mo.variant_id
WHERE mo.stock_id = 'CFM-PKH-2026-92196'
  AND NOT EXISTS (SELECT 1 FROM website_motorcycle_listings l WHERE l.motorcycle_id = mo.id AND l.deleted_at IS NULL);
INSERT INTO website_motorcycle_listings
  (id, created_at, updated_at, discount_percent, hero_image, images, is_featured, highlights, published_at, status, tagline, motorcycle_id)
SELECT UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 5, '/uploads/moto-3.png',
       '["/uploads/moto-4.png","/uploads/moto-3.png"]', b'1',
       '["Tubeless spoked wheels","Adjustable windscreen","USB charging port"]', NOW(6), 'PUBLISHED',
       'Zebra Green — ready for the Himalayas', mo.id
FROM motorcycles mo
JOIN variants v ON v.id = mo.variant_id
WHERE mo.stock_id = 'CFM-PKH-2026-92197'
  AND NOT EXISTS (SELECT 1 FROM website_motorcycle_listings l WHERE l.motorcycle_id = mo.id AND l.deleted_at IS NULL);

-- ── Accessory + spare-part stock (published + in stock → public catalog) ──
INSERT INTO inventory_items
  (id, created_at, updated_at, category, cost_price, description, image_url, is_published, item_type, min_stock, name, qty_on_hand, selling_price, sku, brand_id)
VALUES
  (UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 'JACKETS', 12500.00, 'All-season textile touring jacket with CE-approved armor and rain liner.', '/uploads/jacket-1.png', b'1', 'ACCESSORY', 2, 'CFMOTO Touring Jacket', 8, 18500.00, 'ACC-JACKET-TOUR-01', UNHEX('8D2CB990C42C41C8AA312676883C36A0')),
  (UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 'GLOVES', 4200.00, 'Full-leather riding gloves with knuckle protection and touchscreen tips.', '/uploads/gloves-1.png', b'1', 'ACCESSORY', 2, 'CFMOTO Riding Gloves', 10, 6500.00, 'ACC-GLOVES-RIDE-01', UNHEX('8D2CB990C42C41C8AA312676883C36A0')),
  (UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 'LUGGAGE', 7800.00, '12L magnetic tank bag with rain cover and map pocket.', '/uploads/tankbag-1.png', b'1', 'ACCESSORY', 1, 'CFMOTO Tank Bag 12L', 6, 12000.00, 'ACC-TANKBAG-12L-01', UNHEX('8D2CB990C42C41C8AA312676883C36A0')),
  (UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 'TRANSMISSION', 9800.00, 'Heavy-duty o-ring drive chain kit (front sprocket, rear sprocket, chain).', '/uploads/chainkit-1.png', b'1', 'SPARE_PART', 1, 'CFMOTO Drive Chain Kit', 5, 14500.00, 'SP-CHAIN-KIT-01', UNHEX('8D2CB990C42C41C8AA312676883C36A0')),
  (UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 'BRAKE_SYSTEM', 2400.00, 'Sintered front brake pads — set of two.', '/uploads/brakepad-1.png', b'1', 'SPARE_PART', 3, 'CFMOTO Front Brake Pads', 20, 3800.00, 'SP-BRAKEPAD-FR-01', UNHEX('8D2CB990C42C41C8AA312676883C36A0')),
  (UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), 'ENGINE', 550.00, 'Genuine oil filter for 450MT / 450NK service intervals.', '/uploads/oilfilter-1.png', b'1', 'SPARE_PART', 5, 'CFMOTO Oil Filter', 30, 950.00, 'SP-OILFILTER-01', UNHEX('8D2CB990C42C41C8AA312676883C36A0'));

-- ── Star some of them for "Featured gear & parts" ──
INSERT INTO website_product_listings (id, created_at, updated_at, description, images, is_featured, price_override, inventory_item_id)
SELECT UNHEX(REPLACE(UUID(), '-', '')), NOW(6), NOW(6), i.description, CONCAT('["', i.image_url, '"]'), b'1', NULL, i.id
FROM inventory_items i
WHERE i.sku IN ('ACC-JACKET-TOUR-01', 'SP-CHAIN-KIT-01', 'SP-BRAKEPAD-FR-01')
  AND NOT EXISTS (SELECT 1 FROM website_product_listings p WHERE p.inventory_item_id = i.id AND p.deleted_at IS NULL);
