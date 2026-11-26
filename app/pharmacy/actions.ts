'use server';

import { revalidatePath } from 'next/cache';
import { requireWorkspaceAccess } from '@/lib/session';
import { createPharmacyDispense } from '@/lib/ecosystem';
import { upsertPharmacyStockItem } from '@/lib/geo-finder';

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

export async function addPharmacyStockAction(formData: FormData) {
  await requireWorkspaceAccess('/pharmacy');

  const drugName = String(formData.get('drug_name') ?? '').trim();
  const genericName = String(formData.get('generic_name') ?? '').trim();
  const quantityOnHand = Number(formData.get('quantity_on_hand') ?? 0);
  const unitPriceEgp = Number(formData.get('unit_price_egp') ?? 0);
  const expiryDate = String(formData.get('expiry_date') ?? '2027-12-31');
  const batchNumber = String(formData.get('batch_number') ?? '').trim();

  if (!drugName) return;

  await upsertPharmacyStockItem({
    drugName,
    genericName,
    quantityOnHand: Math.max(0, quantityOnHand),
    unitPriceEgp: Math.max(0, unitPriceEgp),
    expiryDate,
    batchNumber,
  });

  revalidatePath('/pharmacy');
  revalidatePath('/portal');
}
