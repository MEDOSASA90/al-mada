import manifest from '@/app/manifest';
import {
  findNearestPharmaciesForPrescription,
  findNearestDiagnosticCenters,
  upsertPharmacyStockItem,
  EGYPT_AREA_COORDS,
} from '@/lib/geo-finder';
import {
  recordWearableReading,
  listWearableReadings,
  evaluatePatientRiskTrends,
  createMedicationReminder,
  markReminderTaken,
  requestPrescriptionRefill,
  listPediatricVaccinations,
  markVaccineCompleted,
  triggerEmergencySOS,
  submitServiceReview,
} from '@/lib/patient-health-hub';
import {
  addInsurancePolicy,
  submitInsuranceClaim,
  updateInsuranceClaimStatus,
  listInsuranceClaims,
  createTelemedicineSession,
  updateTelemedicineSessionStatus,
  listTelemedicineSessions,
  listExpiringInventoryAlerts,
  logEquipmentMaintenance,
  listEquipmentMaintenance,
} from '@/lib/operations-extended';
import { canAccessRoute } from '@/lib/rbac';

describe('Comprehensive Healthcare Ecosystem (Geo-Stock, Wearables, Insurance, Telemedicine, Maintenance)', () => {
  test('1. Geo-Stock Pharmacy Finder flags out-of-stock nearest pharmacy and recommends nearest stocked alternative', async () => {
    const nasrCity = EGYPT_AREA_COORDS.find((a) => a.key === 'nasr_city')!;
    const res = await findNearestPharmaciesForPrescription(
      ['Glucophage 1000mg XR', 'Concor 5mg'],
      nasrCity.lat,
      nasrCity.lng
    );

    expect(res.closestPharmacy).not.toBeNull();
    expect(res.closestPharmacy?.pharmacy.clinic_id).toBe('org-pharm-2'); // Nasr City is physically closest
    expect(res.closestWasMissingDrugs).toBe(true); // Nasr City has qty 0 for Glucophage
    expect(res.closestPharmacy?.missingDrugs).toContain('Glucophage 1000mg XR');

    expect(res.recommendedAlternative).not.toBeNull();
    expect(res.recommendedAlternative?.allAvailable).toBe(true);
    expect(res.recommendedAlternative?.pharmacy.clinic_id).toBe('org-pharm-3'); // Heliopolis alternative has full stock
  });

  test('2. Nearest Diagnostic Labs and Radiology Centers rank by distance and capability', () => {
    const dokki = EGYPT_AREA_COORDS.find((a) => a.key === 'dokki')!;
    const labs = findNearestDiagnosticCenters('lab', ['HbA1c', 'CBC'], dokki.lat, dokki.lng);
    expect(labs.length).toBeGreaterThanOrEqual(2);
    expect(labs[0].clinic_id).toBe('org-lab-1'); // Dokki lab is closest to Dokki
    expect(labs[0].matchesAllRequested).toBe(true);

    const rads = findNearestDiagnosticCenters('radiology', ['MRI'], dokki.lat, dokki.lng);
    expect(rads[0].clinic_id).toBe('org-rad-1'); // Mohandessin MRI center
    expect(rads[0].matchesAllRequested).toBe(true);
  });

  test('3. Smartwatch & Wearable readings trigger Predictive Health AI alerts on critical thresholds', async () => {
    const criticalReading = await recordWearableReading({
      deviceSource: 'Apple Watch Ultra',
      heartRate: 138,
      systolicBp: 185,
      diastolicBp: 112,
      bloodGlucose: 315,
      spo2: 90,
    });

    expect(criticalReading.is_critical).toBe(true);
    const readings = await listWearableReadings();
    const assessment = evaluatePatientRiskTrends(readings);

    expect(assessment.riskLevel).toBe('high');
    expect(assessment.riskScore).toBeGreaterThanOrEqual(65);
    expect(assessment.warnings.length).toBeGreaterThanOrEqual(3);
  });

  test('4. Medication reminders, prescription refills, pediatric vaccinations, SOS & service reviews work end-to-end', async () => {
    const rem = await createMedicationReminder({
      medicationName: 'Vitamin D3 5000 IU',
      dosageText: 'كبسولة بعد الغداء',
      scheduleTime: '15:00',
    });
    await markReminderTaken(rem.id);

    const refill = await requestPrescriptionRefill({
      pharmacyClinicId: 'org-pharm-3',
      pharmacyName: 'صيدلية العزبي الشريك — مصر الجديدة',
      medicationName: 'Glucophage 1000mg XR',
      deliveryAddress: 'مدينة نصر',
    });
    expect(refill.status).toBe('pending');

    const vacs = await listPediatricVaccinations();
    const upcoming = vacs.find((v) => v.status === 'upcoming')!;
    await markVaccineCompleted(upcoming.id, 7.2);
    const updatedVacs = await listPediatricVaccinations();
    expect(updatedVacs.find((v) => v.id === upcoming.id)?.status).toBe('completed');

    const sos = await triggerEmergencySOS('شارع عباس العقاد');
    expect(sos.emergency_token).toMatch(/^SOS-/);

    const rev = await submitServiceReview({
      targetClinicId: 'org-lab-1',
      targetName: 'معمل المدى للتحاليل الطبية',
      rating: 5,
      commentAr: 'خدمة ممتازة وسريعة',
      serviceType: 'lab',
    });
    expect(rev.rating).toBe(5);
  });

  test('5. Medical Insurance Claims calculate coverage and patient copay accurately', async () => {
    const policy = await addInsurancePolicy({
      patientName: 'طارق كمال الشناوي',
      providerName: 'Bupa Egypt',
      policyNumber: 'BUPA-7712',
      coveragePercent: 85,
      validUntil: '2027-12-31',
    });
    expect(policy.coverage_percent).toBe(85);

    const claim = await submitInsuranceClaim({
      patientName: 'طارق كمال الشناوي',
      insuranceCompany: 'Bupa Egypt',
      policyNumber: 'BUPA-7712',
      serviceType: 'radiology',
      billedAmountEgp: 2000,
      coveragePercent: 85,
    });
    expect(claim.covered_amount_egp).toBe(1700);
    expect(claim.patient_copay_egp).toBe(300);

    await updateInsuranceClaimStatus(claim.id, 'approved');
    const claims = await listInsuranceClaims();
    expect(claims.find((c) => c.id === claim.id)?.status).toBe('approved');
  });

  test('6. Telemedicine, Expiry Alerts, Equipment Maintenance, PWA Manifest & RBAC work properly', async () => {
    const tm = await createTelemedicineSession({
      patientName: 'مريم السيد فؤاد',
      doctorName: 'د. سارة عادل إبراهيم',
      scheduledAt: '2026-11-27T18:00',
      feeEgp: 350,
    });
    await updateTelemedicineSessionStatus(tm.id, 'completed', 'حالة مستقرة');
    const sessions = await listTelemedicineSessions();
    expect(sessions.find((s) => s.id === tm.id)?.status).toBe('completed');

    await upsertPharmacyStockItem({
      drugName: 'Insulin Glargine Pen',
      genericName: 'Insulin Glargine',
      quantityOnHand: 10,
      unitPriceEgp: 620,
      expiryDate: '2026-12-10',
      batchNumber: 'INS-EXP-1',
    });
    const expiryAlerts = await listExpiringInventoryAlerts();
    expect(expiryAlerts.some((a) => a.name === 'Insulin Glargine Pen' && a.severity === 'critical_30d')).toBe(true);

    const maint = await logEquipmentMaintenance({
      deviceName: 'Mindray BC-5000',
      serialNumber: 'SN-MIN-09',
      maintenanceType: 'calibration',
      nextDueDate: '2027-02-01',
      technicianName: 'م. عمر حسن',
      status: 'passed',
      notes: 'تمت المعايرة بنجاح',
    });
    const logs = await listEquipmentMaintenance();
    expect(logs.some((l) => l.id === maint.id)).toBe(true);

    const pwa = manifest();
    expect(pwa.start_url).toBe('/portal');
    expect(pwa.display).toBe('standalone');

    // RBAC checks for new routes
    expect(canAccessRoute('patient', 'clinic', '/insurance')).toBe(false);
    expect(canAccessRoute('patient', 'clinic', '/telemedicine')).toBe(false);
    expect(canAccessRoute('accountant', 'clinic', '/insurance')).toBe(true);
    expect(canAccessRoute('doctor', 'clinic', '/telemedicine')).toBe(true);
  });
});
