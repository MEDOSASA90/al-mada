'use server';

import { revalidatePath } from 'next/cache';
import { requireWorkspaceAccess } from '@/lib/session';
import { createPharmacyDispense } from '@/lib/ecosystem';

export async function createPharmacyDispenseAction(formData: FormData) {
  await requireWorkspaceAccess('/pharmacy');

  const patientName = String(formData.get('patient_name') ?? '').trim();
  const patientPhone = String(formData.get('patient_phone') ?? '').trim();
  const prescriberName = String(formData.get('prescriber_name') ?? '').trim();
  const itemsSummary = String(formData.get('items_summary') ?? '').trim();
  const totalEgp = Number(formData.get('total_egp') ?? 0);
  const paymentMethod = String(formData.get('payment_method') ?? 'cash');

  if (!patientName || !itemsSummary) return;

  await createPharmacyDispense({
    patientName,
    patientPhone,
    prescriberName,
    itemsSummary,
    totalEgp: Number.isFinite(totalEgp) ? totalEgp : 0,
    paymentMethod,
  });

  revalidatePath('/pharmacy');
}
