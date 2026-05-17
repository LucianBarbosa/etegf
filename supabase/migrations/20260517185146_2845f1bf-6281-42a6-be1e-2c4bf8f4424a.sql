
-- 1) Novas colunas em movements
ALTER TABLE public.movements
  ADD COLUMN IF NOT EXISTS current_status text NOT NULL DEFAULT 'in_yard',
  ADD COLUMN IF NOT EXISTS key_location text NOT NULL DEFAULT 'on_board',
  ADD COLUMN IF NOT EXISTS key_holder_user_id uuid,
  ADD COLUMN IF NOT EXISTS last_updated_by uuid,
  ADD COLUMN IF NOT EXISTS last_updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS last_note text;

-- Sincroniza current_status com status legado para registros existentes
UPDATE public.movements
SET current_status = CASE WHEN status = 'exited' THEN 'exited' ELSE 'in_yard' END
WHERE current_status IS NULL OR current_status = 'in_yard';

UPDATE public.movements
SET last_updated_by = user_id
WHERE last_updated_by IS NULL;

-- 2) Histórico de atualizações
CREATE TABLE IF NOT EXISTS public.movement_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_id uuid NOT NULL REFERENCES public.movements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  status text NOT NULL,
  key_location text NOT NULL,
  key_holder_user_id uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_movement_updates_movement_id
  ON public.movement_updates(movement_id, created_at DESC);

ALTER TABLE public.movement_updates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can view movement_updates" ON public.movement_updates;
CREATE POLICY "Authenticated can view movement_updates"
  ON public.movement_updates FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can insert movement_updates" ON public.movement_updates;
CREATE POLICY "Authenticated can insert movement_updates"
  ON public.movement_updates FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

-- 3) Trigger: ao inserir update, sincroniza movements
CREATE OR REPLACE FUNCTION public.apply_movement_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.movements
  SET
    current_status     = NEW.status,
    key_location       = NEW.key_location,
    key_holder_user_id = NEW.key_holder_user_id,
    last_updated_by    = NEW.user_id,
    last_updated_at    = NEW.created_at,
    last_note          = NEW.note,
    status             = CASE WHEN NEW.status = 'exited' THEN 'exited' ELSE 'in_yard' END,
    exit_time          = CASE WHEN NEW.status = 'exited' THEN NEW.created_at ELSE NULL END
  WHERE id = NEW.movement_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_apply_movement_update ON public.movement_updates;
CREATE TRIGGER trg_apply_movement_update
  AFTER INSERT ON public.movement_updates
  FOR EACH ROW EXECUTE FUNCTION public.apply_movement_update();

-- 4) Profiles: permitir SELECT de todos autenticados (para mostrar nomes)
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated can view profiles" ON public.profiles;
CREATE POLICY "Authenticated can view profiles"
  ON public.profiles FOR SELECT
  TO authenticated USING (true);

-- 5) Realtime
ALTER TABLE public.movements REPLICA IDENTITY FULL;
ALTER TABLE public.movement_updates REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.movements;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.movement_updates;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;
