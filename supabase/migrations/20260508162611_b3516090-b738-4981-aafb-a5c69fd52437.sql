
CREATE TABLE public.movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plate TEXT NOT NULL,
  model TEXT,
  color TEXT,
  estimated_spot TEXT,
  description TEXT,
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'in_yard' CHECK (status IN ('in_yard','exited')),
  entry_time TIMESTAMPTZ NOT NULL DEFAULT now(),
  exit_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_movements_status ON public.movements(status);
CREATE INDEX idx_movements_plate ON public.movements(plate);
CREATE INDEX idx_movements_entry ON public.movements(entry_time DESC);

ALTER TABLE public.movements ENABLE ROW LEVEL SECURITY;

-- Authenticated users (yard staff) share visibility of all movements
CREATE POLICY "Authenticated can view movements" ON public.movements
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated can insert own movements" ON public.movements
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated can update movements" ON public.movements
  FOR UPDATE TO authenticated USING (true);

-- Storage bucket for vehicle photos
INSERT INTO storage.buckets (id, name, public) VALUES ('vehicle-photos', 'vehicle-photos', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public can view vehicle photos" ON storage.objects
  FOR SELECT USING (bucket_id = 'vehicle-photos');

CREATE POLICY "Authenticated can upload vehicle photos" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'vehicle-photos');
