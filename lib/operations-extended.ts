/**
 * Al-Mada Extended Operations Engine
 *
 * Powers:
 * 1. Medical Insurance Policies & Electronic Claims (/insurance)
 * 2. Telemedicine Video Consultations (/telemedicine)
 * 3. Drug Expiry Alerts & Equipment Calibration / Maintenance Logs (/pharmacy, /lab/devices, /inventory)
 */

import { createClient } from '@/lib/supabase/server';
import { getCurrentSession, isDemoSession } from '@/lib/session';
import { listPharmacyStock } from '@/lib/geo-finder';

export type InsurancePolicy = {
  id: string;
  patient_name: string;
  provider_name: string;
  policy_number: string;
  coverage_percent: number;
  valid_until: string;
  is_active: boolean;
};

export type InsuranceClaim = {
  id: string;
  claim_number: string;
  patient_name: string;
  insurance_company: string;
  policy_number: string;
  service_type: 'consultation' | 'lab' | 'radiology' | 'pharmacy' | 'procedure';
  billed_amount_egp: number;
  covered_amount_egp: number;
  patient_copay_egp: number;
  status: 'submitted' | 'pre_approved' | 'approved' | 'rejected' | 'paid';
  notes: string;
  created_at: string;
};

export type TelemedicineSession = {
  id: string;
  clinic_id: string;
  patient_name: string;
  doctor_name: string;
  scheduled_at: string;
  meeting_room_id: string;
  fee_egp: number;
  status: 'scheduled' | 'live' | 'completed' | 'cancelled';
  clinical_summary: string;
};

export type EquipmentMaintenanceLog = {
  id: string;
  device_name: string;
  serial_number: string;
  maintenance_type: 'calibration' | 'preventive' | 'repair' | 'qc_check';
  performed_at: string;
  next_due_date: string;
  technician_name: string;
  status: 'passed' | 'needs_attention' | 'scheduled';
  notes: string;
};

export type ExpiryAlertItem = {
  id: string;
  name: string;
  batchNumber: string;
  expiryDate: string;
  daysRemaining: number;
  quantityOnHand: number;
  severity: 'expired' | 'critical_30d' | 'warning_90d' | 'ok';
};

// -----------------------------------------------------------------------------
// Synthetic / Demo State
// -----------------------------------------------------------------------------

const demoPolicies: InsurancePolicy[] = [
  {
    id: 'pol-1',
    patient_name: 'محمد إبراهيم حسن',
    provider_name: 'شركة AXA مصر للتأمين الطبي',
    policy_number: 'AXA-EG-994821',
    coverage_percent: 80,
    valid_until: '2027-06-30',
    is_active: true,
  },
  {
    id: 'pol-2',
    patient_name: 'سارة عبد الرحمن محمود',
    provider_name: 'متلايف للتأمين الصحي (MetLife)',
    policy_number: 'ML-EG-442190',
    coverage_percent: 90,
    valid_until: '2027-03-15',
    is_active: true,
  },
];

const demoClaims: InsuranceClaim[] = [
  {
    id: 'clm-1',
    claim_number: 'CLM-2026-801',
    patient_name: 'محمد إبراهيم حسن',
    insurance_company: 'شركة AXA مصر للتأمين الطبي',
    policy_number: 'AXA-EG-994821',
    service_type: 'lab',
    billed_amount_egp: 1100,
    covered_amount_egp: 880,
    patient_copay_egp: 220,
    status: 'approved',
    notes: 'موافقة آلية على باقة السكر التراكمي ووظائف الكلى',
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
];

const demoTelemedSessions: TelemedicineSession[] = [
  {
    id: 'tm-1',
    clinic_id: '00000000-0000-0000-0000-000000000001',
    patient_name: 'محمد إبراهيم حسن',
    doctor_name: 'د. أحمد مصطفى شريف',
    scheduled_at: new Date(Date.now() + 3600000 * 2).toISOString().slice(0, 16),
    meeting_room_id: 'ALMADA-VIDEO-7821',
    fee_egp: 300,
    status: 'scheduled',
    clinical_summary: 'متابعة قراءات السكر الأسبوعية من الساعة الذكية وتعديل الجرعة',
  },
];

const demoMaintenanceLogs: EquipmentMaintenanceLog[] = [
  {
    id: 'mnt-1',
    device_name: 'Sysmex XN-550 Hematology Analyzer',
    serial_number: 'SN-SYS-8892',
    maintenance_type: 'calibration',
    performed_at: '2026-11-10',
    next_due_date: '2026-12-10',
    technician_name: 'م. كريم طارق (مهندس صيانة طبية)',
    status: 'passed',
    notes: 'تمت المعايرة اليومية ومطابقة عينات الـ QC بنجاح 100%',
  },
  {
    id: 'mnt-2',
    device_name: 'Siemens Magnetom MRI 1.5T',
    serial_number: 'SN-SIE-4410',
    maintenance_type: 'preventive',
    performed_at: '2026-10-20',
    next_due_date: '2026-12-05',
    technician_name: 'م. شريف نبيل',
    status: 'needs_attention',
    notes: 'مطلوب فحص دوري لمستوى الهيليوم والتبريد خلال ١٠ أيام',
  },
];

// -----------------------------------------------------------------------------
// Insurance & Claims
// -----------------------------------------------------------------------------

export async function listInsurancePolicies(): Promise<InsurancePolicy[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.from('insurance_policies').select('*').order('created_at', { ascending: false });
      if (data && data.length > 0) return data as InsurancePolicy[];
    } catch {
      // Fallback
    }
  }
  return [...demoPolicies];
}

export async function addInsurancePolicy(input: {
  patientName: string;
  providerName: string;
  policyNumber: string;
  coveragePercent: number;
  validUntil: string;
}): Promise<InsurancePolicy> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول.');

  const cov = Math.min(100, Math.max(0, Math.round(input.coveragePercent)));

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('insurance_policies')
      .insert({
        user_id: session.membership.role === 'patient' ? session.user.id : null,
        clinic_id: session.membership.role !== 'patient' ? session.clinic.id : null,
        patient_name: input.patientName,
        provider_name: input.providerName,
        policy_number: input.policyNumber,
        coverage_percent: cov,
        valid_until: input.validUntil || null,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as InsurancePolicy;
  }

  const pol: InsurancePolicy = {
    id: `pol-${Date.now()}`,
    patient_name: input.patientName,
    provider_name: input.providerName,
    policy_number: input.policyNumber,
    coverage_percent: cov,
    valid_until: input.validUntil || '2027-12-31',
    is_active: true,
  };
  demoPolicies.unshift(pol);
  return pol;
}

export async function listInsuranceClaims(): Promise<InsuranceClaim[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.from('insurance_claims').select('*').order('created_at', { ascending: false });
      if (data && data.length > 0) return data as InsuranceClaim[];
    } catch {
      // Fallback
    }
  }
  return [...demoClaims];
}

export async function submitInsuranceClaim(input: {
  patientName: string;
  insuranceCompany: string;
  policyNumber: string;
  serviceType: InsuranceClaim['service_type'];
  billedAmountEgp: number;
  coveragePercent: number;
  notes?: string;
}): Promise<InsuranceClaim> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول.');

  const covRate = Math.min(100, Math.max(0, input.coveragePercent)) / 100;
  const coveredAmount = Math.round(input.billedAmountEgp * covRate * 100) / 100;
  const patientCopay = Math.round((input.billedAmountEgp - coveredAmount) * 100) / 100;
  const claimNumber = `CLM-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('insurance_claims')
      .insert({
        clinic_id: session.clinic.id,
        claim_number: claimNumber,
        patient_name: input.patientName,
        insurance_company: input.insuranceCompany,
        policy_number: input.policyNumber,
        service_type: input.serviceType,
        billed_amount_egp: input.billedAmountEgp,
        covered_amount_egp: coveredAmount,
        patient_copay_egp: patientCopay,
        status: 'submitted',
        notes: input.notes || null,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as InsuranceClaim;
  }

  const claim: InsuranceClaim = {
    id: `clm-${Date.now()}`,
    claim_number: claimNumber,
    patient_name: input.patientName,
    insurance_company: input.insuranceCompany,
    policy_number: input.policyNumber,
    service_type: input.serviceType,
    billed_amount_egp: input.billedAmountEgp,
    covered_amount_egp: coveredAmount,
    patient_copay_egp: patientCopay,
    status: 'submitted',
    notes: input.notes || '',
    created_at: new Date().toISOString(),
  };
  demoClaims.unshift(claim);
  return claim;
}

export async function updateInsuranceClaimStatus(
  id: string,
  status: InsuranceClaim['status']
): Promise<void> {
  if (!(await isDemoSession())) {
    const supabase = await createClient();
    await supabase.from('insurance_claims').update({ status }).eq('id', id);
    return;
  }
  const c = demoClaims.find((x) => x.id === id);
  if (c) c.status = status;
}

// -----------------------------------------------------------------------------
// Telemedicine Video Consultations
// -----------------------------------------------------------------------------

export async function listTelemedicineSessions(): Promise<TelemedicineSession[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.from('telemedicine_sessions').select('*').order('scheduled_at', { ascending: false });
      if (data && data.length > 0) return data as TelemedicineSession[];
    } catch {
      // Fallback
    }
  }
  return [...demoTelemedSessions];
}

export async function createTelemedicineSession(input: {
  patientName: string;
  doctorName: string;
  scheduledAt: string;
  feeEgp: number;
  clinicalSummary?: string;
}): Promise<TelemedicineSession> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول.');

  const roomId = `ALMADA-VIDEO-${Math.floor(1000 + Math.random() * 8999)}`;

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('telemedicine_sessions')
      .insert({
        clinic_id: session.clinic.id,
        patient_name: input.patientName,
        doctor_name: input.doctorName,
        scheduled_at: input.scheduledAt || new Date().toISOString(),
        meeting_room_id: roomId,
        fee_egp: input.feeEgp,
        status: 'scheduled',
        clinical_summary: input.clinicalSummary || null,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as TelemedicineSession;
  }

  const item: TelemedicineSession = {
    id: `tm-${Date.now()}`,
    clinic_id: session.clinic.id,
    patient_name: input.patientName,
    doctor_name: input.doctorName,
    scheduled_at: input.scheduledAt || new Date().toISOString().slice(0, 16),
    meeting_room_id: roomId,
    fee_egp: input.feeEgp,
    status: 'scheduled',
    clinical_summary: input.clinicalSummary || '',
  };
  demoTelemedSessions.unshift(item);
  return item;
}

export async function updateTelemedicineSessionStatus(
  id: string,
  status: TelemedicineSession['status'],
  summary?: string
): Promise<void> {
  if (!(await isDemoSession())) {
    const supabase = await createClient();
    await supabase
      .from('telemedicine_sessions')
      .update({ status, ...(summary ? { clinical_summary: summary } : {}) })
      .eq('id', id);
    return;
  }
  const item = demoTelemedSessions.find((s) => s.id === id);
  if (item) {
    item.status = status;
    if (summary !== undefined) item.clinical_summary = summary;
  }
}

// -----------------------------------------------------------------------------
// Expiry Alerts & Equipment Maintenance
// -----------------------------------------------------------------------------

export async function listExpiringInventoryAlerts(clinicId?: string): Promise<ExpiryAlertItem[]> {
  const stock = await listPharmacyStock(clinicId);
  const now = Date.now();

  return stock
    .map((item) => {
      const expTime = new Date(item.expiry_date).getTime();
      const daysRemaining = Number.isNaN(expTime) ? 365 : Math.ceil((expTime - now) / (1000 * 60 * 60 * 24));
      const severity: ExpiryAlertItem['severity'] =
        daysRemaining <= 0
          ? 'expired'
          : daysRemaining <= 45
          ? 'critical_30d'
          : daysRemaining <= 120
          ? 'warning_90d'
          : 'ok';

      return {
        id: item.id,
        name: item.drug_name,
        batchNumber: item.batch_number,
        expiryDate: item.expiry_date,
        daysRemaining,
        quantityOnHand: item.quantity_on_hand,
        severity,
      };
    })
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export async function listEquipmentMaintenance(): Promise<EquipmentMaintenanceLog[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.from('equipment_maintenance_logs').select('*').order('next_due_date', { ascending: true });
      if (data && data.length > 0) return data as EquipmentMaintenanceLog[];
    } catch {
      // Fallback
    }
  }
  return [...demoMaintenanceLogs];
}

export async function logEquipmentMaintenance(input: {
  deviceName: string;
  serialNumber: string;
  maintenanceType: EquipmentMaintenanceLog['maintenance_type'];
  nextDueDate: string;
  technicianName: string;
  status: EquipmentMaintenanceLog['status'];
  notes: string;
}): Promise<EquipmentMaintenanceLog> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول.');
  const today = new Date().toISOString().slice(0, 10);

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('equipment_maintenance_logs')
      .insert({
        clinic_id: session.clinic.id,
        device_name: input.deviceName,
        serial_number: input.serialNumber,
        maintenance_type: input.maintenanceType,
        performed_at: today,
        next_due_date: input.nextDueDate,
        technician_name: input.technicianName,
        status: input.status,
        notes: input.notes,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as EquipmentMaintenanceLog;
  }

  const log: EquipmentMaintenanceLog = {
    id: `mnt-${Date.now()}`,
    device_name: input.deviceName,
    serial_number: input.serialNumber,
    maintenance_type: input.maintenanceType,
    performed_at: today,
    next_due_date: input.nextDueDate,
    technician_name: input.technicianName,
    status: input.status,
    notes: input.notes,
  };
  demoMaintenanceLogs.unshift(log);
  return log;
}
