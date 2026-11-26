-- =============================================================================
-- Al-Mada / Migration 0014 — Multi-Entity SaaS Ecosystem, Role Workspaces,
-- B2B Medical Supplies & Pharma Network, Cross-Entity Referrals, Offers & Ads
-- Target: PostgreSQL 15+ / Supabase — forward-only
-- =============================================================================

-- 1. Extend user_role enum with specialized entity staff roles
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'lab_technician';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'radiology_technician';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'pharmacist';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'sales_rep';

-- 2. Organization / Entity Types
DO $$
BEGIN
  CREATE TYPE org_type AS ENUM (
    'clinic',
    'lab',
    'radiology',
    'pharmacy',
    'supplies_office',
    'pharma_company'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 3. Extend public.clinics (the tenant root) to support all healthcare entities
ALTER TABLE public.clinics
  ADD COLUMN IF NOT EXISTS org_type org_type NOT NULL DEFAULT 'clinic',
  ADD COLUMN IF NOT EXISTS is_independent_practitioner boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp text,
  ADD COLUMN IF NOT EXISTS specialties_summary text,
  ADD COLUMN IF NOT EXISTS qualifications text,
  ADD COLUMN IF NOT EXISTS license_number text,
  ADD COLUMN IF NOT EXISTS working_hours text,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_clinics_org_type ON public.clinics (org_type) WHERE deleted_at IS NULL;

-- 4. Public Directory Profiles (for Patients & B2B Discovery)
CREATE TABLE IF NOT EXISTS public.provider_profiles (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id                   uuid NOT NULL UNIQUE REFERENCES public.clinics(id) ON DELETE CASCADE,
  org_type                    org_type NOT NULL,
  display_name                text NOT NULL,
  is_independent_practitioner boolean NOT NULL DEFAULT false,
  specialty_ar                text,
  qualifications_ar           text,
  bio_ar                      text,
  address_ar                  text,
  city                        text,
  phone                       text,
  whatsapp                    text,
  consultation_fee_egp        numeric(12,2),
  working_hours               text,
  is_published                boolean NOT NULL DEFAULT true,
  is_verified                 boolean NOT NULL DEFAULT false,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_provider_profiles_type ON public.provider_profiles (org_type, is_published);

ALTER TABLE public.provider_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS provider_profiles_pub_sel ON public.provider_profiles;
CREATE POLICY provider_profiles_pub_sel ON public.provider_profiles
  FOR SELECT TO authenticated
  USING (is_published = true OR clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS provider_profiles_own_write ON public.provider_profiles;
CREATE POLICY provider_profiles_own_write ON public.provider_profiles
  FOR ALL TO authenticated
  USING (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin'])
  )
  WITH CHECK (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin'])
  );

-- 5. Marketplace Catalog Items (Supplies Offices, Pharma Companies, Pharmacies, Labs, Radiology)
CREATE TABLE IF NOT EXISTS public.marketplace_catalog_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id       uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  org_type        org_type NOT NULL,
  sku             text,
  name_ar         text NOT NULL,
  category        text NOT NULL CHECK (category IN ('medical_device','consumables','orthopedic','pharma','lab_test','radiology_scan','other')),
  description_ar  text,
  unit            text NOT NULL DEFAULT 'قطعة',
  unit_price_egp  numeric(12,2) NOT NULL CHECK (unit_price_egp >= 0),
  min_order_qty   integer NOT NULL DEFAULT 1 CHECK (min_order_qty >= 1),
  stock_qty       integer NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  target_audience text NOT NULL DEFAULT 'all' CHECK (target_audience IN ('b2b','patient','all')),
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_mkt_catalog_clinic ON public.marketplace_catalog_items (clinic_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_mkt_catalog_active ON public.marketplace_catalog_items (is_active, category) WHERE deleted_at IS NULL;

ALTER TABLE public.marketplace_catalog_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS mkt_catalog_sel ON public.marketplace_catalog_items;
CREATE POLICY mkt_catalog_sel ON public.marketplace_catalog_items
  FOR SELECT TO authenticated
  USING ((is_active = true AND deleted_at IS NULL) OR clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS mkt_catalog_write ON public.marketplace_catalog_items;
CREATE POLICY mkt_catalog_write ON public.marketplace_catalog_items
  FOR ALL TO authenticated
  USING (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin', 'inventory_manager', 'pharmacist', 'sales_rep'])
  )
  WITH CHECK (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin', 'inventory_manager', 'pharmacist', 'sales_rep'])
  );

-- 6. B2B Supply Orders (Clinics/Labs/Radiology/Pharmacies -> Supplies Offices & Pharma Companies)
CREATE TABLE IF NOT EXISTS public.b2b_supply_orders (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number     text NOT NULL UNIQUE,
  buyer_clinic_id  uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  seller_clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  created_by       uuid NOT NULL REFERENCES auth.users(id),
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','shipped','delivered','cancelled')),
  total_egp        numeric(12,2) NOT NULL DEFAULT 0 CHECK (total_egp >= 0),
  delivery_address text,
  notes            text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.b2b_supply_order_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid NOT NULL REFERENCES public.b2b_supply_orders(id) ON DELETE CASCADE,
  catalog_item_id uuid REFERENCES public.marketplace_catalog_items(id) ON DELETE SET NULL,
  item_name_ar    text NOT NULL,
  quantity        integer NOT NULL CHECK (quantity > 0),
  unit_price_egp  numeric(12,2) NOT NULL CHECK (unit_price_egp >= 0),
  line_total_egp  numeric(12,2) NOT NULL CHECK (line_total_egp >= 0)
);

CREATE INDEX IF NOT EXISTS idx_b2b_orders_buyer ON public.b2b_supply_orders (buyer_clinic_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_b2b_orders_seller ON public.b2b_supply_orders (seller_clinic_id, created_at DESC);

ALTER TABLE public.b2b_supply_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.b2b_supply_order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS b2b_orders_party_sel ON public.b2b_supply_orders;
CREATE POLICY b2b_orders_party_sel ON public.b2b_supply_orders
  FOR SELECT TO authenticated
  USING (buyer_clinic_id = app.current_clinic_id() OR seller_clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS b2b_order_items_party_sel ON public.b2b_supply_order_items;
CREATE POLICY b2b_order_items_party_sel ON public.b2b_supply_order_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.b2b_supply_orders o
      WHERE o.id = order_id
        AND (o.buyer_clinic_id = app.current_clinic_id() OR o.seller_clinic_id = app.current_clinic_id())
    )
  );

-- 7. Cross-Entity Clinical Referrals (Clinic -> Lab / Radiology / Pharmacy / Specialist)
CREATE TABLE IF NOT EXISTS public.care_referrals (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_clinic_id  uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  target_clinic_id  uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  patient_id        uuid REFERENCES public.patients(id) ON DELETE SET NULL,
  patient_user_id   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  patient_name      text NOT NULL,
  referral_type     text NOT NULL CHECK (referral_type IN ('lab','radiology','pharmacy','specialist')),
  title_ar          text NOT NULL,
  clinical_notes    text,
  result_summary    text,
  patient_consented boolean NOT NULL DEFAULT true,
  status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','in_progress','completed','cancelled')),
  created_by        uuid NOT NULL REFERENCES auth.users(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referrals_source ON public.care_referrals (source_clinic_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referrals_target ON public.care_referrals (target_clinic_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referrals_patient ON public.care_referrals (patient_user_id) WHERE patient_user_id IS NOT NULL;

ALTER TABLE public.care_referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS care_referrals_party_sel ON public.care_referrals;
CREATE POLICY care_referrals_party_sel ON public.care_referrals
  FOR SELECT TO authenticated
  USING (
    source_clinic_id = app.current_clinic_id()
    OR (target_clinic_id = app.current_clinic_id() AND patient_consented = true)
    OR patient_user_id = auth.uid()
  );

-- 8. Medical Offers (Clinics, Independent Doctors, Labs, Radiology, Pharmacies, Supplies)
CREATE TABLE IF NOT EXISTS public.medical_offers (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id            uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  org_type             org_type NOT NULL,
  title_ar             text NOT NULL,
  description_ar       text,
  badge_ar             text,
  original_price_egp   numeric(12,2) NOT NULL CHECK (original_price_egp >= 0),
  discounted_price_egp numeric(12,2) NOT NULL CHECK (discounted_price_egp >= 0),
  valid_until          date,
  is_sponsored         boolean NOT NULL DEFAULT false,
  is_active            boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medical_offers_active ON public.medical_offers (is_active, org_type);

ALTER TABLE public.medical_offers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS medical_offers_sel ON public.medical_offers;
CREATE POLICY medical_offers_sel ON public.medical_offers
  FOR SELECT TO authenticated
  USING (is_active = true OR clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS medical_offers_write ON public.medical_offers;
CREATE POLICY medical_offers_write ON public.medical_offers
  FOR ALL TO authenticated
  USING (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin', 'doctor', 'sales_rep'])
  )
  WITH CHECK (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin', 'doctor', 'sales_rep'])
  );

-- 9. Healthcare Advertising Campaigns (Privacy-safe: zero patient health targeting)
CREATE TABLE IF NOT EXISTS public.ad_campaigns (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id         uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  advertiser_name   text NOT NULL,
  org_type          org_type NOT NULL,
  title_ar          text NOT NULL,
  subtitle_ar       text NOT NULL,
  target_audience   text NOT NULL DEFAULT 'patient' CHECK (target_audience IN ('patient','doctor','clinic_owner','all')),
  badge_ar          text NOT NULL DEFAULT 'إعلان ممول',
  action_url        text,
  call_to_action_ar text NOT NULL DEFAULT 'اعرف المزيد',
  disclaimer_ar     text,
  budget_egp        numeric(12,2) NOT NULL DEFAULT 0 CHECK (budget_egp >= 0),
  status            text NOT NULL DEFAULT 'active' CHECK (status IN ('draft','pending_review','active','paused')),
  impressions_count bigint NOT NULL DEFAULT 0,
  clicks_count      bigint NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ad_campaigns_active ON public.ad_campaigns (status, target_audience);

ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ad_campaigns_sel ON public.ad_campaigns;
CREATE POLICY ad_campaigns_sel ON public.ad_campaigns
  FOR SELECT TO authenticated
  USING (status = 'active' OR clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS ad_campaigns_write ON public.ad_campaigns;
CREATE POLICY ad_campaigns_write ON public.ad_campaigns
  FOR ALL TO authenticated
  USING (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin', 'sales_rep'])
  )
  WITH CHECK (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin', 'sales_rep'])
  );

-- 10. Radiology Orders & Pharmacy Dispenses (Dedicated entity operations)
CREATE TABLE IF NOT EXISTS public.radiology_orders (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id           uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  order_number        text NOT NULL,
  patient_name        text NOT NULL,
  patient_phone       text,
  modality            text NOT NULL CHECK (modality IN ('xray','ultrasound','ct','mri','echo','mammogram','dexa')),
  study_name_ar       text NOT NULL,
  referring_doctor    text,
  scheduled_at        timestamptz,
  status              text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','in_imaging','pending_report','reported','delivered')),
  radiologist_report  text,
  price_egp           numeric(12,2) NOT NULL DEFAULT 0,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, order_number)
);

ALTER TABLE public.radiology_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS radiology_orders_sel ON public.radiology_orders;
CREATE POLICY radiology_orders_sel ON public.radiology_orders
  FOR SELECT TO authenticated
  USING (clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS radiology_orders_write ON public.radiology_orders;
CREATE POLICY radiology_orders_write ON public.radiology_orders
  FOR ALL TO authenticated
  USING (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin', 'radiology_technician', 'doctor', 'receptionist'])
  )
  WITH CHECK (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin', 'radiology_technician', 'doctor', 'receptionist'])
  );

CREATE TABLE IF NOT EXISTS public.pharmacy_dispenses (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id       uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  dispense_number text NOT NULL,
  patient_name    text NOT NULL,
  patient_phone   text,
  prescriber_name text,
  items_json      jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_egp       numeric(12,2) NOT NULL DEFAULT 0,
  payment_method  text NOT NULL DEFAULT 'cash',
  status          text NOT NULL DEFAULT 'dispensed' CHECK (status IN ('pending','dispensed','cancelled')),
  dispensed_by    uuid REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, dispense_number)
);

ALTER TABLE public.pharmacy_dispenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pharmacy_dispenses_sel ON public.pharmacy_dispenses;
CREATE POLICY pharmacy_dispenses_sel ON public.pharmacy_dispenses
  FOR SELECT TO authenticated
  USING (clinic_id = app.current_clinic_id());

DROP POLICY IF EXISTS pharmacy_dispenses_write ON public.pharmacy_dispenses;
CREATE POLICY pharmacy_dispenses_write ON public.pharmacy_dispenses
  FOR ALL TO authenticated
  USING (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin', 'pharmacist', 'accountant'])
  )
  WITH CHECK (
    clinic_id = app.current_clinic_id()
    AND app.has_clinic_role(ARRAY['clinic_owner', 'clinic_admin', 'pharmacist', 'accountant'])
  );

-- 11. RPC: Create any healthcare organization atomically
CREATE OR REPLACE FUNCTION public.create_organization_for_current_user(
  p_name text,
  p_slug text,
  p_org_type org_type DEFAULT 'clinic',
  p_is_independent boolean DEFAULT false,
  p_phone text DEFAULT NULL,
  p_whatsapp text DEFAULT NULL,
  p_city text DEFAULT NULL,
  p_specialties text DEFAULT NULL,
  p_qualifications text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_user uuid := auth.uid();
  v_org uuid;
  v_name text := btrim(p_name);
  v_slug text := lower(btrim(p_slug));
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  IF length(v_name) < 2 OR length(v_name) > 120 THEN
    RAISE EXCEPTION 'Organization name must be 2 to 120 characters';
  END IF;
  IF v_slug !~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$' THEN
    RAISE EXCEPTION 'Use a 3 to 50 character slug with lowercase letters, numbers, and hyphens';
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_clinic_memberships WHERE user_id = v_user AND is_active AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'This account already belongs to an organization';
  END IF;

  INSERT INTO public.clinics (
    name, name_ar, slug, org_type, is_independent_practitioner,
    phone, whatsapp, city, specialties_summary, qualifications
  )
  VALUES (
    v_name, v_name, v_slug, p_org_type, p_is_independent,
    NULLIF(btrim(p_phone), ''), NULLIF(btrim(p_whatsapp), ''),
    NULLIF(btrim(p_city), ''), NULLIF(btrim(p_specialties), ''),
    NULLIF(btrim(p_qualifications), '')
  ) RETURNING id INTO v_org;

  INSERT INTO public.clinic_branches (clinic_id, name, name_ar, code, phone)
  VALUES (v_org, 'Main branch', 'الفرع الرئيسي', 'MAIN', NULLIF(btrim(p_phone), ''));

  INSERT INTO public.user_clinic_memberships (clinic_id, user_id, role, is_primary, is_active)
  VALUES (v_org, v_user, 'clinic_owner', true, true);

  INSERT INTO public.clinics_meta (clinic_id) VALUES (v_org);

  INSERT INTO public.provider_profiles (
    clinic_id, org_type, display_name, is_independent_practitioner,
    specialty_ar, qualifications_ar, city, phone, whatsapp, is_published
  )
  VALUES (
    v_org, p_org_type, v_name, p_is_independent,
    NULLIF(btrim(p_specialties), ''), NULLIF(btrim(p_qualifications), ''),
    NULLIF(btrim(p_city), ''), NULLIF(btrim(p_phone), ''),
    NULLIF(btrim(p_whatsapp), ''), true
  );

  INSERT INTO public.audit_logs (clinic_id, actor_user_id, actor_role, action, entity_type, entity_id)
  VALUES (v_org, v_user, 'clinic_owner', 'organization.created', 'clinic', v_org);

  RETURN v_org;
END;
$$;
REVOKE ALL ON FUNCTION public.create_organization_for_current_user(text, text, org_type, boolean, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_organization_for_current_user(text, text, org_type, boolean, text, text, text, text, text) TO authenticated;

-- 12. RPC: Create & Update B2B Supply Order
CREATE OR REPLACE FUNCTION public.create_b2b_supply_order(
  p_seller_clinic_id uuid,
  p_catalog_item_id uuid,
  p_quantity integer,
  p_delivery_address text DEFAULT NULL,
  p_notes text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_user uuid := auth.uid();
  v_buyer uuid := app.current_clinic_id();
  v_role text := app.current_role();
  v_item record;
  v_order_id uuid;
  v_order_num text;
  v_total numeric(12,2);
BEGIN
  IF v_user IS NULL OR v_buyer IS NULL THEN RAISE EXCEPTION 'Authenticated membership required'; END IF;
  IF v_role NOT IN ('clinic_owner','clinic_admin','inventory_manager','pharmacist','receptionist') THEN
    RAISE EXCEPTION 'Not authorized to place supply orders';
  END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 THEN RAISE EXCEPTION 'Quantity must be greater than zero'; END IF;

  SELECT id, clinic_id, name_ar, unit_price_egp, is_active, deleted_at
  INTO v_item
  FROM public.marketplace_catalog_items
  WHERE id = p_catalog_item_id AND clinic_id = p_seller_clinic_id;

  IF NOT FOUND OR v_item.deleted_at IS NOT NULL OR NOT v_item.is_active THEN
    RAISE EXCEPTION 'Catalog item unavailable';
  END IF;

  v_total := v_item.unit_price_egp * p_quantity;
  v_order_num := 'PO-' || to_char(now(), 'YYMMDD') || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);

  INSERT INTO public.b2b_supply_orders (
    order_number, buyer_clinic_id, seller_clinic_id, created_by, status, total_egp, delivery_address, notes
  ) VALUES (
    v_order_num, v_buyer, p_seller_clinic_id, v_user, 'pending', v_total, NULLIF(btrim(p_delivery_address), ''), NULLIF(btrim(p_notes), '')
  ) RETURNING id INTO v_order_id;

  INSERT INTO public.b2b_supply_order_items (
    order_id, catalog_item_id, item_name_ar, quantity, unit_price_egp, line_total_egp
  ) VALUES (
    v_order_id, v_item.id, v_item.name_ar, p_quantity, v_item.unit_price_egp, v_total
  );

  INSERT INTO public.audit_logs (clinic_id, actor_user_id, actor_role, action, entity_type, entity_id)
  VALUES (v_buyer, v_user, v_role, 'b2b_order.created', 'b2b_supply_order', v_order_id);

  RETURN v_order_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_b2b_supply_order(uuid, uuid, integer, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_b2b_supply_order(uuid, uuid, integer, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_b2b_supply_order_status(
  p_order_id uuid,
  p_status text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_user uuid := auth.uid();
  v_clinic uuid := app.current_clinic_id();
  v_role text := app.current_role();
BEGIN
  IF v_user IS NULL OR v_clinic IS NULL THEN RAISE EXCEPTION 'Authenticated membership required'; END IF;
  IF v_role NOT IN ('clinic_owner','clinic_admin','inventory_manager','sales_rep','pharmacist') THEN
    RAISE EXCEPTION 'Not authorized to update supply order status';
  END IF;
  IF p_status NOT IN ('confirmed','shipped','delivered','cancelled') THEN
    RAISE EXCEPTION 'Invalid order status';
  END IF;

  UPDATE public.b2b_supply_orders
  SET status = p_status, updated_at = now()
  WHERE id = p_order_id
    AND (seller_clinic_id = v_clinic OR (buyer_clinic_id = v_clinic AND p_status IN ('delivered', 'cancelled')));

  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found or unauthorized'; END IF;

  INSERT INTO public.audit_logs (clinic_id, actor_user_id, actor_role, action, entity_type, entity_id)
  VALUES (v_clinic, v_user, v_role, 'b2b_order.status_' || p_status, 'b2b_supply_order', p_order_id);
END;
$$;
REVOKE ALL ON FUNCTION public.update_b2b_supply_order_status(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_b2b_supply_order_status(uuid, text) TO authenticated;

-- 13. RPC: Record Ad Impression / Click without reading patient clinical data
CREATE OR REPLACE FUNCTION public.record_ad_event(
  p_campaign_id uuid,
  p_event_type text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_event_type = 'impression' THEN
    UPDATE public.ad_campaigns SET impressions_count = impressions_count + 1 WHERE id = p_campaign_id AND status = 'active';
  ELSIF p_event_type = 'click' THEN
    UPDATE public.ad_campaigns SET clicks_count = clicks_count + 1 WHERE id = p_campaign_id AND status = 'active';
  ELSE
    RAISE EXCEPTION 'Invalid ad event type';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.record_ad_event(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_ad_event(uuid, text) TO authenticated;
