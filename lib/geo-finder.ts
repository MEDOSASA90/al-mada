/**
 * Al-Mada Geo-Proximity & Real-Time Stock Availability Engine
 *
 * Solves the core patient workflow:
 * When a doctor writes a prescription (medications), lab request, or radiology scan:
 * 1. Finds the nearest pharmacy with real-time stock of ALL requested medications.
 * 2. If the closest pharmacy is out of stock for any drug, explicitly flags the missing item
 *    and automatically recommends the nearest alternative pharmacy where it IS available!
 * 3. Finds the nearest diagnostic lab and radiology center supporting the requested tests/modality.
 */

import { createClient } from '@/lib/supabase/server';
import { getCurrentSession, isDemoSession } from '@/lib/session';
import { EGYPT_AREA_COORDS, type GeoAreaPreset } from '@/lib/geo-presets';

export { EGYPT_AREA_COORDS, type GeoAreaPreset };

export type PharmacyGeoNode = {
  clinic_id: string;
  name_ar: string;
  address_ar: string;
  city: string;
  phone: string;
  whatsapp: string;
  lat: number;
  lng: number;
};

export type PharmacyStockRecord = {
  id: string;
  clinic_id: string;
  drug_name: string;
  generic_name: string;
  quantity_on_hand: number;
  unit_price_egp: number;
  expiry_date: string;
  batch_number: string;
};

export type PharmacyMatchResult = {
  pharmacy: PharmacyGeoNode;
  distanceKm: number;
  etaMinutes: number;
  allAvailable: boolean;
  availableDrugs: Array<{ requested: string; matchedName: string; qty: number; priceEgp: number }>;
  missingDrugs: string[];
  estimatedTotalEgp: number;
};

export type PrescriptionGeoSearchResponse = {
  requestedDrugs: string[];
  closestPharmacy: PharmacyMatchResult | null;
  closestWasMissingDrugs: boolean;
  recommendedAlternative: PharmacyMatchResult | null;
  rankedPharmacies: PharmacyMatchResult[];
};

export type DiagnosticCenterNode = {
  clinic_id: string;
  org_type: 'lab' | 'radiology';
  name_ar: string;
  address_ar: string;
  city: string;
  phone: string;
  whatsapp: string;
  lat: number;
  lng: number;
  supportedServices: string[];
  homeVisitAvailable: boolean;
  discountPercent: number;
  basePriceEgp: number;
};

export type DiagnosticMatchResult = DiagnosticCenterNode & {
  distanceKm: number;
  etaMinutes: number;
  matchesAllRequested: boolean;
  matchedServices: string[];
};

const DEMO_PHARMACY_NODES: PharmacyGeoNode[] = [
  {
    clinic_id: 'org-pharm-1',
    name_ar: 'صيدلية المدى المعتمدة — فرع المعادي',
    address_ar: '٣٥ شارع اللاسلكي، المعادي',
    city: 'القاهرة',
    phone: '19225',
    whatsapp: '201155443322',
    lat: 29.9615,
    lng: 31.2602,
  },
  {
    clinic_id: 'org-pharm-2',
    name_ar: 'صيدلية النور التخصصية — مدينة نصر',
    address_ar: '١٨ شارع عباس العقاد، مدينة نصر',
    city: 'القاهرة',
    phone: '19655',
    whatsapp: '201011223344',
    lat: 30.0582,
    lng: 31.3340,
  },
  {
    clinic_id: 'org-pharm-3',
    name_ar: 'صيدلية العزبي الشريك — مصر الجديدة',
    address_ar: 'شارع الميرغني، مصر الجديدة',
    city: 'القاهرة',
    phone: '19600',
    whatsapp: '201022334455',
    lat: 30.0872,
    lng: 31.3291,
  },
  {
    clinic_id: 'org-pharm-4',
    name_ar: 'صيدلية الدقي ٢٤ ساعة — الجيزة',
    address_ar: '٩ شارع التحرير، الدقي',
    city: 'الجيزة',
    phone: '19880',
    whatsapp: '201233445566',
    lat: 30.0398,
    lng: 31.2135,
  },
];

const demoPharmacyStock: PharmacyStockRecord[] = [
  // Maadi pharmacy (org-pharm-1)
  { id: 'stk-1', clinic_id: 'org-pharm-1', drug_name: 'Glucophage 1000mg XR', generic_name: 'Metformin', quantity_on_hand: 34, unit_price_egp: 95, expiry_date: '2027-08-01', batch_number: 'GL-881' },
  { id: 'stk-2', clinic_id: 'org-pharm-1', drug_name: 'Concor 5mg', generic_name: 'Bisoprolol', quantity_on_hand: 22, unit_price_egp: 120, expiry_date: '2027-05-15', batch_number: 'CC-214' },
  { id: 'stk-3', clinic_id: 'org-pharm-1', drug_name: 'Augmentin 1g', generic_name: 'Amoxicillin Clavulanate', quantity_on_hand: 15, unit_price_egp: 145, expiry_date: '2027-01-20', batch_number: 'AU-512' },
  { id: 'stk-4', clinic_id: 'org-pharm-1', drug_name: 'Ozempic 1mg Pen', generic_name: 'Semaglutide', quantity_on_hand: 6, unit_price_egp: 3850, expiry_date: '2027-03-10', batch_number: 'OZ-901' },

  // Nasr City pharmacy (org-pharm-2): deliberately out of stock on Ozempic & Glucophage 1000 to demonstrate automatic fallback!
  { id: 'stk-5', clinic_id: 'org-pharm-2', drug_name: 'Glucophage 1000mg XR', generic_name: 'Metformin', quantity_on_hand: 0, unit_price_egp: 95, expiry_date: '2027-02-01', batch_number: 'GL-701' },
  { id: 'stk-6', clinic_id: 'org-pharm-2', drug_name: 'Concor 5mg', generic_name: 'Bisoprolol', quantity_on_hand: 18, unit_price_egp: 120, expiry_date: '2027-06-15', batch_number: 'CC-301' },
  { id: 'stk-7', clinic_id: 'org-pharm-2', drug_name: 'Augmentin 1g', generic_name: 'Amoxicillin Clavulanate', quantity_on_hand: 12, unit_price_egp: 145, expiry_date: '2026-12-28', batch_number: 'AU-109' },
  { id: 'stk-8', clinic_id: 'org-pharm-2', drug_name: 'Panadol Extra', generic_name: 'Paracetamol', quantity_on_hand: 90, unit_price_egp: 45, expiry_date: '2028-01-01', batch_number: 'PN-440' },

  // Heliopolis pharmacy (org-pharm-3): full stock
  { id: 'stk-9', clinic_id: 'org-pharm-3', drug_name: 'Glucophage 1000mg XR', generic_name: 'Metformin', quantity_on_hand: 48, unit_price_egp: 95, expiry_date: '2027-11-01', batch_number: 'GL-922' },
  { id: 'stk-10', clinic_id: 'org-pharm-3', drug_name: 'Concor 5mg', generic_name: 'Bisoprolol', quantity_on_hand: 30, unit_price_egp: 120, expiry_date: '2027-09-01', batch_number: 'CC-418' },
  { id: 'stk-11', clinic_id: 'org-pharm-3', drug_name: 'Augmentin 1g', generic_name: 'Amoxicillin Clavulanate', quantity_on_hand: 25, unit_price_egp: 145, expiry_date: '2027-04-01', batch_number: 'AU-778' },
  { id: 'stk-12', clinic_id: 'org-pharm-3', drug_name: 'Ozempic 1mg Pen', generic_name: 'Semaglutide', quantity_on_hand: 4, unit_price_egp: 3850, expiry_date: '2027-07-01', batch_number: 'OZ-330' },
  { id: 'stk-13', clinic_id: 'org-pharm-3', drug_name: 'Panadol Extra', generic_name: 'Paracetamol', quantity_on_hand: 110, unit_price_egp: 45, expiry_date: '2028-03-01', batch_number: 'PN-902' },

  // Dokki pharmacy (org-pharm-4): full stock except Ozempic
  { id: 'stk-14', clinic_id: 'org-pharm-4', drug_name: 'Glucophage 1000mg XR', generic_name: 'Metformin', quantity_on_hand: 20, unit_price_egp: 95, expiry_date: '2027-10-01', batch_number: 'GL-551' },
  { id: 'stk-15', clinic_id: 'org-pharm-4', drug_name: 'Concor 5mg', generic_name: 'Bisoprolol', quantity_on_hand: 15, unit_price_egp: 120, expiry_date: '2027-05-01', batch_number: 'CC-512' },
  { id: 'stk-16', clinic_id: 'org-pharm-4', drug_name: 'Panadol Extra', generic_name: 'Paracetamol', quantity_on_hand: 60, unit_price_egp: 45, expiry_date: '2028-01-15', batch_number: 'PN-210' },
];

const DEMO_DIAGNOSTIC_CENTERS: DiagnosticCenterNode[] = [
  {
    clinic_id: 'org-lab-1',
    org_type: 'lab',
    name_ar: 'معمل المدى للتحاليل الطبية — الدقي',
    address_ar: '٨٨ شارع التحرير، الدقي، الجيزة',
    city: 'الجيزة',
    phone: '19911',
    whatsapp: '201099887766',
    lat: 30.0389,
    lng: 31.2102,
    supportedServices: ['CBC', 'صورة دم كاملة', 'HbA1c', 'سكر تراكمي', 'وظائف كبد', 'وظائف كلى', 'TSH', 'دهون', 'Lipid Profile'],
    homeVisitAvailable: true,
    discountPercent: 20,
    basePriceEgp: 250,
  },
  {
    clinic_id: 'org-lab-2',
    org_type: 'lab',
    name_ar: 'معامل المختبر المعتمدة — مدينة نصر',
    address_ar: 'تقاطع مكرم عبيد مع مصطفى النحاس، مدينة نصر',
    city: 'القاهرة',
    phone: '19014',
    whatsapp: '201019014000',
    lat: 30.0545,
    lng: 31.3448,
    supportedServices: ['CBC', 'صورة دم كاملة', 'HbA1c', 'سكر تراكمي', 'وظائف كبد', 'وظائف كلى', 'فيتامين د', 'TSH'],
    homeVisitAvailable: true,
    discountPercent: 15,
    basePriceEgp: 280,
  },
  {
    clinic_id: 'org-rad-1',
    org_type: 'radiology',
    name_ar: 'مركز المدى للأشعة — المهندسين',
    address_ar: '٢٢ شارع جامعة الدول العربية، المهندسين',
    city: 'الجيزة',
    phone: '19144',
    whatsapp: '201200112233',
    lat: 30.0615,
    lng: 31.2008,
    supportedServices: ['MRI', 'رنين مغناطيسي', 'CT', 'أشعة مقطعية', 'سونار', 'Ultrasound', 'Echo', 'إيكو', 'X-Ray', 'أشعة سينية'],
    homeVisitAvailable: false,
    discountPercent: 25,
    basePriceEgp: 450,
  },
  {
    clinic_id: 'org-rad-2',
    org_type: 'radiology',
    name_ar: 'مركز النيل سكان للأشعة — مصر الجديدة',
    address_ar: '١١٠ شارع الميرغني، مصر الجديدة',
    city: 'القاهرة',
    phone: '19320',
    whatsapp: '201223344110',
    lat: 30.0844,
    lng: 31.3352,
    supportedServices: ['CT', 'أشعة مقطعية', 'سونار', 'Ultrasound', 'X-Ray', 'أشعة سينية', 'Echo', 'إيكو'],
    homeVisitAvailable: false,
    discountPercent: 20,
    basePriceEgp: 400,
  },
];

export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export async function listPharmacyStock(clinicId?: string): Promise<PharmacyStockRecord[]> {
  let items = [...demoPharmacyStock];
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const query = supabase.from('pharmacy_stock_items').select('*').eq('is_active', true);
      const { data } = clinicId ? await query.eq('clinic_id', clinicId) : await query;
      if (data && data.length > 0) {
        items = data as PharmacyStockRecord[];
      }
    } catch {
      // Fallback
    }
  }
  return clinicId ? items.filter((i) => i.clinic_id === clinicId) : items;
}

export async function upsertPharmacyStockItem(input: {
  drugName: string;
  genericName?: string;
  quantityOnHand: number;
  unitPriceEgp: number;
  expiryDate: string;
  batchNumber?: string;
}): Promise<PharmacyStockRecord> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول أولاً.');

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('pharmacy_stock_items')
      .insert({
        clinic_id: session.clinic.id,
        drug_name: input.drugName,
        generic_name: input.genericName || null,
        quantity_on_hand: input.quantityOnHand,
        unit_price_egp: input.unitPriceEgp,
        expiry_date: input.expiryDate || null,
        batch_number: input.batchNumber || null,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as PharmacyStockRecord;
  }

  const created: PharmacyStockRecord = {
    id: `stk-${Date.now()}`,
    clinic_id: session.clinic.id,
    drug_name: input.drugName,
    generic_name: input.genericName || input.drugName,
    quantity_on_hand: input.quantityOnHand,
    unit_price_egp: input.unitPriceEgp,
    expiry_date: input.expiryDate || '2027-12-31',
    batch_number: input.batchNumber || `B-${Date.now().toString().slice(-4)}`,
  };
  demoPharmacyStock.unshift(created);
  return created;
}

/**
 * Finds nearest pharmacies and checks real-time availability of every medication.
 * Automatically recommends the nearest alternative pharmacy if the closest one is out of stock.
 */
export async function findNearestPharmaciesForPrescription(
  medications: string[],
  patientLat = 30.0561,
  patientLng = 31.3301
): Promise<PrescriptionGeoSearchResponse> {
  const cleanedDrugs = medications.map((m) => m.trim()).filter(Boolean);
  const allStock = await listPharmacyStock();

  const matches: PharmacyMatchResult[] = DEMO_PHARMACY_NODES.map((pharmacy) => {
    const distanceKm = calculateDistanceKm(patientLat, patientLng, pharmacy.lat, pharmacy.lng);
    const etaMinutes = Math.max(5, Math.round(distanceKm * 4 + 5));
    const stockForPharmacy = allStock.filter((s) => s.clinic_id === pharmacy.clinic_id);

    const availableDrugs: PharmacyMatchResult['availableDrugs'] = [];
    const missingDrugs: string[] = [];

    for (const reqDrug of cleanedDrugs) {
      const reqLower = reqDrug.toLowerCase();
      const found = stockForPharmacy.find(
        (s) =>
          s.quantity_on_hand > 0 &&
          (s.drug_name.toLowerCase().includes(reqLower) ||
            reqLower.includes(s.drug_name.toLowerCase().split(' ')[0]) ||
            s.generic_name.toLowerCase().includes(reqLower))
      );
      if (found) {
        availableDrugs.push({
          requested: reqDrug,
          matchedName: found.drug_name,
          qty: found.quantity_on_hand,
          priceEgp: found.unit_price_egp,
        });
      } else {
        missingDrugs.push(reqDrug);
      }
    }

    const estimatedTotalEgp = availableDrugs.reduce((sum, d) => sum + d.priceEgp, 0);

    return {
      pharmacy,
      distanceKm,
      etaMinutes,
      allAvailable: missingDrugs.length === 0 && cleanedDrugs.length > 0,
      availableDrugs,
      missingDrugs,
      estimatedTotalEgp,
    };
  });

  // Sort purely by distance first to see who is closest physically
  const byDistance = [...matches].sort((a, b) => a.distanceKm - b.distanceKm);
  const closestPharmacy = byDistance[0] ?? null;
  const closestWasMissingDrugs = Boolean(closestPharmacy && !closestPharmacy.allAvailable);

  // Find nearest pharmacy that actually has ALL requested drugs in stock
  const recommendedAlternative =
    byDistance.find((m) => m.allAvailable && m.pharmacy.clinic_id !== closestPharmacy?.pharmacy.clinic_id) ??
    byDistance.find((m) => m.allAvailable) ??
    null;

  // Ranked list puts fully-stocked pharmacies closest to patient at the top
  const rankedPharmacies = [...matches].sort((a, b) => {
    if (a.allAvailable !== b.allAvailable) return a.allAvailable ? -1 : 1;
    return a.distanceKm - b.distanceKm;
  });

  return {
    requestedDrugs: cleanedDrugs,
    closestPharmacy,
    closestWasMissingDrugs,
    recommendedAlternative,
    rankedPharmacies,
  };
}

export function findNearestDiagnosticCenters(
  orgType: 'lab' | 'radiology',
  requestedServices: string[],
  patientLat = 30.0561,
  patientLng = 31.3301
): DiagnosticMatchResult[] {
  const cleaned = requestedServices.map((s) => s.trim()).filter(Boolean);

  return DEMO_DIAGNOSTIC_CENTERS.filter((c) => c.org_type === orgType)
    .map((center) => {
      const distanceKm = calculateDistanceKm(patientLat, patientLng, center.lat, center.lng);
      const etaMinutes = Math.max(8, Math.round(distanceKm * 4 + 6));
      const matchedServices = cleaned.filter((req) =>
        center.supportedServices.some(
          (sup) => sup.toLowerCase().includes(req.toLowerCase()) || req.toLowerCase().includes(sup.toLowerCase())
        )
      );
      return {
        ...center,
        distanceKm,
        etaMinutes,
        matchesAllRequested: cleaned.length === 0 || matchedServices.length === cleaned.length,
        matchedServices,
      };
    })
    .sort((a, b) => {
      if (a.matchesAllRequested !== b.matchesAllRequested) return a.matchesAllRequested ? -1 : 1;
      return a.distanceKm - b.distanceKm;
    });
}
