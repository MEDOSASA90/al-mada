import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/session';
import {
  listWearableReadings,
  recordWearableReading,
  evaluatePatientRiskTrends,
  listMedicationReminders,
  listRefillRequests,
  listPediatricVaccinations,
  listEmergencySOSEvents,
  listServiceReviews,
} from '@/lib/patient-health-hub';
import { listInsurancePolicies, listTelemedicineSessions } from '@/lib/operations-extended';

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [
    wearables,
    reminders,
    refills,
    vaccinations,
    sosEvents,
    reviews,
    insurancePolicies,
    telemedicineSessions,
  ] = await Promise.all([
    listWearableReadings(),
    listMedicationReminders(),
    listRefillRequests(),
    listPediatricVaccinations(),
    listEmergencySOSEvents(),
    listServiceReviews(),
    listInsurancePolicies(),
    listTelemedicineSessions(),
  ]);

  const riskAssessment = evaluatePatientRiskTrends(wearables);

  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    user: { id: session.user.id, email: session.user.email, role: session.membership.role },
    wearables,
    riskAssessment,
    reminders,
    refills,
    vaccinations,
    sosEvents,
    reviews,
    insurancePolicies,
    telemedicineSessions,
  });
}

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    deviceSource?: string;
    heartRate?: number;
    systolicBp?: number;
    diastolicBp?: number;
    bloodGlucose?: number;
    spo2?: number;
    stepsCount?: number;
    notes?: string;
  };

  const reading = await recordWearableReading({
    deviceSource: body.deviceSource || 'Mobile Health App',
    heartRate: body.heartRate ?? null,
    systolicBp: body.systolicBp ?? null,
    diastolicBp: body.diastolicBp ?? null,
    bloodGlucose: body.bloodGlucose ?? null,
    spo2: body.spo2 ?? null,
    stepsCount: body.stepsCount ?? null,
    notes: body.notes,
  });

  const wearables = await listWearableReadings();
  const riskAssessment = evaluatePatientRiskTrends(wearables);

  return NextResponse.json({ reading, riskAssessment }, { status: 201 });
}
