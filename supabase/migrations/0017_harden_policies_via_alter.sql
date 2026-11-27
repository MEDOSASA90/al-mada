-- Harden live RLS policies using ALTER POLICY (non-destructive) and update app.* triggers

-- 1. Lock direct mutations on user_clinic_memberships
ALTER POLICY user_clinic_memberships_ins ON public.user_clinic_memberships
  WITH CHECK (false);
ALTER POLICY user_clinic_memberships_upd ON public.user_clinic_memberships
  USING (false) WITH CHECK (false);
ALTER POLICY user_clinic_memberships_del ON public.user_clinic_memberships
  USING (false);

-- 2. Harden patients policies (staff directory + own linked patient record; writes via RPCs or clinical/reception staff)
ALTER POLICY patients_sel ON public.patients
  USING (
    (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor','nurse','receptionist']))
    OR (user_id = auth.uid())
  );
ALTER POLICY patients_ins ON public.patients
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor','receptionist']));
ALTER POLICY patients_upd ON public.patients
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor','receptionist']))
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor','receptionist']));
ALTER POLICY patients_del ON public.patients
  USING (false);

-- 3. Harden medical_records and medical_record_versions
ALTER POLICY medical_records_sel ON public.medical_records
  USING (
    (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor']))
    OR (patient_id IN (SELECT p.id FROM public.patients p WHERE p.user_id = auth.uid()))
  );
ALTER POLICY medical_records_ins ON public.medical_records
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor']));
ALTER POLICY medical_records_upd ON public.medical_records
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor']))
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor']));
ALTER POLICY medical_records_del ON public.medical_records
  USING (false);

ALTER POLICY medical_record_versions_sel ON public.medical_record_versions
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor']));
ALTER POLICY medical_record_versions_ins ON public.medical_record_versions
  WITH CHECK (false);
ALTER POLICY medical_record_versions_upd ON public.medical_record_versions
  USING (false) WITH CHECK (false);
ALTER POLICY medical_record_versions_del ON public.medical_record_versions
  USING (false);

-- 4. Harden financial tables
ALTER POLICY invoices_sel ON public.invoices
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist','doctor','visiting_doctor']));
ALTER POLICY invoices_ins ON public.invoices
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']));
ALTER POLICY invoices_upd ON public.invoices
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']))
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']));
ALTER POLICY invoices_del ON public.invoices
  USING (false);

ALTER POLICY invoice_items_sel ON public.invoice_items
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist','doctor','visiting_doctor']));
ALTER POLICY invoice_items_ins ON public.invoice_items
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']));
ALTER POLICY invoice_items_upd ON public.invoice_items
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']))
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']));
ALTER POLICY invoice_items_del ON public.invoice_items
  USING (false);

ALTER POLICY payment_transactions_sel ON public.payment_transactions
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']));
ALTER POLICY payment_transactions_ins ON public.payment_transactions
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']));
ALTER POLICY payment_transactions_upd ON public.payment_transactions
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant']))
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant']));
ALTER POLICY payment_transactions_del ON public.payment_transactions
  USING (false);

ALTER POLICY clinic_expenses_sel ON public.clinic_expenses
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']));
ALTER POLICY clinic_expenses_member_select ON public.clinic_expenses
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']));
ALTER POLICY clinic_expenses_ins ON public.clinic_expenses
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']));
ALTER POLICY clinic_expenses_upd ON public.clinic_expenses
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant']))
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant']));
ALTER POLICY clinic_expenses_del ON public.clinic_expenses
  USING (false);

ALTER POLICY cashier_shifts_select ON public.cashier_shifts
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist']));

-- 5. Harden audit_logs and staff_profiles
ALTER POLICY audit_logs_sel ON public.audit_logs
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin']));
ALTER POLICY audit_logs_ins ON public.audit_logs
  WITH CHECK (false);

ALTER POLICY staff_profiles_sel ON public.staff_profiles
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor','nurse','receptionist','accountant','lab_technician','radiology_technician','pharmacist','sales_rep']));
ALTER POLICY staff_profiles_ins ON public.staff_profiles
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin']));
ALTER POLICY staff_profiles_upd ON public.staff_profiles
  USING (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin']))
  WITH CHECK (clinic_id = app.current_clinic_id() AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin']));
ALTER POLICY staff_profiles_del ON public.staff_profiles
  USING (false);

-- 6. Harden internal maintenance triggers
ALTER FUNCTION app.sync_package_used_sessions() SECURITY DEFINER;
ALTER FUNCTION app.sync_package_used_sessions() SET search_path = public, pg_temp;
ALTER FUNCTION app.touch_patient_last_visit() SECURITY DEFINER;
ALTER FUNCTION app.touch_patient_last_visit() SET search_path = public, pg_temp;
ALTER FUNCTION app.on_appointment_completed() SECURITY DEFINER;
ALTER FUNCTION app.on_appointment_completed() SET search_path = public, pg_temp;
ALTER FUNCTION app.snapshot_medical_record() SECURITY DEFINER;
ALTER FUNCTION app.snapshot_medical_record() SET search_path = public, pg_temp;
