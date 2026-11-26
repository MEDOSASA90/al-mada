'use server';

import { revalidatePath } from 'next/cache';
import { requireWorkspaceAccess } from '@/lib/session';
import {
  createB2BSupplyOrder,
  createCareReferral,
  updateCareReferralStatus,
  upsertOwnProviderProfile,
  createMedicalOffer,
  createAdCampaign,
  type CareReferral,
} from '@/lib/ecosystem';

export async function placeB2BOrderAction(formData: FormData) {
  await requireWorkspaceAccess('/network');

  const catalogItemId = String(formData.get('catalog_item_id') ?? '');
  const quantity = Number(formData.get('quantity') ?? 1);
  const deliveryAddress = String(formData.get('delivery_address') ?? '').trim();
  const notes = String(formData.get('notes') ?? '').trim();

  if (!catalogItemId || quantity <= 0) return;

  await createB2BSupplyOrder({
    catalogItemId,
    quantity,
    deliveryAddress: deliveryAddress || 'الفرع الرئيسي',
    notes,
  });

  revalidatePath('/network');
  revalidatePath('/supplies');
}

export async function createReferralAction(formData: FormData) {
  await requireWorkspaceAccess('/network');

  const targetClinicId = String(formData.get('target_clinic_id') ?? '');
  const targetName = String(formData.get('target_name') ?? '');
  const patientName = String(formData.get('patient_name') ?? '').trim();
  const referralType = String(formData.get('referral_type') ?? 'lab') as CareReferral['referral_type'];
  const titleAr = String(formData.get('title_ar') ?? '').trim();
  const clinicalNotes = String(formData.get('clinical_notes') ?? '').trim();

  if (!targetClinicId || !patientName || !titleAr) return;

  await createCareReferral({
    targetClinicId,
    targetName,
    patientName,
    referralType,
    titleAr,
    clinicalNotes,
  });

  revalidatePath('/network');
  revalidatePath('/lab');
  revalidatePath('/radiology');
  revalidatePath('/pharmacy');
}

export async function updateReferralStatusAction(formData: FormData) {
  await requireWorkspaceAccess('/network');

  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? 'completed') as CareReferral['status'];
  const resultSummary = String(formData.get('result_summary') ?? '').trim();

  if (!id) return;
  await updateCareReferralStatus(id, status, resultSummary || undefined);
  revalidatePath('/network');
}

export async function saveProviderProfileAction(formData: FormData) {
  await requireWorkspaceAccess('/network');

  const displayName = String(formData.get('display_name') ?? '').trim();
  const isIndependentPractitioner = formData.get('is_independent_practitioner') === 'on';
  const specialtyAr = String(formData.get('specialty_ar') ?? '').trim();
  const qualificationsAr = String(formData.get('qualifications_ar') ?? '').trim();
  const bioAr = String(formData.get('bio_ar') ?? '').trim();
  const addressAr = String(formData.get('address_ar') ?? '').trim();
  const city = String(formData.get('city') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const whatsapp = String(formData.get('whatsapp') ?? '').trim();
  const feeRaw = Number(formData.get('consultation_fee_egp') ?? 0);
  const workingHours = String(formData.get('working_hours') ?? '').trim();

  if (!displayName) return;

  await upsertOwnProviderProfile({
    displayName,
    isIndependentPractitioner,
    specialtyAr,
    qualificationsAr,
    bioAr,
    addressAr,
    city,
    phone,
    whatsapp,
    consultationFeeEgp: feeRaw > 0 ? feeRaw : null,
    workingHours,
  });

  revalidatePath('/network');
  revalidatePath('/portal');
}

export async function publishOfferAction(formData: FormData) {
  await requireWorkspaceAccess('/network');

  const titleAr = String(formData.get('title_ar') ?? '').trim();
  const descriptionAr = String(formData.get('description_ar') ?? '').trim();
  const badgeAr = String(formData.get('badge_ar') ?? 'عرض خاص').trim();
  const originalPriceEgp = Number(formData.get('original_price_egp') ?? 0);
  const discountedPriceEgp = Number(formData.get('discounted_price_egp') ?? 0);
  const validUntil = String(formData.get('valid_until') ?? '2026-12-31');

  if (!titleAr) return;

  await createMedicalOffer({
    titleAr,
    descriptionAr,
    badgeAr,
    originalPriceEgp,
    discountedPriceEgp,
    validUntil,
  });

  revalidatePath('/network');
  revalidatePath('/portal');
}

export async function createAdCampaignAction(formData: FormData) {
  await requireWorkspaceAccess('/network');

  const titleAr = String(formData.get('title_ar') ?? '').trim();
  const subtitleAr = String(formData.get('subtitle_ar') ?? '').trim();
  const targetAudience = String(formData.get('target_audience') ?? 'patient') as 'patient' | 'doctor' | 'clinic_owner' | 'all';
  const callToActionAr = String(formData.get('call_to_action_ar') ?? 'اعرف المزيد').trim();
  const budgetEgp = Number(formData.get('budget_egp') ?? 1000);
  const disclaimerAr = String(formData.get('disclaimer_ar') ?? '').trim();

  if (!titleAr || !subtitleAr) return;

  await createAdCampaign({
    titleAr,
    subtitleAr,
    targetAudience,
    callToActionAr,
    budgetEgp: Number.isFinite(budgetEgp) ? budgetEgp : 1000,
    disclaimerAr,
  });

  revalidatePath('/network');
  revalidatePath('/portal');
}
