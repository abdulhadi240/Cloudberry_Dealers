-- ═══════════════════════════════════════════════════════════════════════════════
-- CloudBerry AI Dealership — Scale Optimizations
-- Run once in Supabase SQL Editor (or via CLI migrations)
-- ═══════════════════════════════════════════════════════════════════════════════

-- ─── 1. Performance indexes ───────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_uvi_user_id
  ON user_vehicle_imports(user_id);

CREATE INDEX IF NOT EXISTS idx_uvi_listing_id
  ON user_vehicle_imports(listing_id);

CREATE INDEX IF NOT EXISTS idx_uvi_user_listing
  ON user_vehicle_imports(user_id, listing_id);

CREATE INDEX IF NOT EXISTS idx_vl_vehicle_id
  ON vehicle_listings(vehicle_id);

CREATE INDEX IF NOT EXISTS idx_vi_vehicle_id
  ON vehicle_images(vehicle_id);

CREATE INDEX IF NOT EXISTS idx_vehicles_status
  ON vehicles(status);

CREATE INDEX IF NOT EXISTS idx_vehicles_make
  ON vehicles(make);

CREATE INDEX IF NOT EXISTS idx_vehicles_year
  ON vehicles(year);

CREATE INDEX IF NOT EXISTS idx_vehicles_condition
  ON vehicles(condition);

CREATE INDEX IF NOT EXISTS idx_recon_costs_vehicle_id
  ON recon_costs(vehicle_id);

-- Full-text search index (supports ILIKE-free search at scale)
CREATE INDEX IF NOT EXISTS idx_vehicles_fts ON vehicles
  USING GIN (
    to_tsvector('english',
      coalesce(make, '') || ' ' ||
      coalesce(model, '') || ' ' ||
      coalesce(vin, '') || ' ' ||
      coalesce(stock_number, '')
    )
  );

-- ─── 2. User inventory view ───────────────────────────────────────────────────
-- Joins user_vehicle_imports → vehicle_listings → vehicles + first image.
-- Use this view in RPC functions instead of repeating the join chain.

CREATE OR REPLACE VIEW user_inventory_view AS
SELECT
  v.id,
  v.make,
  v.model,
  v.year,
  v.trim AS "trim",
  v.vin,
  v.stock_number,
  v.exterior_color,
  v.condition,
  v.status,
  v.syndicated_to,
  v.created_at,
  vl.price,
  vl.mileage,
  vi.url        AS image_url,
  vl.id         AS listing_id,
  uvi.id        AS import_id,
  uvi.user_id,
  uvi.status    AS import_status,
  uvi.posted_to_fb
FROM user_vehicle_imports uvi
JOIN vehicle_listings vl ON vl.id = uvi.listing_id
JOIN vehicles v           ON v.id  = vl.vehicle_id
LEFT JOIN LATERAL (
  SELECT url FROM vehicle_images
  WHERE vehicle_id = v.id
  ORDER BY id ASC
  LIMIT 1
) vi ON true;

-- ─── 3. Inventory tab counts + fleet stats ────────────────────────────────────
-- Called once on mount; gives all tab badges and stat-card values.

CREATE OR REPLACE FUNCTION get_user_inventory_stats()
RETURNS TABLE (
  cnt_all             bigint,
  cnt_active          bigint,
  cnt_sold            bigint,
  cnt_in_progress     bigint,
  cnt_wholesale       bigint,
  cnt_without_images  bigint,
  cnt_archived        bigint,
  fleet_value         numeric,
  avg_price           numeric
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH base AS (
    SELECT v.status, vl.price, vi.url AS image_url
    FROM user_vehicle_imports uvi
    JOIN vehicle_listings vl ON vl.id = uvi.listing_id
    JOIN vehicles v           ON v.id  = vl.vehicle_id
    LEFT JOIN LATERAL (
      SELECT url FROM vehicle_images WHERE vehicle_id = v.id ORDER BY id ASC LIMIT 1
    ) vi ON true
    WHERE uvi.user_id = auth.uid()
  )
  SELECT
    COUNT(*) FILTER (WHERE status != 'archived')                          AS cnt_all,
    COUNT(*) FILTER (WHERE status = 'active')                             AS cnt_active,
    COUNT(*) FILTER (WHERE status = 'sold')                               AS cnt_sold,
    COUNT(*) FILTER (WHERE status = 'in-progress')                        AS cnt_in_progress,
    COUNT(*) FILTER (WHERE status = 'wholesale')                          AS cnt_wholesale,
    COUNT(*) FILTER (WHERE image_url IS NULL AND status != 'archived')    AS cnt_without_images,
    COUNT(*) FILTER (WHERE status = 'archived')                           AS cnt_archived,
    COALESCE(SUM(price) FILTER (WHERE status != 'archived'), 0)           AS fleet_value,
    CASE
      WHEN COUNT(*) FILTER (WHERE status != 'archived') > 0
      THEN ROUND(
        SUM(price) FILTER (WHERE status != 'archived') /
        COUNT(*) FILTER (WHERE status != 'archived')
      )
      ELSE 0
    END                                                                   AS avg_price
  FROM base;
END;
$$;

-- ─── 4. Distinct makes for filter dropdown ────────────────────────────────────

CREATE OR REPLACE FUNCTION get_user_makes()
RETURNS TABLE (make text)
LANGUAGE plpgsql STABLE SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT DISTINCT v.make
  FROM user_vehicle_imports uvi
  JOIN vehicle_listings vl ON vl.id = uvi.listing_id
  JOIN vehicles v           ON v.id  = vl.vehicle_id
  WHERE uvi.user_id = auth.uid() AND v.make IS NOT NULL
  ORDER BY v.make;
END;
$$;

-- ─── 5. Paginated inventory with server-side filters ─────────────────────────
-- Returns the current page of vehicles + total_count for pagination.
-- All filtering happens in Postgres — zero JS-side slicing needed.

CREATE OR REPLACE FUNCTION get_user_inventory_page(
  p_tab        text    DEFAULT 'all',
  p_search     text    DEFAULT '',
  p_make       text    DEFAULT '',
  p_year_from  int     DEFAULT NULL,
  p_year_to    int     DEFAULT NULL,
  p_condition  text[]  DEFAULT NULL,
  p_price_min  numeric DEFAULT NULL,
  p_price_max  numeric DEFAULT NULL,
  p_limit      int     DEFAULT 50,
  p_offset     int     DEFAULT 0
)
RETURNS TABLE (
  id             uuid,
  make           text,
  model          text,
  year           int,
  "trim"         text,
  vin            text,
  stock_number   text,
  exterior_color text,
  condition      text,
  status         text,
  syndicated_to  text[],
  price          numeric,
  mileage        int,
  image_url      text,
  listing_id     uuid,
  import_id      uuid,
  import_status  text,
  posted_to_fb   boolean,
  total_count    bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH base AS (
    SELECT
      v.id,
      v.make,
      v.model,
      v.year,
      v.trim AS "trim",
      v.vin,
      v.stock_number,
      v.exterior_color,
      v.condition,
      v.status,
      v.syndicated_to,
      vl.price,
      vl.mileage,
      vi.url  AS image_url,
      vl.id   AS listing_id,
      uvi.id  AS import_id,
      uvi.status AS import_status,
      uvi.posted_to_fb
    FROM user_vehicle_imports uvi
    JOIN vehicle_listings vl ON vl.id = uvi.listing_id
    JOIN vehicles v           ON v.id  = vl.vehicle_id
    LEFT JOIN LATERAL (
      SELECT url FROM vehicle_images WHERE vehicle_id = v.id ORDER BY id ASC LIMIT 1
    ) vi ON true
    WHERE uvi.user_id = auth.uid()
  ),
  filtered AS (
    SELECT * FROM base
    WHERE
      CASE p_tab
        WHEN 'all'            THEN status != 'archived'
        WHEN 'archived'       THEN status =  'archived'
        WHEN 'without-images' THEN image_url IS NULL AND status != 'archived'
        ELSE                       status =  p_tab
      END
      AND (p_search = '' OR (
            make         ILIKE '%' || p_search || '%'
         OR model        ILIKE '%' || p_search || '%'
         OR vin          ILIKE '%' || p_search || '%'
         OR stock_number ILIKE '%' || p_search || '%'
      ))
      AND (p_make = ''          OR make = p_make)
      AND (p_year_from IS NULL  OR year >= p_year_from)
      AND (p_year_to   IS NULL  OR year <= p_year_to)
      AND (p_condition IS NULL  OR coalesce(condition, 'used') = ANY(p_condition))
      AND (p_price_min IS NULL  OR price >= p_price_min)
      AND (p_price_max IS NULL  OR price <= p_price_max)
  )
  SELECT
    f.id, f.make, f.model, f.year, f.trim, f.vin, f.stock_number,
    f.exterior_color, f.condition, f.status, f.syndicated_to,
    f.price, f.mileage, f.image_url, f.listing_id, f.import_id,
    f.import_status, f.posted_to_fb,
    COUNT(*) OVER() AS total_count
  FROM filtered f
  ORDER BY f.id DESC
  LIMIT  p_limit
  OFFSET p_offset;
END;
$$;

-- ─── 6. Analytics: KPI summary ────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION get_user_analytics_summary()
RETURNS TABLE (
  total_revenue   numeric,
  vehicles_sold   bigint,
  avg_sale_price  numeric,
  total_costs     numeric,
  gross_profit    numeric,
  conversion_rate numeric,
  total_vehicles  bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH vdata AS (
    SELECT v.id, v.status, vl.price
    FROM user_vehicle_imports uvi
    JOIN vehicle_listings vl ON vl.id = uvi.listing_id
    JOIN vehicles v           ON v.id  = vl.vehicle_id
    WHERE uvi.user_id = auth.uid()
  ),
  cdata AS (
    SELECT rc.amount
    FROM user_vehicle_imports uvi
    JOIN vehicle_listings vl ON vl.id  = uvi.listing_id
    JOIN recon_costs rc       ON rc.vehicle_id = vl.vehicle_id
    WHERE uvi.user_id = auth.uid()
  )
  SELECT
    COALESCE(SUM(price) FILTER (WHERE status = 'sold'), 0)  AS total_revenue,
    COUNT(*)            FILTER (WHERE status = 'sold')       AS vehicles_sold,
    CASE
      WHEN COUNT(*) FILTER (WHERE status = 'sold') > 0
      THEN ROUND(SUM(price) FILTER (WHERE status = 'sold') /
                 COUNT(*)   FILTER (WHERE status = 'sold'))
      ELSE 0
    END                                                      AS avg_sale_price,
    (SELECT COALESCE(SUM(amount), 0) FROM cdata)             AS total_costs,
    COALESCE(SUM(price) FILTER (WHERE status = 'sold'), 0)
      - (SELECT COALESCE(SUM(amount), 0) FROM cdata)         AS gross_profit,
    CASE
      WHEN COUNT(*) > 0
      THEN ROUND((COUNT(*) FILTER (WHERE status = 'sold')::numeric
                  / COUNT(*)::numeric) * 100)
      ELSE 0
    END                                                      AS conversion_rate,
    COUNT(*)                                                 AS total_vehicles
  FROM vdata;
END;
$$;

-- ─── 7. Analytics: monthly sales trend (last 12 months) ──────────────────────

CREATE OR REPLACE FUNCTION get_user_monthly_sales()
RETURNS TABLE (
  month_key  text,
  month_name text,
  revenue    numeric,
  units      bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    TO_CHAR(v.created_at, 'YYYY-MM')  AS month_key,
    TO_CHAR(v.created_at, 'Mon ''YY') AS month_name,
    COALESCE(SUM(vl.price), 0)        AS revenue,
    COUNT(*)                           AS units
  FROM user_vehicle_imports uvi
  JOIN vehicle_listings vl ON vl.id = uvi.listing_id
  JOIN vehicles v           ON v.id  = vl.vehicle_id
  WHERE uvi.user_id = auth.uid()
    AND v.status    = 'sold'
    AND v.created_at >= NOW() - INTERVAL '12 months'
  GROUP BY 1, 2
  ORDER BY 1;
END;
$$;

-- ─── 8. Analytics: top-selling makes ─────────────────────────────────────────

CREATE OR REPLACE FUNCTION get_user_top_makes(p_limit int DEFAULT 8)
RETURNS TABLE (
  name    text,
  units   bigint,
  revenue numeric
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    v.make                             AS name,
    COUNT(*)                           AS units,
    COALESCE(SUM(vl.price), 0)        AS revenue
  FROM user_vehicle_imports uvi
  JOIN vehicle_listings vl ON vl.id = uvi.listing_id
  JOIN vehicles v           ON v.id  = vl.vehicle_id
  WHERE uvi.user_id = auth.uid()
    AND v.status    = 'sold'
    AND v.make     IS NOT NULL
  GROUP BY v.make
  ORDER BY units DESC
  LIMIT p_limit;
END;
$$;

-- ─── 9. Analytics: revenue vs recon costs by make ────────────────────────────

CREATE OR REPLACE FUNCTION get_user_profit_by_make(p_limit int DEFAULT 8)
RETURNS TABLE (
  name    text,
  revenue numeric,
  costs   numeric
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH rev AS (
    SELECT v.make, COALESCE(SUM(vl.price), 0) AS revenue
    FROM user_vehicle_imports uvi
    JOIN vehicle_listings vl ON vl.id = uvi.listing_id
    JOIN vehicles v           ON v.id  = vl.vehicle_id
    WHERE uvi.user_id = auth.uid() AND v.status = 'sold'
    GROUP BY v.make
  ),
  cst AS (
    SELECT v.make, COALESCE(SUM(rc.amount), 0) AS costs
    FROM user_vehicle_imports uvi
    JOIN vehicle_listings vl ON vl.id  = uvi.listing_id
    JOIN vehicles v           ON v.id   = vl.vehicle_id
    JOIN recon_costs rc        ON rc.vehicle_id = v.id
    WHERE uvi.user_id = auth.uid()
    GROUP BY v.make
  )
  SELECT
    COALESCE(r.make, c.make) AS name,
    COALESCE(r.revenue, 0)   AS revenue,
    COALESCE(c.costs, 0)     AS costs
  FROM rev r
  FULL OUTER JOIN cst c ON c.make = r.make
  WHERE COALESCE(r.revenue, 0) > 0 OR COALESCE(c.costs, 0) > 0
  ORDER BY revenue DESC
  LIMIT p_limit;
END;
$$;

-- ─── Done ─────────────────────────────────────────────────────────────────────
-- After running this script, grant execute on the RPC functions if needed:
--   GRANT EXECUTE ON FUNCTION get_user_inventory_stats()   TO authenticated;
--   GRANT EXECUTE ON FUNCTION get_user_makes()             TO authenticated;
--   GRANT EXECUTE ON FUNCTION get_user_inventory_page(...) TO authenticated;
--   GRANT EXECUTE ON FUNCTION get_user_analytics_summary() TO authenticated;
--   GRANT EXECUTE ON FUNCTION get_user_monthly_sales()     TO authenticated;
--   GRANT EXECUTE ON FUNCTION get_user_top_makes(int)      TO authenticated;
--   GRANT EXECUTE ON FUNCTION get_user_profit_by_make(int) TO authenticated;
