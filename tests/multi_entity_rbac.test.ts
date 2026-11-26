import { ORG_TYPE_CONFIG, getOrgConfig, isValidOrgType } from '@/lib/organizations';
import {
  canAccessRoute,
  getAuthorizedNavItems,
  getDefaultHomeForUser,
  getRoleLabelAr,
} from '@/lib/rbac';
import {
  listProviderProfiles,
  listCatalogItems,
  createCatalogItem,
  createB2BSupplyOrder,
  updateB2BSupplyOrderStatus,
  listB2BSupplyOrders,
  createCareReferral,
  updateCareReferralStatus,
  listCareReferrals,
  createMedicalOffer,
  listLiveOffers,
  createAdCampaign,
  recordAdEvent,
  listLiveAdCampaigns,
  createRadiologyOrder,
  updateRadiologyOrderStatus,
  listRadiologyOrders,
  createPharmacyDispense,
  listPharmacyDispenses,
} from '@/lib/ecosystem';

describe('Multi-Entity SaaS Architecture, RBAC & Ecosystem Interconnectivity', () => {
  test('1. Supports all 6 organization types including small medical supplies offices & pharma companies', () => {
    expect(isValidOrgType('clinic')).toBe(true);
    expect(isValidOrgType('lab')).toBe(true);
    expect(isValidOrgType('radiology')).toBe(true);
    expect(isValidOrgType('pharmacy')).toBe(true);
    expect(isValidOrgType('supplies_office')).toBe(true);
    expect(isValidOrgType('pharma_company')).toBe(true);

    expect(Object.keys(ORG_TYPE_CONFIG)).toHaveLength(6);
    expect(getOrgConfig('supplies_office').defaultHomePath).toBe('/supplies');
    expect(getOrgConfig('pharma_company').defaultHomePath).toBe('/supplies');
    expect(getOrgConfig('lab').defaultHomePath).toBe('/lab');
    expect(getOrgConfig('radiology').defaultHomePath).toBe('/radiology');
    expect(getOrgConfig('pharmacy').defaultHomePath).toBe('/pharmacy');
  });

  test('2. Strict Patient Isolation: Patient can ONLY access /portal and nothing else', () => {
    expect(getDefaultHomeForUser('patient', 'clinic')).toBe('/portal');
    expect(canAccessRoute('patient', 'clinic', '/portal')).toBe(true);
    expect(canAccessRoute('patient', 'clinic', '/')).toBe(false);
    expect(canAccessRoute('patient', 'clinic', '/clinical')).toBe(false);
    expect(canAccessRoute('patient', 'clinic', '/patients')).toBe(false);
    expect(canAccessRoute('patient', 'clinic', '/billing')).toBe(false);
    expect(canAccessRoute('patient', 'clinic', '/settings')).toBe(false);
    expect(canAccessRoute('patient', 'clinic', '/supplies')).toBe(false);
    expect(getAuthorizedNavItems('patient', 'clinic').map((i) => i.href)).toEqual(['/portal']);
  });

  test('3. Strict Clinic Role Separation: Doctor, Nurse, Receptionist, Accountant, Inventory Manager', () => {
    // Doctor: clinical & own billing, no system settings or supplies catalog management
    expect(getDefaultHomeForUser('doctor', 'clinic')).toBe('/clinical');
    expect(canAccessRoute('doctor', 'clinic', '/clinical')).toBe(true);
    expect(canAccessRoute('doctor', 'clinic', '/settings')).toBe(false);

    // Receptionist: appointments, patients, queue — never clinical charts or billing
    expect(getDefaultHomeForUser('receptionist', 'clinic')).toBe('/appointments');
    expect(canAccessRoute('receptionist', 'clinic', '/appointments')).toBe(true);
    expect(canAccessRoute('receptionist', 'clinic', '/patients')).toBe(true);
    expect(canAccessRoute('receptionist', 'clinic', '/clinical')).toBe(false);
    expect(canAccessRoute('receptionist', 'clinic', '/billing')).toBe(false);

    // Nurse: queue & vitals/patients — never clinical diagnosis lock or billing
    expect(getDefaultHomeForUser('nurse', 'clinic')).toBe('/queue');
    expect(canAccessRoute('nurse', 'clinic', '/clinical')).toBe(false);
    expect(canAccessRoute('nurse', 'clinic', '/billing')).toBe(false);

    // Accountant/Cashier: billing & inventory/packages — never clinical charts or patients
    expect(getDefaultHomeForUser('accountant', 'clinic')).toBe('/billing');
    expect(canAccessRoute('accountant', 'clinic', '/billing')).toBe(true);
    expect(canAccessRoute('accountant', 'clinic', '/clinical')).toBe(false);
    expect(canAccessRoute('accountant', 'clinic', '/patients')).toBe(false);

    // Inventory Manager: inventory & network B2B
    expect(getDefaultHomeForUser('inventory_manager', 'clinic')).toBe('/inventory');
    expect(canAccessRoute('inventory_manager', 'clinic', '/inventory')).toBe(true);
    expect(canAccessRoute('inventory_manager', 'clinic', '/clinical')).toBe(false);
    expect(getRoleLabelAr('sales_rep')).toBe('مسؤول مبيعات وتوريد');
  });

  test('4. Independent Doctors & Supplies Offices appear in Provider Directory with credentials and WhatsApp', async () => {
    const independentDocs = await listProviderProfiles({ orgType: 'independent_doctor' });
    expect(independentDocs.length).toBeGreaterThanOrEqual(2);
    expect(independentDocs[0].qualifications_ar.length).toBeGreaterThan(5);
    expect(independentDocs[0].whatsapp).toBeTruthy();

    const suppliesOffices = await listProviderProfiles({ orgType: 'supplies_office' });
    expect(suppliesOffices.length).toBeGreaterThanOrEqual(1);
    expect(suppliesOffices[0].specialty_ar).toContain('ضغط');
  });

  test('5. Supplies Office Catalog + B2B Supply Order Lifecycle works end-to-end', async () => {
    const item = await createCatalogItem({
      nameAr: 'جهاز قياس الأكسجين بالدم Pulse Oximeter',
      category: 'medical_device',
      descriptionAr: 'جهاز قياس نبض وأكسجين دقيق للعيادات والمنازل',
      unit: 'جهاز',
      unitPriceEgp: 550,
      minOrderQty: 1,
      stockQty: 25,
      targetAudience: 'all',
    });

    const catalog = await listCatalogItems();
    expect(catalog.some((c) => c.id === item.id)).toBe(true);

    const order = await createB2BSupplyOrder({
      catalogItemId: item.id,
      quantity: 4,
      deliveryAddress: 'عيادة المدى - فرع مدينة نصر',
    });
    expect(order.total_egp).toBe(2200);
    expect(order.status).toBe('pending');

    await updateB2BSupplyOrderStatus(order.id, 'shipped');
    const orders = await listB2BSupplyOrders();
    expect(orders.find((o) => o.id === order.id)?.status).toBe('shipped');
  });

  test('6. Cross-Entity Referrals, Offers, Ads, Radiology & Pharmacy workflows operate cleanly', async () => {
    const referral = await createCareReferral({
      targetClinicId: 'org-rad-1',
      targetName: 'مركز المدى للأشعة والتصوير الطبي',
      patientName: 'محمد إبراهيم حسن',
      referralType: 'radiology',
      titleAr: 'أشعة مقطعية على الجيوب الأنفية',
      clinicalNotes: 'صداع مزمن',
    });
    await updateCareReferralStatus(referral.id, 'completed', 'النتيجة سليمة');
    const referrals = await listCareReferrals();
    expect(referrals.find((r) => r.id === referral.id)?.result_summary).toBe('النتيجة سليمة');

    const offer = await createMedicalOffer({
      titleAr: 'خصم ٢٥٪ على كشف الباطنة والمتابعة',
      descriptionAr: 'يشمل رسم القلب',
      badgeAr: 'عرض خاص',
      originalPriceEgp: 400,
      discountedPriceEgp: 300,
      validUntil: '2026-12-31',
    });
    const offers = await listLiveOffers();
    expect(offers.some((o) => o.id === offer.id)).toBe(true);

    const ad = await createAdCampaign({
      titleAr: 'حملة فحص السكر المبكر',
      subtitleAr: 'اطمئن على صحتك الآن',
      targetAudience: 'patient',
      callToActionAr: 'احجز الآن',
      budgetEgp: 2000,
    });
    await recordAdEvent(ad.id, 'click');
    const ads = await listLiveAdCampaigns('patient');
    expect(ads.find((a) => a.id === ad.id)?.clicks_count).toBe(1);

    const radOrder = await createRadiologyOrder({
      patientName: 'سارة عبد الرحمن',
      patientPhone: '01223456789',
      modality: 'mri',
      studyNameAr: 'رنين مغناطيسي على المخ',
      priceEgp: 1800,
    });
    await updateRadiologyOrderStatus(radOrder.id, 'reported', 'Normal brain MRI study');
    const radOrders = await listRadiologyOrders();
    expect(radOrders.find((r) => r.id === radOrder.id)?.status).toBe('reported');

    const dispense = await createPharmacyDispense({
      patientName: 'طارق كمال',
      itemsSummary: 'Panadol Extra + Vitamin C',
      totalEgp: 140,
      paymentMethod: 'cash',
    });
    const dispenses = await listPharmacyDispenses();
    expect(dispenses.some((d) => d.id === dispense.id)).toBe(true);
  });
});
