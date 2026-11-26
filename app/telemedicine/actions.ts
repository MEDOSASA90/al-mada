'use server';

import { revalidatePath } from 'next/cache';
import { requireWorkspaceAccess } from '@/lib/session';
import {
  createTelemedicineSession,
  updateTelemedicineSessionStatus,
  type TelemedicineSession,
} from '@/lib/operations-extended';

export async function createTelemedicineAction(formData: FormData) {
  await requireWorkspaceAccess('/telemedicine');

  const patientName = String(formData.get('patient_name') ?? '').trim();
  const doctorName = String(formData.get('doctor_name') ?? '').trim();
  const scheduledAt = String(formData.get('scheduled_at') ?? '').trim();
  const feeEgp = Number(formData.get('fee_egp') ?? 300);
  const clinicalSummary = String(formData.get('clinical_summary') ?? '').trim();

  if (!patientName || !doctorName) return;

  await createTelemedicineSession({
    patientName,
    doctorName,
    scheduledAt,
    feeEgp: Number.isFinite(feeEgp) ? feeEgp : 300,
    clinicalSummary,
  });

  revalidatePath('/telemedicine');
  revalidatePath('/portal');
}

export async function updateTelemedicineStatusAction(formData: FormData) {
  await requireWorkspaceAccess('/telemedicine');

  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? 'completed') as TelemedicineSession['status'];
  const summary = String(formData.get('clinical_summary') ?? '').trim();

  if (!id) return;
  await updateTelemedicineSessionStatus(id, status, summary || undefined);
  revalidatePath('/telemedicine');
  revalidatePath('/portal');
}
