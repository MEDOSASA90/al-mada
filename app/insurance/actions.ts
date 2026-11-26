'use server';

import { revalidatePath } from 'next/cache';
import { requireWorkspaceAccess } from '@/lib/session';
import {
  addInsurancePolicy,
  submitInsuranceClaim,
  updateInsuranceClaimStatus,
  type InsuranceClaim,
} from '@/lib/operations-extended';

export async function addInsurancePolicyAction(formData: FormData) {
  await requireWorkspaceAccess('/insurance');

  const patientName = String(formData.get('patient_name') ?? '').trim();
  const providerName = String(formData.get('provider_name') ?? '').trim();
  const policyNumber = String(formData.get('policy_number') ?? '').trim();
  const coveragePercent = Number(formData.get('coverage_percent') ?? 80);
  const validUntil = String(formData.get('valid_until') ?? '2027-12-31');

  if (!patientName || !providerName || !policyNumber) return;

  await addInsurancePolicy({
    patientName,
    providerName,
    policyNumber,
    coveragePercent,
    validUntil,
  });

  revalidatePath('/insurance');
}

export async function submitInsuranceClaimAction(formData: FormData) {
  await requireWorkspaceAccess('/insurance');

  const patientName = String(formData.get('patient_name') ?? '').trim();
  const insuranceCompany = String(formData.get('insurance_company') ?? '').trim();
  const policyNumber = String(formData.get('policy_number') ?? '').trim();
  const serviceType = String(formData.get('service_type') ?? 'consultation') as InsuranceClaim['service_type'];
  const billedAmountEgp = Number(formData.get('billed_amount_egp') ?? 0);
  const coveragePercent = Number(formData.get('coverage_percent') ?? 80);
  const notes = String(formData.get('notes') ?? '').trim();

  if (!patientName || !insuranceCompany || !policyNumber || billedAmountEgp <= 0) return;

  await submitInsuranceClaim({
    patientName,
    insuranceCompany,
    policyNumber,
    serviceType,
    billedAmountEgp,
    coveragePercent,
    notes,
  });

  revalidatePath('/insurance');
}

export async function updateClaimStatusAction(formData: FormData) {
  await requireWorkspaceAccess('/insurance');

  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? 'approved') as InsuranceClaim['status'];
  if (!id) return;

  await updateInsuranceClaimStatus(id, status);
  revalidatePath('/insurance');
}
