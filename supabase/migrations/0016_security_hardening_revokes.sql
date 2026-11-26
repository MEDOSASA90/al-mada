-- =============================================================================
-- Al-Mada / Migration 0016 — Security Hardening (Anon RPC Revokes & Search Path)
-- Applied and verified against live Supabase advisors.
-- =============================================================================

ALTER FUNCTION app.distance_km(double precision, double precision, double precision, double precision)
  SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.create_clinic_for_current_user(text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_organization_for_current_user(text, text, org_type, boolean, text, text, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_patient_for_current_user(text, text, text, text, date) FROM anon;
REVOKE EXECUTE ON FUNCTION public.update_patient_for_current_user(uuid, text, text, text, text, date) FROM anon;
REVOKE EXECUTE ON FUNCTION public.archive_patient_for_current_user(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_my_patient_portal_snapshot() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_my_patient_attachment_path(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.request_patient_portal_link(text, text, date) FROM anon;
REVOKE EXECUTE ON FUNCTION public.list_patient_portal_link_requests_for_current_clinic() FROM anon;
REVOKE EXECUTE ON FUNCTION public.review_patient_portal_link_request(uuid, boolean) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_appointment_for_current_user(uuid, uuid, date, time, integer, text, text, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.change_appointment_status_for_current_user(uuid, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_doctor_for_current_user(text, text, text, uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.save_medical_record_for_current_user(uuid, uuid, uuid, text, text, text, text, jsonb, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.lock_medical_record_for_current_user(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_invoice_for_current_user(uuid, uuid, uuid, jsonb, numeric, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.record_payment_for_current_user(uuid, numeric, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.issue_queue_ticket_for_appointment(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.advance_queue_ticket_status(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_patient_package_for_current_user(uuid, text, integer, numeric, text, date) FROM anon;
REVOKE EXECUTE ON FUNCTION public.consume_package_session_for_current_user(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.record_inventory_movement_for_current_user(uuid, text, numeric, numeric, text) FROM anon;
REVOKE ALL ON FUNCTION public.list_trash_for_current_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.list_trash_for_current_user() FROM anon;
GRANT EXECUTE ON FUNCTION public.list_trash_for_current_user() TO authenticated;

REVOKE ALL ON FUNCTION public.restore_trash_item_for_current_user(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.restore_trash_item_for_current_user(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.restore_trash_item_for_current_user(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.generate_clinic_export_for_current_user(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.generate_clinic_export_for_current_user(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.generate_clinic_export_for_current_user(text) TO authenticated;

REVOKE ALL ON FUNCTION public.record_clinic_expense_for_current_user(text, text, numeric, text, text, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.record_clinic_expense_for_current_user(text, text, numeric, text, text, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.record_clinic_expense_for_current_user(text, text, numeric, text, text, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.close_cashier_shift_for_current_user(numeric, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.close_cashier_shift_for_current_user(numeric, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.close_cashier_shift_for_current_user(numeric, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.create_b2b_supply_order(uuid, uuid, integer, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.update_b2b_supply_order_status(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.record_ad_event(uuid, text) FROM anon;
