import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/session';
import {
  findNearestPharmaciesForPrescription,
  findNearestDiagnosticCenters,
} from '@/lib/geo-finder';

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    medications?: string[];
    labTests?: string[];
    radiologyTests?: string[];
    lat?: number;
    lng?: number;
  };

  const lat = typeof body.lat === 'number' ? body.lat : 30.0561;
  const lng = typeof body.lng === 'number' ? body.lng : 31.3301;
  const medications = Array.isArray(body.medications) ? body.medications : [];
  const labTests = Array.isArray(body.labTests) ? body.labTests : [];
  const radiologyTests = Array.isArray(body.radiologyTests) ? body.radiologyTests : [];

  const [pharmacies, labs, radiology] = await Promise.all([
    findNearestPharmaciesForPrescription(medications, lat, lng),
    Promise.resolve(findNearestDiagnosticCenters('lab', labTests, lat, lng)),
    Promise.resolve(findNearestDiagnosticCenters('radiology', radiologyTests, lat, lng)),
  ]);

  return NextResponse.json({
    coordinates: { lat, lng },
    pharmacies,
    labs,
    radiology,
  });
}
