/**
 * Al-Mada Patient Health Hub Engine
 *
 * Powers:
 * 1. Smartwatch & Biometric Device Sync (Heart Rate, BP, Glucose, SpO2, Steps)
 * 2. Predictive Health AI Risk Trend Analyzer (Early alerts for doctor & patient)
 * 3. Medication Reminders & One-Tap Prescription Refills
 * 4. Pediatric Vaccination & Growth Tracker (Egyptian MOH Schedule)
 * 5. Emergency SOS & Instant Safety Card Token
 * 6. Patient Service Ratings & Feedback
 */

import { createClient } from '@/lib/supabase/server';
import { getCurrentSession, isDemoSession } from '@/lib/session';
import { EGYPTIAN_MOH_VACCINATIONS } from '@/lib/specialty-packs';

export type WearableReading = {
  id: string;
  device_source: string;
  heart_rate: number | null;
  systolic_bp: number | null;
  diastolic_bp: number | null;
  blood_glucose: number | null;
  spo2: number | null;
  temperature_c: number | null;
  steps_count: number | null;
  is_critical: boolean;
  notes: string;
  recorded_at: string;
};

export type PredictiveRiskAssessment = {
  riskLevel: 'low' | 'moderate' | 'high';
  riskScore: number;
  headlineAr: string;
  warnings: string[];
  recommendations: string[];
};

export type MedicationReminder = {
  id: string;
  medication_name: string;
  dosage_text: string;
  schedule_time: string;
  frequency_ar: string;
  is_active: boolean;
  last_taken_at: string | null;
};

export type RefillRequest = {
  id: string;
  pharmacy_clinic_id: string;
  pharmacy_name: string;
  medication_name: string;
  delivery_address: string;
  status: 'pending' | 'confirmed' | 'out_for_delivery' | 'completed' | 'cancelled';
  created_at: string;
};

export type PediatricVaccinationRecord = {
  id: string;
  child_name: string;
  age_milestone: string;
  vaccine_name: string;
  route: string;
  status: 'upcoming' | 'completed' | 'overdue';
  administered_at: string | null;
  weight_kg: number | null;
};

export type EmergencySOSEvent = {
  id: string;
  emergency_token: string;
  location_label: string;
  status: 'active' | 'resolved';
  triggered_at: string;
};

export type ServiceReview = {
  id: string;
  target_clinic_id: string;
  target_name: string;
  rating: number;
  comment_ar: string;
  service_type: string;
  created_at: string;
};

// -----------------------------------------------------------------------------
// Synthetic / Demo State
// -----------------------------------------------------------------------------

const demoWearables: WearableReading[] = [
  {
    id: 'wear-1',
    device_source: 'Apple Watch Series 9',
    heart_rate: 78,
    systolic_bp: 128,
    diastolic_bp: 82,
    blood_glucose: 138,
    spo2: 98,
    temperature_c: 36.8,
    steps_count: 6420,
    is_critical: false,
    notes: 'قراءة صباحية منتظمة عبر الساعة الذكية',
    recorded_at: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    id: 'wear-2',
    device_source: 'جهاز قياس سكر منزلي بلوتوث (Accu-Chek)',
    heart_rate: 84,
    systolic_bp: 142,
    diastolic_bp: 91,
    blood_glucose: 196,
    spo2: 97,
    temperature_c: 36.9,
    steps_count: 4100,
    is_critical: false,
    notes: 'ارتفاع طفيف بعد الغداء — يوصى بالالتزام بالجرعة',
    recorded_at: new Date(Date.now() - 3600000 * 26).toISOString(),
  },
];

const demoReminders: MedicationReminder[] = [
  {
    id: 'rem-1',
    medication_name: 'Glucophage 1000mg XR',
    dosage_text: 'قرص واحد بعد العشاء',
    schedule_time: '21:00',
    frequency_ar: 'يومياً',
    is_active: true,
    last_taken_at: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'rem-2',
    medication_name: 'Concor 5mg',
    dosage_text: 'قرص واحد صباحاً قبل الإفطار',
    schedule_time: '08:30',
    frequency_ar: 'يومياً',
    is_active: true,
    last_taken_at: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
];

const demoRefills: RefillRequest[] = [
  {
    id: 'refill-1',
    pharmacy_clinic_id: 'org-pharm-3',
    pharmacy_name: 'صيدلية العزبي الشريك — مصر الجديدة',
    medication_name: 'Glucophage 1000mg XR + Concor 5mg',
    delivery_address: 'شارع النزهة، مصر الجديدة',
    status: 'confirmed',
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
];

const demoVaccinations: PediatricVaccinationRecord[] = EGYPTIAN_MOH_VACCINATIONS.slice(0, 5).map((v, idx) => ({
  id: `vac-${idx + 1}`,
  child_name: 'عمر محمد إبراهيم',
  age_milestone: v.ageMilestone,
  vaccine_name: v.vaccines.join(' + '),
  route: v.route,
  status: idx < 2 ? 'completed' : 'upcoming',
  administered_at: idx < 2 ? '2026-08-15' : null,
  weight_kg: idx < 2 ? 5.8 : null,
}));

const demoSosEvents: EmergencySOSEvent[] = [];

const demoReviews: ServiceReview[] = [
  {
    id: 'rev-1',
    target_clinic_id: 'org-doc-ind-1',
    target_name: 'د. أحمد مصطفى شريف (عيادة فردية مستقلة)',
    rating: 5,
    comment_ar: 'تشخيص دقيق جداً وشرح وافي للحالة مع متابعة ممتازة عبر البوابة.',
    service_type: 'clinic',
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'rev-2',
    target_clinic_id: 'org-lab-1',
    target_name: 'معمل المدى للتحاليل الطبية',
    rating: 5,
    comment_ar: 'السحب المنزلي وصل في الموعد والنتيجة ظهرت بباركود على التطبيق.',
    service_type: 'lab',
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
];

// -----------------------------------------------------------------------------
// Wearables & Predictive AI
// -----------------------------------------------------------------------------

export function isReadingCritical(r: {
  heart_rate?: number | null;
  systolic_bp?: number | null;
  diastolic_bp?: number | null;
  blood_glucose?: number | null;
  spo2?: number | null;
}): boolean {
  if (r.heart_rate && (r.heart_rate >= 130 || r.heart_rate <= 45)) return true;
  if (r.systolic_bp && (r.systolic_bp >= 180 || r.systolic_bp <= 85)) return true;
  if (r.diastolic_bp && r.diastolic_bp >= 110) return true;
  if (r.blood_glucose && (r.blood_glucose >= 300 || r.blood_glucose <= 60)) return true;
  if (r.spo2 && r.spo2 < 92) return true;
  return false;
}

export async function listWearableReadings(): Promise<WearableReading[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('wearable_readings')
        .select('*')
        .order('recorded_at', { ascending: false })
        .limit(30);
      if (data && data.length > 0) return data as WearableReading[];
    } catch {
      // Fallback
    }
  }
  return [...demoWearables];
}

export async function recordWearableReading(input: {
  deviceSource: string;
  heartRate?: number | null;
  systolicBp?: number | null;
  diastolicBp?: number | null;
  bloodGlucose?: number | null;
  spo2?: number | null;
  stepsCount?: number | null;
  notes?: string;
}): Promise<WearableReading> {
  const critical = isReadingCritical({
    heart_rate: input.heartRate,
    systolic_bp: input.systolicBp,
    diastolic_bp: input.diastolicBp,
    blood_glucose: input.bloodGlucose,
    spo2: input.spo2,
  });

  if (!(await isDemoSession())) {
    const session = await getCurrentSession();
    if (!session) throw new Error('يرجى تسجيل الدخول أولاً.');
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('wearable_readings')
      .insert({
        user_id: session.user.id,
        device_source: input.deviceSource || 'smartwatch',
        heart_rate: input.heartRate ?? null,
        systolic_bp: input.systolicBp ?? null,
        diastolic_bp: input.diastolicBp ?? null,
        blood_glucose: input.bloodGlucose ?? null,
        spo2: input.spo2 ?? null,
        steps_count: input.stepsCount ?? null,
        is_critical: critical,
        notes: input.notes || '',
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as WearableReading;
  }

  const record: WearableReading = {
    id: `wear-${Date.now()}`,
    device_source: input.deviceSource || 'ساعة ذكية',
    heart_rate: input.heartRate ?? null,
    systolic_bp: input.systolicBp ?? null,
    diastolic_bp: input.diastolicBp ?? null,
    blood_glucose: input.bloodGlucose ?? null,
    spo2: input.spo2 ?? null,
    temperature_c: null,
    steps_count: input.stepsCount ?? null,
    is_critical: critical,
    notes: input.notes || (critical ? '⚠️ تنبيه: قراءة حيوية خارج النطاق الآمن' : 'قراءة متزامنة من الجهاز'),
    recorded_at: new Date().toISOString(),
  };
  demoWearables.unshift(record);
  return record;
}

export function evaluatePatientRiskTrends(readings: WearableReading[]): PredictiveRiskAssessment {
  const warnings: string[] = [];
  const recommendations: string[] = [];
  let riskScore = 15;

  const latest = readings[0];
  if (!latest) {
    return {
      riskLevel: 'low',
      riskScore: 10,
      headlineAr: 'لا توجد قراءات حيوية مسجلة بعد — اربط ساعتك الذكية أو جهاز القياس للبدء.',
      warnings: [],
      recommendations: ['قم بمزامنة قراءات الضغط والسكر يومياً عبر البوابة أو تطبيق الموبايل.'],
    };
  }

  if (latest.is_critical) {
    riskScore += 55;
    warnings.push('تم رصد قراءة حيوية حرجة في آخر قياس تستدعي متابعة طبية فورية.');
  }
  if (latest.systolic_bp && latest.systolic_bp >= 140) {
    riskScore += 20;
    warnings.push(`ارتفاع ضغط الدم الانقباضي (${latest.systolic_bp}/${latest.diastolic_bp ?? '--'}).`);
    recommendations.push('قياس الضغط مرة أخرى بعد ١٥ دقيقة راحة ومراجعة طبيب الباطنة.');
  }
  if (latest.blood_glucose && latest.blood_glucose >= 180) {
    riskScore += 20;
    warnings.push(`ارتفاع سكر الدم (${latest.blood_glucose} mg/dL).`);
    recommendations.push('الالتزام بمواعيد الجرعات وإجراء تحليل HbA1c عبر أقرب معمل.');
  }
  if (latest.spo2 && latest.spo2 < 94) {
    riskScore += 30;
    warnings.push(`انخفاض نسبة تشبع الأكسجين (${latest.spo2}%).`);
    recommendations.push('التواصل الفوري مع الطبيب أو الطوارئ في حال وجود ضيق تنفس.');
  }

  if (warnings.length === 0) {
    recommendations.push('استمر على معدل النشاط الحالي والالتزام بالجرعات الموصوفة.');
  }

  const clampedScore = Math.min(100, riskScore);
  const riskLevel: PredictiveRiskAssessment['riskLevel'] =
    clampedScore >= 65 ? 'high' : clampedScore >= 35 ? 'moderate' : 'low';

  const headlineAr =
    riskLevel === 'high'
      ? 'تنبيه ذكي مبكر: مؤشرات خطورة مرتفعة تتطلب تواصل مع الطبيب المعالج'
      : riskLevel === 'moderate'
      ? 'مؤشرات متابعة متوسطة: ينصح بضبط الجرعات والمراقبة اليومية'
      : 'مؤشراتك الحيوية مستقرة وضمن النطاق الآمن';

  return { riskLevel, riskScore: clampedScore, headlineAr, warnings, recommendations };
}

// -----------------------------------------------------------------------------
// Reminders & Refills
// -----------------------------------------------------------------------------

export async function listMedicationReminders(): Promise<MedicationReminder[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('medication_reminders')
        .select('*')
        .order('schedule_time', { ascending: true });
      if (data && data.length > 0) return data as MedicationReminder[];
    } catch {
      // Fallback
    }
  }
  return [...demoReminders];
}

export async function createMedicationReminder(input: {
  medicationName: string;
  dosageText: string;
  scheduleTime: string;
  frequencyAr?: string;
}): Promise<MedicationReminder> {
  if (!(await isDemoSession())) {
    const session = await getCurrentSession();
    if (!session) throw new Error('يرجى تسجيل الدخول.');
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('medication_reminders')
      .insert({
        user_id: session.user.id,
        medication_name: input.medicationName,
        dosage_text: input.dosageText,
        schedule_time: input.scheduleTime,
        frequency_ar: input.frequencyAr || 'يومياً',
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as MedicationReminder;
  }

  const item: MedicationReminder = {
    id: `rem-${Date.now()}`,
    medication_name: input.medicationName,
    dosage_text: input.dosageText,
    schedule_time: input.scheduleTime,
    frequency_ar: input.frequencyAr || 'يومياً',
    is_active: true,
    last_taken_at: null,
  };
  demoReminders.push(item);
  return item;
}

export async function markReminderTaken(id: string): Promise<void> {
  const now = new Date().toISOString();
  if (!(await isDemoSession())) {
    const supabase = await createClient();
    await supabase.from('medication_reminders').update({ last_taken_at: now }).eq('id', id);
    return;
  }
  const rem = demoReminders.find((r) => r.id === id);
  if (rem) rem.last_taken_at = now;
}

export async function listRefillRequests(): Promise<RefillRequest[]> {
  return [...demoRefills];
}

export async function requestPrescriptionRefill(input: {
  pharmacyClinicId: string;
  pharmacyName: string;
  medicationName: string;
  deliveryAddress: string;
}): Promise<RefillRequest> {
  if (!(await isDemoSession())) {
    const session = await getCurrentSession();
    if (session) {
      const supabase = await createClient();
      await supabase.from('prescription_refill_requests').insert({
        patient_user_id: session.user.id,
        pharmacy_clinic_id: input.pharmacyClinicId,
        medication_name: input.medicationName,
        delivery_address: input.deliveryAddress,
      });
    }
  }

  const req: RefillRequest = {
    id: `refill-${Date.now()}`,
    pharmacy_clinic_id: input.pharmacyClinicId,
    pharmacy_name: input.pharmacyName,
    medication_name: input.medicationName,
    delivery_address: input.deliveryAddress,
    status: 'pending',
    created_at: new Date().toISOString(),
  };
  demoRefills.unshift(req);
  return req;
}

// -----------------------------------------------------------------------------
// Pediatric Vaccinations
// -----------------------------------------------------------------------------

export async function listPediatricVaccinations(): Promise<PediatricVaccinationRecord[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.from('pediatric_vaccination_records').select('*');
      if (data && data.length > 0) {
        return data as PediatricVaccinationRecord[];
      }
    } catch {
      // Fallback
    }
  }
  return [...demoVaccinations];
}

export async function markVaccineCompleted(id: string, weightKg?: number): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  if (!(await isDemoSession())) {
    const supabase = await createClient();
    await supabase
      .from('pediatric_vaccination_records')
      .update({ status: 'completed', administered_at: today, ...(weightKg ? { weight_kg: weightKg } : {}) })
      .eq('id', id);
    return;
  }
  const rec = demoVaccinations.find((v) => v.id === id);
  if (rec) {
    rec.status = 'completed';
    rec.administered_at = today;
    if (weightKg) rec.weight_kg = weightKg;
  }
}

// -----------------------------------------------------------------------------
// Emergency SOS & Reviews
// -----------------------------------------------------------------------------

export async function triggerEmergencySOS(locationLabel: string): Promise<EmergencySOSEvent> {
  const token = `SOS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const ev: EmergencySOSEvent = {
    id: `sos-${Date.now()}`,
    emergency_token: token,
    location_label: locationLabel || 'الموقع الحالي للمريض',
    status: 'active',
    triggered_at: new Date().toISOString(),
  };

  if (!(await isDemoSession())) {
    const session = await getCurrentSession();
    if (session) {
      const supabase = await createClient();
      await supabase.from('emergency_sos_events').insert({
        user_id: session.user.id,
        emergency_token: token,
        location_label: ev.location_label,
        status: 'active',
      });
    }
  }

  demoSosEvents.unshift(ev);
  return ev;
}

export async function listEmergencySOSEvents(): Promise<EmergencySOSEvent[]> {
  return [...demoSosEvents];
}

export async function listServiceReviews(): Promise<ServiceReview[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.from('service_reviews').select('*').order('created_at', { ascending: false });
      if (data && data.length > 0) return data as ServiceReview[];
    } catch {
      // Fallback
    }
  }
  return [...demoReviews];
}

export async function submitServiceReview(input: {
  targetClinicId: string;
  targetName: string;
  rating: number;
  commentAr: string;
  serviceType: string;
}): Promise<ServiceReview> {
  const safeRating = Math.min(5, Math.max(1, Math.round(input.rating)));

  if (!(await isDemoSession())) {
    const session = await getCurrentSession();
    if (session) {
      const supabase = await createClient();
      await supabase.from('service_reviews').insert({
        patient_user_id: session.user.id,
        target_clinic_id: input.targetClinicId,
        rating: safeRating,
        comment_ar: input.commentAr,
        service_type: input.serviceType,
      });
    }
  }

  const rev: ServiceReview = {
    id: `rev-${Date.now()}`,
    target_clinic_id: input.targetClinicId,
    target_name: input.targetName,
    rating: safeRating,
    comment_ar: input.commentAr,
    service_type: input.serviceType,
    created_at: new Date().toISOString(),
  };
  demoReviews.unshift(rev);
  return rev;
}
