-- ============================================================
-- Santkrupa Gents Parlour (संतकृपा जेन्ट्स पार्लर)
-- Supabase Database, Realtime & Storage Setup Script
-- Paste and run this entire script in Supabase SQL Editor.
-- ============================================================

-- 1. Enable required extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Shop Settings Table (Single row id = 1)
CREATE TABLE IF NOT EXISTS public.shop_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  shop_name TEXT NOT NULL DEFAULT 'संतकृपा जेन्ट्स पार्लर',
  is_open BOOLEAN NOT NULL DEFAULT true,
  status_message TEXT NOT NULL DEFAULT 'दुकान सुरू आहे',
  avg_minutes_per_customer INTEGER NOT NULL DEFAULT 20,
  shop_phone TEXT NOT NULL DEFAULT '+91 98765 43210',
  shop_address TEXT NOT NULL DEFAULT 'मुख्य रस्ता, महाराष्ट्र',
  opening_hours TEXT NOT NULL DEFAULT 'सकाळी ८:०० ते रात्री ९:००',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.shop_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 3. Queue Entries Table
CREATE TABLE IF NOT EXISTS public.queue_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_number INTEGER NOT NULL,
  queue_date DATE NOT NULL DEFAULT (TIMEZONE('Asia/Kolkata', NOW())::DATE),
  customer_name TEXT NOT NULL CHECK (char_length(trim(customer_name)) >= 2),
  phone TEXT DEFAULT '',
  service_name TEXT NOT NULL DEFAULT 'हेअर कट (Haircut)',
  estimated_minutes INTEGER NOT NULL DEFAULT 20,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'serving', 'done', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_queue_entries_date_status
  ON public.queue_entries (queue_date, status, token_number);

-- 4. Auto-assign daily sequential token number (1, 2, 3... per IST day)
CREATE OR REPLACE FUNCTION public.assign_daily_token()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  ist_today DATE;
  next_token INTEGER;
BEGIN
  ist_today := TIMEZONE('Asia/Kolkata', NOW())::DATE;
  NEW.queue_date := ist_today;

  -- Serialize token generation per day to avoid duplicate token numbers
  PERFORM pg_advisory_xact_lock(hashtext('santkrupa_queue_' || ist_today::TEXT));

  SELECT COALESCE(MAX(token_number), 0) + 1
  INTO next_token
  FROM public.queue_entries
  WHERE queue_date = ist_today
    AND status IN ('waiting', 'serving');

  NEW.token_number := next_token;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_daily_token ON public.queue_entries;
CREATE TRIGGER trg_assign_daily_token
  BEFORE INSERT ON public.queue_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_daily_token();

-- Auto-update updated_at on row updates
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_queue_updated_at ON public.queue_entries;
CREATE TRIGGER trg_queue_updated_at
  BEFORE UPDATE ON public.queue_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- 5. Shop Photos Table (for Storage gallery)
CREATE TABLE IF NOT EXISTS public.shop_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'हेअर स्टाईल',
  image_url TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Table Grants + Row Level Security (RLS)
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.shop_settings TO anon, authenticated;
GRANT UPDATE ON public.shop_settings TO authenticated;

GRANT SELECT, INSERT ON public.queue_entries TO anon, authenticated;
GRANT UPDATE, DELETE ON public.queue_entries TO authenticated;

GRANT SELECT ON public.shop_photos TO anon, authenticated;
GRANT INSERT, DELETE ON public.shop_photos TO authenticated;

ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_photos ENABLE ROW LEVEL SECURITY;

-- shop_settings policies
DROP POLICY IF EXISTS "Public can read shop settings" ON public.shop_settings;
CREATE POLICY "Public can read shop settings"
  ON public.shop_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin can update shop settings" ON public.shop_settings;
CREATE POLICY "Admin can update shop settings"
  ON public.shop_settings FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- queue_entries policies
DROP POLICY IF EXISTS "Public can read today active queue" ON public.queue_entries;
CREATE POLICY "Public can read today active queue"
  ON public.queue_entries FOR SELECT
  TO anon
  USING (
    queue_date = TIMEZONE('Asia/Kolkata', NOW())::DATE
  );

DROP POLICY IF EXISTS "Admin can read all queue entries" ON public.queue_entries;
CREATE POLICY "Admin can read all queue entries"
  ON public.queue_entries FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Public can join waiting queue" ON public.queue_entries;
CREATE POLICY "Public can join waiting queue"
  ON public.queue_entries FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'waiting');

DROP POLICY IF EXISTS "Admin can update queue entries" ON public.queue_entries;
CREATE POLICY "Admin can update queue entries"
  ON public.queue_entries FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin can delete queue entries" ON public.queue_entries;
CREATE POLICY "Admin can delete queue entries"
  ON public.queue_entries FOR DELETE
  TO authenticated
  USING (true);

-- shop_photos policies
DROP POLICY IF EXISTS "Public can view shop photos" ON public.shop_photos;
CREATE POLICY "Public can view shop photos"
  ON public.shop_photos FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin can insert shop photos" ON public.shop_photos;
CREATE POLICY "Admin can insert shop photos"
  ON public.shop_photos FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin can delete shop photos" ON public.shop_photos;
CREATE POLICY "Admin can delete shop photos"
  ON public.shop_photos FOR DELETE
  TO authenticated
  USING (true);

-- 7. Storage Bucket for Shop & Haircut Photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('shop-photos', 'shop-photos', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view shop-photos bucket" ON storage.objects;
CREATE POLICY "Public can view shop-photos bucket"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'shop-photos');

DROP POLICY IF EXISTS "Admin can upload to shop-photos bucket" ON storage.objects;
CREATE POLICY "Admin can upload to shop-photos bucket"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'shop-photos');

DROP POLICY IF EXISTS "Admin can delete from shop-photos bucket" ON storage.objects;
CREATE POLICY "Admin can delete from shop-photos bucket"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'shop-photos');

-- 8. Per-customer secret table & secure self-withdrawal RPC
CREATE TABLE IF NOT EXISTS public.queue_secrets (
  entry_id UUID PRIMARY KEY REFERENCES public.queue_entries(id) ON DELETE CASCADE,
  secret TEXT NOT NULL CHECK (char_length(secret) >= 16),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.queue_secrets ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON public.queue_secrets TO anon, authenticated;

DROP POLICY IF EXISTS "Public can register own secret" ON public.queue_secrets;
CREATE POLICY "Public can register own secret"
  ON public.queue_secrets FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.withdraw_my_token(p_entry_id UUID, p_secret TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_rows INTEGER;
BEGIN
  IF p_secret IS NULL OR char_length(p_secret) < 16 THEN
    RETURN FALSE;
  END IF;

  UPDATE public.queue_entries q
  SET status = 'cancelled', updated_at = NOW()
  FROM public.queue_secrets s
  WHERE q.id = p_entry_id
    AND s.entry_id = q.id
    AND s.secret = p_secret
    AND q.status = 'waiting';

  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows > 0;
END;
$$;

GRANT EXECUTE ON FUNCTION public.withdraw_my_token(UUID, TEXT) TO anon, authenticated;

-- 9. Enable Supabase Realtime for live updates
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'queue_entries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.queue_entries;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'shop_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_settings;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'shop_photos'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_photos;
  END IF;
END $$;
