'use server';

import { revalidatePath } from 'next/cache';
import { requireWorkspaceAccess } from '@/lib/session';
import { createRadiologyOrder, updateRadiologyOrderStatus, type RadiologyOrder } from '@/lib/ecosystem';

export async function createRadiologyOrderAction(formData: FormData) {
  await requireWorkspaceAccess('/radiology');

  const patientName = String(formData.get('patient_name') ?? '').trim();
  const patientPhone = String(formData.get('patient_phone') ?? '').trim();
  const modality = String(formData.get('modality') ?? 'xray') as RadiologyOrder['modality'];
  const studyNameAr = String(formData.get('study_name_ar') ?? '').trim();
  const referringDoctor = String(formData.get('referring_doctor') ?? '').trim();
  const priceEgp = Number(formData.get('price_egp') ?? 0);

  if (!patientName || !studyNameAr) return;

  await createRadiologyOrder({
    patientName,
    patientPhone,
    modality,
    studyNameAr,
    referringDoctor,
    priceEgp: Number.isFinite(priceEgp) ? priceEgp : 0,
  });

  revalidatePath('/radiology');
}

export async function updateRadiologyOrderAction(formData: FormData) {
  await requireWorkspaceAccess('/radiology');

  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? 'reported') as RadiologyOrder['status'];
  const report = String(formData.get('radiologist_report') ?? '').trim();

  if (!id) return;
  await updateRadiologyOrderStatus(id, status, report || undefined);
  revalidatePath('/radiology');
}
