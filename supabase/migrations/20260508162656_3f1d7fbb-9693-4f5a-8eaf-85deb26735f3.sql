
DROP POLICY "Authenticated can update movements" ON public.movements;
CREATE POLICY "Authenticated can update movements" ON public.movements
  FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY "Public can view vehicle photos" ON storage.objects;
CREATE POLICY "Authenticated can view vehicle photos" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'vehicle-photos');
