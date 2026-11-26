'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { recordAdEvent } from '@/lib/ecosystem';
import {
  recordWearableReading,
  createMedicationReminder,
  markReminderTaken,
  requestPrescriptionRefill,
  markVaccineCompleted,
  triggerEmergencySOS,
  submitServiceReview,
} from '@/lib/patient-health-hub';

export type PortalFileResult = { url?: string; error?: string };

export async function createPortalAttachmentUrl(attachmentId: string): Promise<PortalFileResult> {
  if (!/^[0-9a-f-]{36}$/i.test(attachmentId)) return { error: 'الملف غير متاح.' };
  const supabase = await createClient();
  const { data: path, error: accessError } = await supabase.rpc('get_my_patient_attachment_path', {
    p_attachment_id: attachmentId,
  });
  if (accessError || typeof path !== 'string') return { error: 'الملف غير متاح لهذا الحساب.' };

  const { data, error } = await supabase.storage
    .from('private-clinical')
    .createSignedUrl(path, 120);
  if (error || !data?.signedUrl) return { error: 'تعذّر إنشاء رابط آمن. حاول مرة أخرى.' };
  return { url: data.signedUrl };
}

export async function trackAdClickAction(campaignId: string): Promise<void> {
  if (!campaignId) return;
  await recordAdEvent(campaignId, 'click');
}

export async function logWearableAction(formData: FormData) {
  const deviceSource = String(formData.get('device_source') ?? 'Apple Watch');
  const hr = Number(formData.get('heart_rate') ?? 0) || null;
  const sys = Number(formData.get('systolic_bp') ?? 0) || null;
  const dia = Number(formData.get('diastolic_bp') ?? 0) || null;
  const glu = Number(formData.get('blood_glucose') ?? 0) || null;
  const spo2 = Number(formData.get('spo2') ?? 0) || null;
  const notes = String(formData.get('notes') ?? '').trim();

  await recordWearableReading({
    deviceSource,
    heartRate: hr,
    systolicBp: sys,
    diastolicBp: dia,
    bloodGlucose: glu,
    spo2,
    notes,
  });

  revalidatePath('/portal');
}

export async function addReminderAction(formData: FormData) {
  const medicationName = String(formData.get('medication_name') ?? '').trim();
  const dosageText = String(formData.get('dosage_text') ?? '').trim();
  const scheduleTime = String(formData.get('schedule_time') ?? '09:00');
  if (!medicationName) return;

  await createMedicationReminder({
    medicationName,
    dosageText: dosageText || 'جرعة واحدة',
    scheduleTime,
  });
  revalidatePath('/portal');
}

export async function takeReminderAction(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  await markReminderTaken(id);
  revalidatePath('/portal');
}

export async function requestRefillAction(formData: FormData) {
  const pharmacyClinicId = String(formData.get('pharmacy_clinic_id') ?? '');
  const pharmacyName = String(formData.get('pharmacy_name') ?? '');
  const medicationName = String(formData.get('medication_name') ?? '').trim();
  const deliveryAddress = String(formData.get('delivery_address') ?? '').trim();
  if (!pharmacyClinicId || !medicationName) return;

  await requestPrescriptionRefill({
    pharmacyClinicId,
    pharmacyName,
    medicationName,
    deliveryAddress: deliveryAddress || 'العنوان المسجل بالملف',
  });
  revalidatePath('/portal');
}

export async function completeVaccineAction(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  const weightKg = Number(formData.get('weight_kg') ?? 0) || undefined;
  if (!id) return;
  await markVaccineCompleted(id, weightKg);
  revalidatePath('/portal');
}

export async function triggerSosAction(formData: FormData) {
  const locationLabel = String(formData.get('location_label') ?? 'الموقع الحالي').trim();
  await triggerEmergencySOS(locationLabel);
  revalidatePath('/portal');
}

export async function submitReviewAction(formData: FormData) {
  const targetClinicId = String(formData.get('target_clinic_id') ?? '');
  const targetName = String(formData.get('target_name') ?? '');
  const rating = Number(formData.get('rating') ?? 5);
  const commentAr = String(formData.get('comment_ar') ?? '').trim();
  const serviceType = String(formData.get('service_type') ?? 'clinic');
  if (!targetClinicId || !commentAr) return;

  await submitServiceReview({
    targetClinicId,
    targetName,
    rating,
    commentAr,
    serviceType,
  });
  revalidatePath('/portal');
}
