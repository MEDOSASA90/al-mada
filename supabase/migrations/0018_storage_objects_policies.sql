CREATE POLICY "private_clinical_read_authorized" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'private-clinical' AND app.can_read_clinical_object(name));

CREATE POLICY "private_clinical_upload_authorized" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'private-clinical' AND app.can_upload_clinical_object(name));

CREATE POLICY "private_clinical_delete_authorized" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'private-clinical'
    AND app.can_upload_clinical_object(name)
    AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin']));
