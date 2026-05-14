-- ═══════════════════════════════════════════════════════════════════════════════
-- CloudBerry — Dummy Competitor Listings
-- Run once in Supabase SQL Editor (Dashboard → SQL Editor → New query)
-- Creates 4 competitor listings for each of 3 inventory vehicles so the
-- Market → Dealer Price Comparison chart has real data to display.
--
-- All listings are associated with user 759cc6d0-7794-498e-a964-c4ad6b722f74
-- via user_vehicle_imports so RLS passes and the market query can read them.
-- ═══════════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  v_source_id  bigint;
  v_user_id    uuid := '759cc6d0-7794-498e-a964-c4ad6b722f74';
BEGIN

  -- Borrow a real source_id so the NOT-NULL constraint is satisfied
  SELECT source_id INTO v_source_id
  FROM vehicle_listings
  WHERE source_id IS NOT NULL
  LIMIT 1;

  IF v_source_id IS NULL THEN
    RAISE EXCEPTION 'No existing source_id found in vehicle_listings. '
                    'Please ensure at least one real listing exists first.';
  END IF;

  -- ─────────────────────────────────────────────────────────────────────────────
  -- Car 1: 2024 Buick Envista Preferred (your price: $22,500)
  -- ─────────────────────────────────────────────────────────────────────────────

  INSERT INTO vehicles (id, make, model, year, trim, condition, drivetrain, fuel_type, exterior_color)
  VALUES
    ('c1a00001-0000-0000-0000-000000000001', 'Buick', 'Envista', 2024, 'Preferred 4dr Crossover', 'used', 'FWD', 'Gasoline', 'White'),
    ('c1a00001-0000-0000-0000-000000000002', 'Buick', 'Envista', 2024, 'Preferred 4dr Crossover', 'used', 'FWD', 'Gasoline', 'Black'),
    ('c1a00001-0000-0000-0000-000000000003', 'Buick', 'Envista', 2024, 'Preferred 4dr Crossover', 'used', 'FWD', 'Gasoline', 'Blue'),
    ('c1a00001-0000-0000-0000-000000000004', 'Buick', 'Envista', 2024, 'Preferred 4dr Crossover', 'used', 'FWD', 'Gasoline', 'Silver')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO vehicle_listings (id, vehicle_id, source_id, price, mileage, listing_status, first_seen_at, raw_data)
  VALUES
    (
      'c1b00001-0000-0000-0000-000000000001',
      'c1a00001-0000-0000-0000-000000000001',
      v_source_id,
      21900, 14200, 'active', now() - interval '12 days',
      '{"dealer": {"name": "Stoneycreek Buick GMC", "location": "Detroit, MI", "city": "Detroit", "phone": "3135550101"}, "mileage": "14200", "condition": "used"}'::jsonb
    ),
    (
      'c1b00001-0000-0000-0000-000000000002',
      'c1a00001-0000-0000-0000-000000000002',
      v_source_id,
      23400, 8900, 'active', now() - interval '5 days',
      '{"dealer": {"name": "Feldman Automotive", "location": "Highland, MI", "city": "Highland", "phone": "2485550202"}, "mileage": "8900", "condition": "used"}'::jsonb
    ),
    (
      'c1b00001-0000-0000-0000-000000000003',
      'c1a00001-0000-0000-0000-000000000003',
      v_source_id,
      22990, 22100, 'active', now() - interval '20 days',
      '{"dealer": {"name": "Serra Buick GMC", "location": "Grand Rapids, MI", "city": "Grand Rapids", "phone": "6165550303"}, "mileage": "22100", "condition": "used"}'::jsonb
    ),
    (
      'c1b00001-0000-0000-0000-000000000004',
      'c1a00001-0000-0000-0000-000000000004',
      v_source_id,
      24200, 6500, 'active', now() - interval '3 days',
      '{"dealer": {"name": "LaFontaine Buick", "location": "Highland, MI", "city": "Highland", "phone": "2485550404"}, "mileage": "6500", "condition": "used"}'::jsonb
    )
  ON CONFLICT (id) DO NOTHING;

  -- Link Car 1 listings to user
  INSERT INTO user_vehicle_imports (id, user_id, listing_id, status, posted_to_fb)
  VALUES
    ('d1c00001-0000-0000-0000-000000000001', v_user_id, 'c1b00001-0000-0000-0000-000000000001', 'active', false),
    ('d1c00001-0000-0000-0000-000000000002', v_user_id, 'c1b00001-0000-0000-0000-000000000002', 'active', false),
    ('d1c00001-0000-0000-0000-000000000003', v_user_id, 'c1b00001-0000-0000-0000-000000000003', 'active', false),
    ('d1c00001-0000-0000-0000-000000000004', v_user_id, 'c1b00001-0000-0000-0000-000000000004', 'active', false)
  ON CONFLICT (id) DO NOTHING;

  -- ─────────────────────────────────────────────────────────────────────────────
  -- Car 2: 2023 Buick Envision Essence AWD (your price: $34,900)
  -- ─────────────────────────────────────────────────────────────────────────────

  INSERT INTO vehicles (id, make, model, year, trim, condition, drivetrain, fuel_type, exterior_color)
  VALUES
    ('c2a00002-0000-0000-0000-000000000001', 'Buick', 'Envision', 2023, 'AWD Essence 4dr Crossover', 'used', 'AWD', 'Gasoline', 'White'),
    ('c2a00002-0000-0000-0000-000000000002', 'Buick', 'Envision', 2023, 'AWD Essence 4dr Crossover', 'used', 'AWD', 'Gasoline', 'Gray'),
    ('c2a00002-0000-0000-0000-000000000003', 'Buick', 'Envision', 2023, 'AWD Essence 4dr Crossover', 'used', 'AWD', 'Gasoline', 'Blue'),
    ('c2a00002-0000-0000-0000-000000000004', 'Buick', 'Envision', 2023, 'AWD Essence 4dr Crossover', 'used', 'AWD', 'Gasoline', 'Red')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO vehicle_listings (id, vehicle_id, source_id, price, mileage, listing_status, first_seen_at, raw_data)
  VALUES
    (
      'c2b00002-0000-0000-0000-000000000001',
      'c2a00002-0000-0000-0000-000000000001',
      v_source_id,
      33500, 18400, 'active', now() - interval '8 days',
      '{"dealer": {"name": "Berger Buick GMC", "location": "Grand Rapids, MI", "city": "Grand Rapids", "phone": "6165550501"}, "mileage": "18400", "condition": "used"}'::jsonb
    ),
    (
      'c2b00002-0000-0000-0000-000000000002',
      'c2a00002-0000-0000-0000-000000000002',
      v_source_id,
      35800, 11200, 'active', now() - interval '15 days',
      '{"dealer": {"name": "Suburban Buick GMC", "location": "Troy, MI", "city": "Troy", "phone": "2485550602"}, "mileage": "11200", "condition": "used"}'::jsonb
    ),
    (
      'c2b00002-0000-0000-0000-000000000003',
      'c2a00002-0000-0000-0000-000000000003',
      v_source_id,
      36500, 7800, 'active', now() - interval '2 days',
      '{"dealer": {"name": "Tom Holzer Buick", "location": "Farmington Hills, MI", "city": "Farmington Hills", "phone": "2485550703"}, "mileage": "7800", "condition": "used"}'::jsonb
    ),
    (
      'c2b00002-0000-0000-0000-000000000004',
      'c2a00002-0000-0000-0000-000000000004',
      v_source_id,
      34100, 21500, 'active', now() - interval '30 days',
      '{"dealer": {"name": "Patrick Buick GMC", "location": "Schaumburg, IL", "city": "Schaumburg", "phone": "8475550804"}, "mileage": "21500", "condition": "used"}'::jsonb
    )
  ON CONFLICT (id) DO NOTHING;

  -- Link Car 2 listings to user
  INSERT INTO user_vehicle_imports (id, user_id, listing_id, status, posted_to_fb)
  VALUES
    ('d2c00002-0000-0000-0000-000000000001', v_user_id, 'c2b00002-0000-0000-0000-000000000001', 'active', false),
    ('d2c00002-0000-0000-0000-000000000002', v_user_id, 'c2b00002-0000-0000-0000-000000000002', 'active', false),
    ('d2c00002-0000-0000-0000-000000000003', v_user_id, 'c2b00002-0000-0000-0000-000000000003', 'active', false),
    ('d2c00002-0000-0000-0000-000000000004', v_user_id, 'c2b00002-0000-0000-0000-000000000004', 'active', false)
  ON CONFLICT (id) DO NOTHING;

  -- ─────────────────────────────────────────────────────────────────────────────
  -- Car 3: 2016 Buick Regal GS (your price: $15,500)
  -- ─────────────────────────────────────────────────────────────────────────────

  INSERT INTO vehicles (id, make, model, year, trim, condition, drivetrain, fuel_type, exterior_color)
  VALUES
    ('c3a00003-0000-0000-0000-000000000001', 'Buick', 'Regal', 2016, 'GS', 'used', 'FWD', 'Gasoline', 'Black'),
    ('c3a00003-0000-0000-0000-000000000002', 'Buick', 'Regal', 2016, 'GS', 'used', 'FWD', 'Gasoline', 'White'),
    ('c3a00003-0000-0000-0000-000000000003', 'Buick', 'Regal', 2016, 'GS', 'used', 'FWD', 'Gasoline', 'Red'),
    ('c3a00003-0000-0000-0000-000000000004', 'Buick', 'Regal', 2016, 'GS', 'used', 'FWD', 'Gasoline', 'Silver')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO vehicle_listings (id, vehicle_id, source_id, price, mileage, listing_status, first_seen_at, raw_data)
  VALUES
    (
      'c3b00003-0000-0000-0000-000000000001',
      'c3a00003-0000-0000-0000-000000000001',
      v_source_id,
      14900, 58200, 'active', now() - interval '18 days',
      '{"dealer": {"name": "AutoNation Buick GMC", "location": "Houston, TX", "city": "Houston", "phone": "7135550901"}, "mileage": "58200", "condition": "used"}'::jsonb
    ),
    (
      'c3b00003-0000-0000-0000-000000000002',
      'c3a00003-0000-0000-0000-000000000002',
      v_source_id,
      16200, 41800, 'active', now() - interval '7 days',
      '{"dealer": {"name": "Courtesy Buick GMC", "location": "Houston, TX", "city": "Houston", "phone": "7135551002"}, "mileage": "41800", "condition": "used"}'::jsonb
    ),
    (
      'c3b00003-0000-0000-0000-000000000003',
      'c3a00003-0000-0000-0000-000000000003',
      v_source_id,
      15800, 50100, 'active', now() - interval '11 days',
      '{"dealer": {"name": "Mac Haik Buick", "location": "Houston, TX", "city": "Houston", "phone": "7135551103"}, "mileage": "50100", "condition": "used"}'::jsonb
    ),
    (
      'c3b00003-0000-0000-0000-000000000004',
      'c3a00003-0000-0000-0000-000000000004',
      v_source_id,
      13500, 72400, 'active', now() - interval '25 days',
      '{"dealer": {"name": "Gulf Freeway Buick", "location": "Webster, TX", "city": "Webster", "phone": "2815551204"}, "mileage": "72400", "condition": "used"}'::jsonb
    )
  ON CONFLICT (id) DO NOTHING;

  -- Link Car 3 listings to user
  INSERT INTO user_vehicle_imports (id, user_id, listing_id, status, posted_to_fb)
  VALUES
    ('d3c00003-0000-0000-0000-000000000001', v_user_id, 'c3b00003-0000-0000-0000-000000000001', 'active', false),
    ('d3c00003-0000-0000-0000-000000000002', v_user_id, 'c3b00003-0000-0000-0000-000000000002', 'active', false),
    ('d3c00003-0000-0000-0000-000000000003', v_user_id, 'c3b00003-0000-0000-0000-000000000003', 'active', false),
    ('d3c00003-0000-0000-0000-000000000004', v_user_id, 'c3b00003-0000-0000-0000-000000000004', 'active', false)
  ON CONFLICT (id) DO NOTHING;

END;
$$;


-- ─── Verify inserts ───────────────────────────────────────────────────────────
SELECT
  v.make, v.model, v.year, v.trim,
  vl.price, vl.mileage,
  vl.raw_data->'dealer'->>'name' AS dealer,
  vl.raw_data->'dealer'->>'location' AS location
FROM vehicle_listings vl
JOIN vehicles v ON v.id = vl.vehicle_id
WHERE vl.id LIKE 'c%b0000%-0000-0000-0000-0000000000%'
ORDER BY v.year DESC, vl.price;
