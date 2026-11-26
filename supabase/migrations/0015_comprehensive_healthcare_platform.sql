-- =============================================================================
-- Al-Mada / Migration 0015 — Geo-Stock Finder, Wearables, Mobile Sync,
-- Medical Insurance & Claims, Telemedicine, Pediatric Vaccinations,
-- Expiry/Equipment Maintenance, Predictive Risk & Service Reviews
-- Target: PostgreSQL 15+ / Supabase — forward-only
-- =============================================================================

-- 1. Geo Coordinates for Providers & Branches (Haversine distance matching)
ALTER TABLE public.provider_profiles
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS governorate text;

ALTER TABLE public.clinic_branches
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS governorate text;

CREATE OR REPLACE FUNCTION app.distance_km(
  lat1 double precision,
  lon1 double precision,
  lat2 double precision,
  lon2 double precision
) RETURNS double precision
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN lat1 IS NULL OR lon1 IS NULL OR lat2 IS NULL OR lon2 IS NULL THEN 9999.0
    ELSE 6371.0 * 2.0 * asin(sqrt(
      power(sin(radians((lat2 - lat1) / 2.0)), 2) +
      cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians((lon2 - lon1) / 2.0)), 2)
    ))
  END;
$$;

-- 2. Real-time Pharmacy Drug Stock (for Geo-Stock Pharmacy Finder & Expiry Alerts)
CREATE TABLE IF NOT EXISTS public.pharmacy_stock_items (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id         uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  drug_name         text NOT NULL,
  generic_name      text,
  barcode           text,
  batch_number      text,
  quantity_on_hand  integer NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  unit_price_egp    numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_price_egp >= 0),
  expiry_date       date,
  is_active         boolean NOT NULL DEFAULT true,
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pharm_stock_drug ON public.pharmacy_stock_items (lower(drug_name), quantity_on_hand) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_pharm_stock_expiry ON public.pharmacy_stock_items (clinic_id, expiry_date) WHERE is_active;

ALTER TABLE public.pharmacy_stock_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pharm_stock_pub_sel ON public.pharmacy_stock_items;
CREATE POLICY pharm_stock_pub_sel ON public.pharmacy_stock_items
  FOR SELECT TO authenticated
  USING (is_active = true OR clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS pharm_stock_own_write ON public.pharmacy_stock_items;
CREATE POLICY pharm_stock_own_write ON public.pharmacy_stock_items
  FOR ALL TO authenticated
  USING (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','pharmacist','inventory_manager'])
  )
  WITH CHECK (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','pharmacist','inventory_manager'])
  );

-- 3. Patient Biometrics & Smartwatch / Wearable Readings
CREATE TABLE IF NOT EXISTS public.wearable_readings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id      uuid REFERENCES public.patients(id) ON DELETE SET NULL,
  device_source   text NOT NULL DEFAULT 'smartwatch',
  heart_rate      integer,
  systolic_bp     integer,
  diastolic_bp    integer,
  blood_glucose   numeric(6,1),
  spo2            integer,
  temperature_c   numeric(4,1),
  steps_count     integer,
  is_critical     boolean NOT NULL DEFAULT false,
  notes           text,
  recorded_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wearables_user ON public.wearable_readings (user_id, recorded_at DESC);

ALTER TABLE public.wearable_readings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS wearables_own_sel ON public.wearable_readings;
CREATE POLICY wearables_own_sel ON public.wearable_readings
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS wearables_own_ins ON public.wearable_readings;
CREATE POLICY wearables_own_ins ON public.wearable_readings
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- 4. Medication Reminders & Prescription Refill Requests
CREATE TABLE IF NOT EXISTS public.medication_reminders (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  medication_name text NOT NULL,
  dosage_text     text NOT NULL,
  schedule_time   text NOT NULL,
  frequency_ar    text NOT NULL DEFAULT 'يومياً',
  is_active       boolean NOT NULL DEFAULT true,
  last_taken_at   timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.medication_reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS med_reminders_own ON public.medication_reminders;
CREATE POLICY med_reminders_own ON public.medication_reminders
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.prescription_refill_requests (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_user_id   uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pharmacy_clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  medication_name   text NOT NULL,
  delivery_address  text,
  status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','out_for_delivery','completed','cancelled')),
  created_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.prescription_refill_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS refill_req_sel ON public.prescription_refill_requests;
CREATE POLICY refill_req_sel ON public.prescription_refill_requests
  FOR SELECT TO authenticated
  USING (patient_user_id = auth.uid() OR pharmacy_clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS refill_req_ins ON public.prescription_refill_requests;
CREATE POLICY refill_req_ins ON public.prescription_refill_requests
  FOR INSERT TO authenticated
  WITH CHECK (patient_user_id = auth.uid());

-- 5. Medical Insurance Policies & Claims
CREATE TABLE IF NOT EXISTS public.insurance_policies (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  clinic_id         uuid REFERENCES public.clinics(id) ON DELETE CASCADE,
  patient_name      text NOT NULL,
  provider_name     text NOT NULL,
  policy_number     text NOT NULL,
  coverage_percent  integer NOT NULL DEFAULT 80 CHECK (coverage_percent BETWEEN 0 AND 100),
  valid_until       date,
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.insurance_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ins_policies_sel ON public.insurance_policies;
CREATE POLICY ins_policies_sel ON public.insurance_policies
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS ins_policies_write ON public.insurance_policies;
CREATE POLICY ins_policies_write ON public.insurance_policies
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR clinic_id = app.current_clinic_id())
  WITH CHECK (user_id = auth.uid() OR clinic_id = app.current_clinic_id());

CREATE TABLE IF NOT EXISTS public.insurance_claims (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id         uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  claim_number      text NOT NULL UNIQUE,
  patient_name      text NOT NULL,
  insurance_company text NOT NULL,
  policy_number     text NOT NULL,
  service_type      text NOT NULL CHECK (service_type IN ('consultation','lab','radiology','pharmacy','procedure')),
  billed_amount_egp numeric(12,2) NOT NULL CHECK (billed_amount_egp >= 0),
  covered_amount_egp numeric(12,2) NOT NULL CHECK (covered_amount_egp >= 0),
  patient_copay_egp numeric(12,2) NOT NULL CHECK (patient_copay_egp >= 0),
  status            text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','pre_approved','approved','rejected','paid')),
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.insurance_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ins_claims_sel ON public.insurance_claims;
CREATE POLICY ins_claims_sel ON public.insurance_claims
  FOR SELECT TO authenticated
  USING (clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS ins_claims_write ON public.insurance_claims;
CREATE POLICY ins_claims_write ON public.insurance_claims
  FOR ALL TO authenticated
  USING (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist','pharmacist'])
  )
  WITH CHECK (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','accountant','receptionist','pharmacist'])
  );

-- 6. Telemedicine Video Consultations
CREATE TABLE IF NOT EXISTS public.telemedicine_sessions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id       uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  patient_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  patient_name    text NOT NULL,
  doctor_name     text NOT NULL,
  scheduled_at    timestamptz NOT NULL,
  meeting_room_id text NOT NULL,
  fee_egp         numeric(12,2) NOT NULL DEFAULT 300,
  status          text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','live','completed','cancelled')),
  clinical_summary text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.telemedicine_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS telemed_sel ON public.telemedicine_sessions;
CREATE POLICY telemed_sel ON public.telemedicine_sessions
  FOR SELECT TO authenticated
  USING (clinic_id = app.current_clinic_id() OR patient_user_id = auth.uid());

DROP POLICY IF EXISTS telemed_write ON public.telemedicine_sessions;
CREATE POLICY telemed_write ON public.telemedicine_sessions
  FOR ALL TO authenticated
  USING (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor','receptionist'])
  )
  WITH CHECK (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','doctor','visiting_doctor','receptionist'])
  );

-- 7. Pediatric Vaccination & Growth Records
CREATE TABLE IF NOT EXISTS public.pediatric_vaccination_records (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  child_name       text NOT NULL,
  age_milestone    text NOT NULL,
  vaccine_name     text NOT NULL,
  due_date         date,
  administered_at  date,
  weight_kg        numeric(5,2),
  height_cm        numeric(5,2),
  status           text NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming','completed','overdue')),
  created_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pediatric_vaccination_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ped_vacc_own ON public.pediatric_vaccination_records;
CREATE POLICY ped_vacc_own ON public.pediatric_vaccination_records
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 8. Equipment Calibration & Preventive Maintenance Logs
CREATE TABLE IF NOT EXISTS public.equipment_maintenance_logs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id         uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  device_name       text NOT NULL,
  serial_number     text,
  maintenance_type  text NOT NULL CHECK (maintenance_type IN ('calibration','preventive','repair','qc_check')),
  performed_at      date NOT NULL DEFAULT current_date,
  next_due_date     date NOT NULL,
  technician_name   text,
  status            text NOT NULL DEFAULT 'passed' CHECK (status IN ('passed','needs_attention','scheduled')),
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.equipment_maintenance_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS equip_maint_sel ON public.equipment_maintenance_logs;
CREATE POLICY equip_maint_sel ON public.equipment_maintenance_logs
  FOR SELECT TO authenticated
  USING (clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS equip_maint_write ON public.equipment_maintenance_logs;
CREATE POLICY equip_maint_write ON public.equipment_maintenance_logs
  FOR ALL TO authenticated
  USING (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','lab_technician','radiology_technician','inventory_manager'])
  )
  WITH CHECK (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner','clinic_admin','lab_technician','radiology_technician','inventory_manager'])
  );

-- 9. Patient Service Reviews & Emergency SOS Events
CREATE TABLE IF NOT EXISTS public.service_reviews (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  rating          integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment_ar      text,
  service_type    text NOT NULL DEFAULT 'clinic',
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.service_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reviews_pub_sel ON public.service_reviews;
CREATE POLICY reviews_pub_sel ON public.service_reviews
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS reviews_own_ins ON public.service_reviews;
CREATE POLICY reviews_own_ins ON public.service_reviews
  FOR INSERT TO authenticated
  WITH CHECK (patient_user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.emergency_sos_events (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  emergency_token   text NOT NULL UNIQUE,
  latitude          double precision,
  longitude         double precision,
  location_label    text,
  status            text NOT NULL DEFAULT 'active' CHECK (status IN ('active','resolved')),
  triggered_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.emergency_sos_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sos_own ON public.emergency_sos_events;
CREATE POLICY sos_own ON public.emergency_sos_events
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
