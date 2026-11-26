/**
 * Al-Mada Multi-Entity Healthcare Ecosystem Engine
 *
 * Connects all 6 entity types + Patients on one unified platform:
 * - Clinics & Independent Doctors (with certificates, specialties, WhatsApp & addresses)
 * - Diagnostic Laboratories
 * - Radiology & Imaging Centers
 * - Pharmacies
 * - Medical Supplies Offices & Shops (blood pressure monitors, glucometers, crutches, consumables)
 * - Pharmaceutical Companies & Wholesalers
 * - B2B Supply Procurement, Cross-Entity Referrals, Offers & Privacy-Safe Advertising
 */

import { createClient } from '@/lib/supabase/server';
import { getCurrentSession, isDemoSession } from '@/lib/session';
import { type OrgType } from '@/lib/organizations';

export type ProviderProfile = {
  id: string;
  clinic_id: string;
  org_type: OrgType;
  display_name: string;
  is_independent_practitioner: boolean;
  specialty_ar: string;
  qualifications_ar: string;
  bio_ar: string;
  address_ar: string;
  city: string;
  phone: string;
  whatsapp: string;
  consultation_fee_egp: number | null;
  working_hours: string;
  is_published: boolean;
  is_verified: boolean;
};

export type CatalogCategory =
  | 'medical_device'
  | 'consumables'
  | 'orthopedic'
  | 'pharma'
  | 'lab_test'
  | 'radiology_scan'
  | 'other';

export type MarketplaceCatalogItem = {
  id: string;
  clinic_id: string;
  seller_name: string;
  org_type: OrgType;
  sku: string;
  name_ar: string;
  category: CatalogCategory;
  description_ar: string;
  unit: string;
  unit_price_egp: number;
  min_order_qty: number;
  stock_qty: number;
  target_audience: 'b2b' | 'patient' | 'all';
  is_active: boolean;
};

export type B2BSupplyOrder = {
  id: string;
  order_number: string;
  buyer_clinic_id: string;
  buyer_name: string;
  seller_clinic_id: string;
  seller_name: string;
  item_name_ar: string;
  quantity: number;
  unit_price_egp: number;
  total_egp: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  delivery_address: string;
  notes: string;
  created_at: string;
};

export type CareReferral = {
  id: string;
  source_clinic_id: string;
  source_name: string;
  target_clinic_id: string;
  target_name: string;
  patient_name: string;
  referral_type: 'lab' | 'radiology' | 'pharmacy' | 'specialist';
  title_ar: string;
  clinical_notes: string;
  result_summary: string;
  patient_consented: boolean;
  status: 'pending' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
  created_at: string;
};

export type LiveMedicalOffer = {
  id: string;
  clinic_id: string;
  provider_name: string;
  org_type: OrgType;
  is_independent_practitioner: boolean;
  title_ar: string;
  description_ar: string;
  badge_ar: string;
  original_price_egp: number;
  discounted_price_egp: number;
  valid_until: string;
  phone: string;
  whatsapp: string;
  is_sponsored: boolean;
  is_active: boolean;
};

export type LiveAdCampaign = {
  id: string;
  clinic_id: string;
  advertiser_name: string;
  org_type: OrgType;
  title_ar: string;
  subtitle_ar: string;
  target_audience: 'patient' | 'doctor' | 'clinic_owner' | 'all';
  badge_ar: string;
  action_url: string;
  call_to_action_ar: string;
  disclaimer_ar: string;
  budget_egp: number;
  status: 'draft' | 'pending_review' | 'active' | 'paused';
  impressions_count: number;
  clicks_count: number;
};

export type RadiologyOrder = {
  id: string;
  clinic_id: string;
  order_number: string;
  patient_name: string;
  patient_phone: string;
  modality: 'xray' | 'ultrasound' | 'ct' | 'mri' | 'echo' | 'mammogram' | 'dexa';
  study_name_ar: string;
  referring_doctor: string;
  scheduled_at: string;
  status: 'scheduled' | 'in_imaging' | 'pending_report' | 'reported' | 'delivered';
  radiologist_report: string;
  price_egp: number;
};

export type PharmacyDispense = {
  id: string;
  clinic_id: string;
  dispense_number: string;
  patient_name: string;
  patient_phone: string;
  prescriber_name: string;
  items_summary: string;
  total_egp: number;
  payment_method: string;
  status: 'pending' | 'dispensed' | 'cancelled';
  created_at: string;
};

// -----------------------------------------------------------------------------
// In-Memory Demo / Synthetic Store (mutated safely during session)
// -----------------------------------------------------------------------------

const demoProviders: ProviderProfile[] = [
  {
    id: 'prov-doc-ind-1',
    clinic_id: 'org-doc-ind-1',
    org_type: 'clinic',
    display_name: 'د. أحمد مصطفى شريف (عيادة فردية مستقلة)',
    is_independent_practitioner: true,
    specialty_ar: 'استشاري الباطنة العامة والسكري والغدد الصماء',
    qualifications_ar: 'دكتوراه الأمراض الباطنة - جامعة القاهرة | زمالة الكلية الملكية للأطباء (MRCP)',
    bio_ar: 'متابعة شاملة لحالات السكري والضغط وأمراض الجهاز الهضمي مع خطط متابعة دقيقة.',
    address_ar: '٤٥ شارع عباس العقاد، مدينة نصر، القاهرة',
    city: 'القاهرة',
    phone: '01001234567',
    whatsapp: '201001234567',
    consultation_fee_egp: 400,
    working_hours: 'السبت - الأربعاء: ٤ م إلى ١٠ م',
    is_published: true,
    is_verified: true,
  },
  {
    id: 'prov-doc-ind-2',
    clinic_id: 'org-doc-ind-2',
    org_type: 'clinic',
    display_name: 'د. سارة عادل إبراهيم (طبيبة مستقلة)',
    is_independent_practitioner: true,
    specialty_ar: 'أخصائية طب الأطفال وحديثي الولادة',
    qualifications_ar: 'ماجستير طب الأطفال - جامعة عين شمس | دبلومة التغذية العلاجية للأطفال',
    bio_ar: 'رعاية حديثي الولادة، متابعة النمو والتطعيمات المصرية، وعلاج حساسية الصدر.',
    address_ar: '١٢ ميدان الحجاز، مصر الجديدة، القاهرة',
    city: 'القاهرة',
    phone: '01112345678',
    whatsapp: '201112345678',
    consultation_fee_egp: 350,
    working_hours: 'يومياً عدا الجمعة: ٥ م إلى ٩ م',
    is_published: true,
    is_verified: true,
  },
  {
    id: 'prov-clinic-center-1',
    clinic_id: '00000000-0000-0000-0000-000000000001',
    org_type: 'clinic',
    display_name: 'عيادة المدى التخصصية المتكاملة',
    is_independent_practitioner: false,
    specialty_ar: 'مجمع عيادات تخصصية (باطنة · أطفال · عظام · نساء وتوليد)',
    qualifications_ar: 'مرخص من وزارة الصحة المصرية · نخبة من أساتذة الجامعات',
    bio_ar: 'مركز طبي متكامل يضم عيادات تخصصية ومعمل تحاليل مصغر وطوارئ يومية.',
    address_ar: 'شارع مكرم عبيد، مدينة نصر · فرع الشيخ زايد',
    city: 'القاهرة والجيزة',
    phone: '16540',
    whatsapp: '201020304050',
    consultation_fee_egp: 450,
    working_hours: 'يومياً: ١٠ ص إلى ١١ م',
    is_published: true,
    is_verified: true,
  },
  {
    id: 'prov-lab-1',
    clinic_id: 'org-lab-1',
    org_type: 'lab',
    display_name: 'معمل المدى للتحاليل الطبية',
    is_independent_practitioner: false,
    specialty_ar: 'تحاليل الدم، الهرمونات، دلالات الأورام، والسحب المنزلي',
    qualifications_ar: 'اعتماد جودة ISO 15189 · إشراف استشاريي الباثولوجيا الإكلينيكية',
    bio_ar: 'نتائج دقيقة بالباركود وتقارير موثقة بـ QR تصل مباشرة لبوابة المريض.',
    address_ar: '٨٨ شارع التحرير، الدقي، الجيزة',
    city: 'الجيزة',
    phone: '19911',
    whatsapp: '201099887766',
    consultation_fee_egp: null,
    working_hours: 'يومياً: ٨ ص إلى ١١ م',
    is_published: true,
    is_verified: true,
  },
  {
    id: 'prov-rad-1',
    clinic_id: 'org-rad-1',
    org_type: 'radiology',
    display_name: 'مركز المدى للأشعة والتصوير الطبي',
    is_independent_practitioner: false,
    specialty_ar: 'رنين مغناطيسي مفتوح، مقطعية متعددة المقاطع، سونار ودوبلر، إيكو',
    qualifications_ar: 'استشاريو الأشعة التشخيصية والتداخلية - قصر العيني',
    bio_ar: 'أحدث أجهزة التصوير الطبي بأقل جرعة إشعاع وتقارير فورية خلال ساعتين.',
    address_ar: '٢٢ شارع جامعة الدول العربية، المهندسين',
    city: 'الجيزة',
    phone: '19144',
    whatsapp: '201200112233',
    consultation_fee_egp: null,
    working_hours: 'يومياً: ٩ ص إلى ١١ م',
    is_published: true,
    is_verified: true,
  },
  {
    id: 'prov-pharm-1',
    clinic_id: 'org-pharm-1',
    org_type: 'pharmacy',
    display_name: 'صيدلية المدى المعتمدة',
    is_independent_practitioner: false,
    specialty_ar: 'صرف روشتات إلكترونية، أدوية الأمراض المزمنة، مستلزمات العناية',
    qualifications_ar: 'صيدلية مرخصة · خدمة توصيل سريعة وصيدلي إكلينيكي ٢٤ ساعة',
    bio_ar: 'توفير كافة الأدوية المسجلة بهيئة الدواء المصرية مع مراجعة التداخلات الدوائية.',
    address_ar: '٣٥ شارع اللاسلكي، المعادي، القاهرة',
    city: 'القاهرة',
    phone: '19225',
    whatsapp: '201155443322',
    consultation_fee_egp: null,
    working_hours: '٢٤ ساعة يومياً',
    is_published: true,
    is_verified: true,
  },
  {
    id: 'prov-sup-1',
    clinic_id: 'org-sup-1',
    org_type: 'supplies_office',
    display_name: 'مكتب الشفاء للمستلزمات الطبية والأجهزة المنزلية',
    is_independent_practitioner: false,
    specialty_ar: 'أجهزة قياس ضغط وسكر، عكازات، مشايات، جبائر، ومستهلكات عيادات وصيدليات',
    qualifications_ar: 'موزع معتمد لأجهزة Omron و Accu-Chek ومستلزمات التأهيل الطبي',
    bio_ar: 'نخدم العيادات والصيدليات والأفراد بأجهزة القياس المنزلية والعكازات والمستهلكات الخفيفة.',
    address_ar: '١٥ شارع القصر العيني، القاهرة',
    city: 'القاهرة',
    phone: '01066778899',
    whatsapp: '201066778899',
    consultation_fee_egp: null,
    working_hours: 'السبت - الخميس: ٩ ص إلى ١٠ م',
    is_published: true,
    is_verified: true,
  },
  {
    id: 'prov-pharma-1',
    clinic_id: 'org-pharma-1',
    org_type: 'pharma_company',
    display_name: 'شركة المدى للأدوية والتوريد الطبي (B2B)',
    is_independent_practitioner: false,
    specialty_ar: 'توريد جملة للأدوية والمحاليـل وتجهيزات العيادات والمعامل الكبرى',
    qualifications_ar: 'شركة توزيع مرخصة · تغطية كافة محافظات مصر بعقود توريد شهرية',
    bio_ar: 'توريد منتظم للصيدليات والمراكز الطبية والمعامل بأسعار الجملة وتسهيلات السداد.',
    address_ar: 'المنطقة الصناعية الثالثة، السادس من أكتوبر',
    city: 'الجيزة',
    phone: '01288990011',
    whatsapp: '201288990011',
    consultation_fee_egp: null,
    working_hours: 'الأحد - الخميس: ٩ ص إلى ٥ م',
    is_published: true,
    is_verified: true,
  },
];

const demoCatalogItems: MarketplaceCatalogItem[] = [
  {
    id: 'cat-sup-1',
    clinic_id: 'org-sup-1',
    seller_name: 'مكتب الشفاء للمستلزمات الطبية والأجهزة المنزلية',
    org_type: 'supplies_office',
    sku: 'DEV-BP-OMR3',
    name_ar: 'جهاز قياس ضغط الدم الرقمي Omron M3 Comfort',
    category: 'medical_device',
    description_ar: 'جهاز قياس ضغط أوتوماتيك بالكف الذكي وضمان ٣ سنوات، مناسب للعيادات والمنازل.',
    unit: 'جهاز',
    unit_price_egp: 1750,
    min_order_qty: 1,
    stock_qty: 42,
    target_audience: 'all',
    is_active: true,
  },
  {
    id: 'cat-sup-2',
    clinic_id: 'org-sup-1',
    seller_name: 'مكتب الشفاء للمستلزمات الطبية والأجهزة المنزلية',
    org_type: 'supplies_office',
    sku: 'DEV-GLU-ACCU',
    name_ar: 'جهاز قياس السكر Accu-Chek Instant + 50 شريط',
    category: 'medical_device',
    description_ar: 'قراءة فورية خلال ٤ ثوانٍ مع قلم شك لطيف وعبوة ٥٠ شريط اختبار.',
    unit: 'عبوة كاملة',
    unit_price_egp: 980,
    min_order_qty: 1,
    stock_qty: 65,
    target_audience: 'all',
    is_active: true,
  },
  {
    id: 'cat-sup-3',
    clinic_id: 'org-sup-1',
    seller_name: 'مكتب الشفاء للمستلزمات الطبية والأجهزة المنزلية',
    org_type: 'supplies_office',
    sku: 'ORT-CRUTCH-AL',
    name_ar: 'عكاز طبي ألومنيوم مزدوج للمصابين (قابل لضبط الطول)',
    category: 'orthopedic',
    description_ar: 'عكاز خفيف الوزن بمسند مبطن وقاعدة مانعة للانزلاق لدعم حالات الكسور والتأهيل.',
    unit: 'زوج',
    unit_price_egp: 420,
    min_order_qty: 1,
    stock_qty: 30,
    target_audience: 'all',
    is_active: true,
  },
  {
    id: 'cat-sup-4',
    clinic_id: 'org-sup-1',
    seller_name: 'مكتب الشفاء للمستلزمات الطبية والأجهزة المنزلية',
    org_type: 'supplies_office',
    sku: 'CON-GLV-100',
    name_ar: 'علبة قفازات فحص لاتكس معقمة (١٠٠ قطعة)',
    category: 'consumables',
    description_ar: 'مخصصة للعيادات والمعامل والصيدليات، مقاس متوسط وكبير.',
    unit: 'علبة',
    unit_price_egp: 165,
    min_order_qty: 5,
    stock_qty: 300,
    target_audience: 'b2b',
    is_active: true,
  },
  {
    id: 'cat-pharma-1',
    clinic_id: 'org-pharma-1',
    seller_name: 'شركة المدى للأدوية والتوريد الطبي (B2B)',
    org_type: 'pharma_company',
    sku: 'PH-AMOX-1G',
    name_ar: 'توريد جملة مضاد حيوي واسع المجال 1g (كرتونة ٥٠ علبة)',
    category: 'pharma',
    description_ar: 'توريد رسمي بفاتورة ضريبية للصيدليات والمراكز الطبية المرخصة فقط.',
    unit: 'كرتونة',
    unit_price_egp: 3900,
    min_order_qty: 1,
    stock_qty: 80,
    target_audience: 'b2b',
    is_active: true,
  },
  {
    id: 'cat-pharma-2',
    clinic_id: 'org-pharma-1',
    seller_name: 'شركة المدى للأدوية والتوريد الطبي (B2B)',
    org_type: 'pharma_company',
    sku: 'PH-LAB-EDTA',
    name_ar: 'أنابيب سحب دم EDTA بنفسجية (عبوة ١٠٠٠ أنبوبة معقمة)',
    category: 'consumables',
    description_ar: 'مخصصة لمعامل التحاليل الطبية ومراكز سحب العينات.',
    unit: 'عبوة 1000',
    unit_price_egp: 2450,
    min_order_qty: 1,
    stock_qty: 55,
    target_audience: 'b2b',
    is_active: true,
  },
];

const demoB2BOrders: B2BSupplyOrder[] = [
  {
    id: 'po-1',
    order_number: 'PO-261126-101',
    buyer_clinic_id: '00000000-0000-0000-0000-000000000001',
    buyer_name: 'عيادة المدى التخصصية',
    seller_clinic_id: 'org-sup-1',
    seller_name: 'مكتب الشفاء للمستلزمات الطبية والأجهزة المنزلية',
    item_name_ar: 'جهاز قياس ضغط الدم الرقمي Omron M3 Comfort',
    quantity: 3,
    unit_price_egp: 1750,
    total_egp: 5250,
    status: 'confirmed',
    delivery_address: 'مدينة نصر - الفرع الرئيسي',
    notes: 'التسليم خلال ٢٤ ساعة',
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'po-2',
    order_number: 'PO-261126-102',
    buyer_clinic_id: 'org-pharm-1',
    buyer_name: 'صيدلية المدى المعتمدة',
    seller_clinic_id: 'org-sup-1',
    seller_name: 'مكتب الشفاء للمستلزمات الطبية والأجهزة المنزلية',
    item_name_ar: 'عكاز طبي ألومنيوم مزدوج للمصابين (قابل لضبط الطول)',
    quantity: 6,
    unit_price_egp: 420,
    total_egp: 2520,
    status: 'pending',
    delivery_address: 'المعادي - شارع اللاسلكي',
    notes: 'تجهيز قسم مستلزمات الكسور',
    created_at: new Date().toISOString(),
  },
];

const demoReferrals: CareReferral[] = [
  {
    id: 'ref-1',
    source_clinic_id: '00000000-0000-0000-0000-000000000001',
    source_name: 'عيادة المدى التخصصية',
    target_clinic_id: 'org-lab-1',
    target_name: 'معمل المدى للتحاليل الطبية',
    patient_name: 'محمد إبراهيم حسن',
    referral_type: 'lab',
    title_ar: 'تحليل سكر تراكمي HbA1c + وظائف كلى كاملة',
    clinical_notes: 'متابعة دورية لمريض سكري نوع ثاني',
    result_summary: 'HbA1c: 7.4% — وظائف الكلى طبيعية',
    patient_consented: true,
    status: 'completed',
    created_at: new Date(Date.now() - 172800000).toISOString(),
  },
  {
    id: 'ref-2',
    source_clinic_id: '00000000-0000-0000-0000-000000000001',
    source_name: 'عيادة المدى التخصصية',
    target_clinic_id: 'org-rad-1',
    target_name: 'مركز المدى للأشعة والتصوير الطبي',
    patient_name: 'سارة عبد الرحمن محمود',
    referral_type: 'radiology',
    title_ar: 'سونار على البطن والحوض (Abdominal & Pelvic US)',
    clinical_notes: 'آلام حادة بالمعدة والجانب الأيمن',
    result_summary: '',
    patient_consented: true,
    status: 'accepted',
    created_at: new Date().toISOString(),
  },
];

const demoOffers: LiveMedicalOffer[] = [
  {
    id: 'off-doc-1',
    clinic_id: 'org-doc-ind-1',
    provider_name: 'د. أحمد مصطفى شريف (عيادة فردية مستقلة)',
    org_type: 'clinic',
    is_independent_practitioner: true,
    title_ar: 'كشف باطنة وسكر شامل + رسم قلب + مراجعة التحاليل',
    description_ar: 'كشف متكامل مع متابعة خطة التغذية والجرعات الدوائية مجاناً خلال أسبوع.',
    badge_ar: 'عرض طبيب فردي',
    original_price_egp: 600,
    discounted_price_egp: 400,
    valid_until: '2026-12-31',
    phone: '01001234567',
    whatsapp: '201001234567',
    is_sponsored: false,
    is_active: true,
  },
  {
    id: 'off-lab-1',
    clinic_id: 'org-lab-1',
    provider_name: 'معمل المدى للتحاليل الطبية',
    org_type: 'lab',
    is_independent_practitioner: false,
    title_ar: 'باقة الاطمئنان الشاملة (صورة دم + كبد + كلى + سكر تراكمي + دهون)',
    description_ar: 'تشمل السحب المنزلي مجاناً واستلام النتيجة الموثقة عبر بوابة المريض.',
    badge_ar: 'خصم ٤٠٪',
    original_price_egp: 1850,
    discounted_price_egp: 1100,
    valid_until: '2026-12-31',
    phone: '19911',
    whatsapp: '201099887766',
    is_sponsored: true,
    is_active: true,
  },
  {
    id: 'off-rad-1',
    clinic_id: 'org-rad-1',
    provider_name: 'مركز المدى للأشعة والتصوير الطبي',
    org_type: 'radiology',
    is_independent_practitioner: false,
    title_ar: 'باقة فحص القلب (إيكو بالموجات الصوتية + رسم قلب بالمجهود)',
    description_ar: 'تقرير معتمد من استشاري الأشعة والقلب خلال ساعتين.',
    badge_ar: 'عرض مراكز الأشعة',
    original_price_egp: 2400,
    discounted_price_egp: 1750,
    valid_until: '2026-12-25',
    phone: '19144',
    whatsapp: '201200112233',
    is_sponsored: true,
    is_active: true,
  },
  {
    id: 'off-sup-1',
    clinic_id: 'org-sup-1',
    provider_name: 'مكتب الشفاء للمستلزمات الطبية والأجهزة المنزلية',
    org_type: 'supplies_office',
    is_independent_practitioner: false,
    title_ar: 'باقة الرعاية المنزلية: جهاز ضغط Omron M3 + جهاز سكر + 50 شريط',
    description_ar: 'ضمان ٣ سنوات وتوصيل في نفس اليوم داخل القاهرة والجيزة.',
    badge_ar: 'أجهزة منزلية',
    original_price_egp: 2850,
    discounted_price_egp: 2490,
    valid_until: '2026-12-31',
    phone: '01066778899',
    whatsapp: '201066778899',
    is_sponsored: false,
    is_active: true,
  },
];

const demoAdCampaigns: LiveAdCampaign[] = [
  {
    id: 'camp-1',
    clinic_id: 'org-pharma-1',
    advertiser_name: 'شركة المدى للأدوية والتوريد الطبي',
    org_type: 'pharma_company',
    title_ar: 'فحوصات السكر التراكمي والضغط الدورية تحميك من المضاعفات',
    subtitle_ar: 'حملة توعية صحية معتمدة: استشر طبيبك بانتظام وتابع قراءاتك في بوابتك الطبية.',
    target_audience: 'patient',
    badge_ar: 'إعلان ممول',
    action_url: '#offers',
    call_to_action_ar: 'استعرض باقات الفحص المعتمدة',
    disclaimer_ar: 'إعلان توعوي مستقل — لا يمثل توصية علاجية أو وصفة دوائية.',
    budget_egp: 5000,
    status: 'active',
    impressions_count: 4210,
    clicks_count: 312,
  },
  {
    id: 'camp-2',
    clinic_id: 'org-sup-1',
    advertiser_name: 'مكتب الشفاء للمستلزمات الطبية والأجهزة المنزلية',
    org_type: 'supplies_office',
    title_ar: 'تجهيز العيادات والصيدليات بأجهزة الضغط والسكر والعكازات بأسعار الجملة',
    subtitle_ar: 'اطلب مباشرة عبر نظام التوريد B2B في المنصة مع توصيل خلال ٢٤ ساعة.',
    target_audience: 'clinic_owner',
    badge_ar: 'إعلان ممول B2B',
    action_url: '/network',
    call_to_action_ar: 'تصفح كتالوج المكتب الآن',
    disclaimer_ar: 'عروض خاصة للعيادات والمعامل والصيدليات المسجلة.',
    budget_egp: 2500,
    status: 'active',
    impressions_count: 1890,
    clicks_count: 175,
  },
];

const demoRadiologyOrders: RadiologyOrder[] = [
  {
    id: 'rad-ord-1',
    clinic_id: 'org-rad-1',
    order_number: 'RAD-2026-001',
    patient_name: 'سارة عبد الرحمن محمود',
    patient_phone: '01223456789',
    modality: 'ultrasound',
    study_name_ar: 'أشعة موجات فوق صوتية على البطن والحوض',
    referring_doctor: 'د. أحمد مصطفى شريف',
    scheduled_at: new Date().toISOString().slice(0, 16),
    status: 'pending_report',
    radiologist_report: '',
    price_egp: 450,
  },
  {
    id: 'rad-ord-2',
    clinic_id: 'org-rad-1',
    order_number: 'RAD-2026-002',
    patient_name: 'طارق كمال الشناوي',
    patient_phone: '01145678901',
    modality: 'mri',
    study_name_ar: 'رنين مغناطيسي على الفقرات القطنية (MRI Lumbar Spine)',
    referring_doctor: 'د. حازم سمير',
    scheduled_at: new Date().toISOString().slice(0, 16),
    status: 'reported',
    radiologist_report: 'Mild disc bulge at L4-L5 with no significant neural foraminal stenosis.',
    price_egp: 1650,
  },
];

const demoPharmacyDispenses: PharmacyDispense[] = [
  {
    id: 'rx-disp-1',
    clinic_id: 'org-pharm-1',
    dispense_number: 'RX-2026-301',
    patient_name: 'محمد إبراهيم حسن',
    patient_phone: '01019876543',
    prescriber_name: 'د. أحمد مصطفى شريف',
    items_summary: 'Glucophage 1000mg XR (علبتان) + Concor 5mg (علبة)',
    total_egp: 315,
    payment_method: 'cash',
    status: 'dispensed',
    created_at: new Date().toISOString(),
  },
];

// -----------------------------------------------------------------------------
// Provider Profiles & Independent Doctors Directory
// -----------------------------------------------------------------------------

export async function listProviderProfiles(opts?: {
  orgType?: OrgType | 'independent_doctor';
  search?: string;
}): Promise<ProviderProfile[]> {
  let items = [...demoProviders];

  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('provider_profiles')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false });
      if (data && data.length > 0) {
        items = data as ProviderProfile[];
      }
    } catch {
      // Fallback to synthetic seed
    }
  }

  if (opts?.orgType === 'independent_doctor') {
    items = items.filter((p) => p.is_independent_practitioner);
  } else if (opts?.orgType) {
    items = items.filter((p) => p.org_type === opts.orgType);
  }

  if (opts?.search) {
    const q = opts.search.trim().toLowerCase();
    items = items.filter(
      (p) =>
        p.display_name.toLowerCase().includes(q) ||
        p.specialty_ar.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.qualifications_ar.toLowerCase().includes(q)
    );
  }

  return items;
}

export async function upsertOwnProviderProfile(input: {
  displayName: string;
  isIndependentPractitioner: boolean;
  specialtyAr: string;
  qualificationsAr: string;
  bioAr: string;
  addressAr: string;
  city: string;
  phone: string;
  whatsapp: string;
  consultationFeeEgp?: number | null;
  workingHours: string;
}): Promise<ProviderProfile> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول أولاً.');

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('provider_profiles')
      .upsert(
        {
          clinic_id: session.clinic.id,
          org_type: session.clinic.org_type,
          display_name: input.displayName,
          is_independent_practitioner: input.isIndependentPractitioner,
          specialty_ar: input.specialtyAr,
          qualifications_ar: input.qualificationsAr,
          bio_ar: input.bioAr,
          address_ar: input.addressAr,
          city: input.city,
          phone: input.phone,
          whatsapp: input.whatsapp,
          consultation_fee_egp: input.consultationFeeEgp ?? null,
          working_hours: input.workingHours,
          is_published: true,
        },
        { onConflict: 'clinic_id' }
      )
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data as ProviderProfile;
  }

  const existingIdx = demoProviders.findIndex((p) => p.clinic_id === session.clinic.id);
  const record: ProviderProfile = {
    id: existingIdx >= 0 ? demoProviders[existingIdx].id : `prov-${Date.now()}`,
    clinic_id: session.clinic.id,
    org_type: session.clinic.org_type,
    display_name: input.displayName,
    is_independent_practitioner: input.isIndependentPractitioner,
    specialty_ar: input.specialtyAr,
    qualifications_ar: input.qualificationsAr,
    bio_ar: input.bioAr,
    address_ar: input.addressAr,
    city: input.city,
    phone: input.phone,
    whatsapp: input.whatsapp,
    consultation_fee_egp: input.consultationFeeEgp ?? null,
    working_hours: input.workingHours,
    is_published: true,
    is_verified: true,
  };

  if (existingIdx >= 0) demoProviders[existingIdx] = record;
  else demoProviders.unshift(record);
  return record;
}

// -----------------------------------------------------------------------------
// Marketplace Catalog & B2B Supply Orders (Supplies Offices & Pharma)
// -----------------------------------------------------------------------------

export async function listCatalogItems(opts?: {
  clinicId?: string;
  category?: CatalogCategory;
  audience?: 'b2b' | 'patient' | 'all';
}): Promise<MarketplaceCatalogItem[]> {
  let items = [...demoCatalogItems];

  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('marketplace_catalog_items')
        .select('*')
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('created_at', { ascending: false });
      if (data && data.length > 0) {
        items = data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          clinic_id: String(row.clinic_id),
          seller_name: String(row.seller_name ?? 'مورّد معتمد'),
          org_type: (row.org_type as OrgType) || 'supplies_office',
          sku: String(row.sku ?? ''),
          name_ar: String(row.name_ar),
          category: row.category as CatalogCategory,
          description_ar: String(row.description_ar ?? ''),
          unit: String(row.unit ?? 'قطعة'),
          unit_price_egp: Number(row.unit_price_egp),
          min_order_qty: Number(row.min_order_qty ?? 1),
          stock_qty: Number(row.stock_qty ?? 0),
          target_audience: (row.target_audience as 'b2b' | 'patient' | 'all') || 'all',
          is_active: Boolean(row.is_active),
        }));
      }
    } catch {
      // Fallback
    }
  }

  if (opts?.clinicId) items = items.filter((i) => i.clinic_id === opts.clinicId);
  if (opts?.category) items = items.filter((i) => i.category === opts.category);
  if (opts?.audience && opts.audience !== 'all') {
    items = items.filter((i) => i.target_audience === 'all' || i.target_audience === opts.audience);
  }
  return items;
}

export async function createCatalogItem(input: {
  nameAr: string;
  sku?: string;
  category: CatalogCategory;
  descriptionAr: string;
  unit: string;
  unitPriceEgp: number;
  minOrderQty: number;
  stockQty: number;
  targetAudience: 'b2b' | 'patient' | 'all';
}): Promise<MarketplaceCatalogItem> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول أولاً.');

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('marketplace_catalog_items')
      .insert({
        clinic_id: session.clinic.id,
        org_type: session.clinic.org_type,
        sku: input.sku || `SKU-${Date.now().toString().slice(-5)}`,
        name_ar: input.nameAr,
        category: input.category,
        description_ar: input.descriptionAr,
        unit: input.unit,
        unit_price_egp: input.unitPriceEgp,
        min_order_qty: input.minOrderQty,
        stock_qty: input.stockQty,
        target_audience: input.targetAudience,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      ...(data as MarketplaceCatalogItem),
      seller_name: session.clinic.name_ar,
    };
  }

  const created: MarketplaceCatalogItem = {
    id: `cat-${Date.now()}`,
    clinic_id: session.clinic.id,
    seller_name: session.clinic.name_ar,
    org_type: session.clinic.org_type,
    sku: input.sku || `SKU-${Date.now().toString().slice(-5)}`,
    name_ar: input.nameAr,
    category: input.category,
    description_ar: input.descriptionAr,
    unit: input.unit,
    unit_price_egp: input.unitPriceEgp,
    min_order_qty: input.minOrderQty,
    stock_qty: input.stockQty,
    target_audience: input.targetAudience,
    is_active: true,
  };
  demoCatalogItems.unshift(created);
  return created;
}

export async function listB2BSupplyOrders(): Promise<B2BSupplyOrder[]> {
  const session = await getCurrentSession();
  if (!session) return [];

  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('b2b_supply_orders')
        .select('*, b2b_supply_order_items(item_name_ar, quantity, unit_price_egp)')
        .order('created_at', { ascending: false });
      if (data) {
        return data.map((o: Record<string, unknown>) => {
          const items = (o.b2b_supply_order_items as Array<Record<string, unknown>>) || [];
          const first = items[0] || {};
          return {
            id: String(o.id),
            order_number: String(o.order_number),
            buyer_clinic_id: String(o.buyer_clinic_id),
            buyer_name: 'منشأة طالبة',
            seller_clinic_id: String(o.seller_clinic_id),
            seller_name: 'مورد معتمد',
            item_name_ar: String(first.item_name_ar ?? 'طلبية مستلزمات'),
            quantity: Number(first.quantity ?? 1),
            unit_price_egp: Number(first.unit_price_egp ?? o.total_egp),
            total_egp: Number(o.total_egp),
            status: o.status as B2BSupplyOrder['status'],
            delivery_address: String(o.delivery_address ?? ''),
            notes: String(o.notes ?? ''),
            created_at: String(o.created_at),
          };
        });
      }
    } catch {
      // Fallback
    }
  }

  return demoB2BOrders.filter(
    (o) =>
      o.buyer_clinic_id === session.clinic.id ||
      o.seller_clinic_id === session.clinic.id ||
      session.clinic.org_type === 'supplies_office' ||
      session.clinic.org_type === 'pharma_company'
  );
}

export async function createB2BSupplyOrder(input: {
  catalogItemId: string;
  quantity: number;
  deliveryAddress: string;
  notes?: string;
}): Promise<B2BSupplyOrder> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول أولاً.');
  if (input.quantity <= 0) throw new Error('الكمية يجب أن تكون أكبر من صفر.');

  const catalog = await listCatalogItems();
  const item = catalog.find((c) => c.id === input.catalogItemId);
  if (!item) throw new Error('الصنف المطلوب غير موجود في الكتالوج.');

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('create_b2b_supply_order', {
      p_seller_clinic_id: item.clinic_id,
      p_catalog_item_id: item.id,
      p_quantity: input.quantity,
      p_delivery_address: input.deliveryAddress,
      p_notes: input.notes || null,
    });
    if (error) throw new Error(error.message);
    return {
      id: String(data),
      order_number: `PO-${Date.now().toString().slice(-6)}`,
      buyer_clinic_id: session.clinic.id,
      buyer_name: session.clinic.name_ar,
      seller_clinic_id: item.clinic_id,
      seller_name: item.seller_name,
      item_name_ar: item.name_ar,
      quantity: input.quantity,
      unit_price_egp: item.unit_price_egp,
      total_egp: item.unit_price_egp * input.quantity,
      status: 'pending',
      delivery_address: input.deliveryAddress,
      notes: input.notes || '',
      created_at: new Date().toISOString(),
    };
  }

  const order: B2BSupplyOrder = {
    id: `po-${Date.now()}`,
    order_number: `PO-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`,
    buyer_clinic_id: session.clinic.id,
    buyer_name: session.clinic.name_ar,
    seller_clinic_id: item.clinic_id,
    seller_name: item.seller_name,
    item_name_ar: item.name_ar,
    quantity: input.quantity,
    unit_price_egp: item.unit_price_egp,
    total_egp: item.unit_price_egp * input.quantity,
    status: 'pending',
    delivery_address: input.deliveryAddress,
    notes: input.notes || '',
    created_at: new Date().toISOString(),
  };
  demoB2BOrders.unshift(order);
  return order;
}

export async function updateB2BSupplyOrderStatus(
  orderId: string,
  status: B2BSupplyOrder['status']
): Promise<void> {
  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { error } = await supabase.rpc('update_b2b_supply_order_status', {
      p_order_id: orderId,
      p_status: status,
    });
    if (error) throw new Error(error.message);
    return;
  }

  const order = demoB2BOrders.find((o) => o.id === orderId);
  if (!order) throw new Error('أمر التوريد غير موجود.');
  order.status = status;
}

// -----------------------------------------------------------------------------
// Cross-Entity Care Referrals
// -----------------------------------------------------------------------------

export async function listCareReferrals(): Promise<CareReferral[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('care_referrals')
        .select('*')
        .order('created_at', { ascending: false });
      if (data) return data as CareReferral[];
    } catch {
      // Fallback
    }
  }
  return [...demoReferrals];
}

export async function createCareReferral(input: {
  targetClinicId: string;
  targetName: string;
  patientName: string;
  referralType: CareReferral['referral_type'];
  titleAr: string;
  clinicalNotes: string;
}): Promise<CareReferral> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول أولاً.');

  const referral: CareReferral = {
    id: `ref-${Date.now()}`,
    source_clinic_id: session.clinic.id,
    source_name: session.clinic.name_ar,
    target_clinic_id: input.targetClinicId,
    target_name: input.targetName,
    patient_name: input.patientName,
    referral_type: input.referralType,
    title_ar: input.titleAr,
    clinical_notes: input.clinicalNotes,
    result_summary: '',
    patient_consented: true,
    status: 'pending',
    created_at: new Date().toISOString(),
  };

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('care_referrals')
      .insert({
        source_clinic_id: session.clinic.id,
        target_clinic_id: input.targetClinicId,
        patient_name: input.patientName,
        referral_type: input.referralType,
        title_ar: input.titleAr,
        clinical_notes: input.clinicalNotes,
        patient_consented: true,
        status: 'pending',
        created_by: session.user.id,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { ...referral, id: String(data.id) };
  }

  demoReferrals.unshift(referral);
  return referral;
}

export async function updateCareReferralStatus(
  id: string,
  status: CareReferral['status'],
  resultSummary?: string
): Promise<void> {
  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { error } = await supabase
      .from('care_referrals')
      .update({ status, ...(resultSummary ? { result_summary: resultSummary } : {}) })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const ref = demoReferrals.find((r) => r.id === id);
  if (!ref) throw new Error('التحويل غير موجود.');
  ref.status = status;
  if (resultSummary !== undefined) ref.result_summary = resultSummary;
}

// -----------------------------------------------------------------------------
// Medical Offers & Privacy-Safe Advertising Campaigns
// -----------------------------------------------------------------------------

export async function listLiveOffers(opts?: { orgType?: OrgType | 'independent_doctor' }): Promise<LiveMedicalOffer[]> {
  let offers = [...demoOffers];

  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('medical_offers')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (data && data.length > 0) {
        offers = data as LiveMedicalOffer[];
      }
    } catch {
      // Fallback
    }
  }

  if (opts?.orgType === 'independent_doctor') {
    offers = offers.filter((o) => o.is_independent_practitioner);
  } else if (opts?.orgType) {
    offers = offers.filter((o) => o.org_type === opts.orgType);
  }

  return offers;
}

export async function createMedicalOffer(input: {
  titleAr: string;
  descriptionAr: string;
  badgeAr: string;
  originalPriceEgp: number;
  discountedPriceEgp: number;
  validUntil: string;
}): Promise<LiveMedicalOffer> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول أولاً.');

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('medical_offers')
      .insert({
        clinic_id: session.clinic.id,
        org_type: session.clinic.org_type,
        title_ar: input.titleAr,
        description_ar: input.descriptionAr,
        badge_ar: input.badgeAr,
        original_price_egp: input.originalPriceEgp,
        discounted_price_egp: input.discountedPriceEgp,
        valid_until: input.validUntil || null,
        is_active: true,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      ...(data as LiveMedicalOffer),
      provider_name: session.clinic.name_ar,
      is_independent_practitioner: Boolean(session.clinic.is_independent_practitioner),
      phone: '',
      whatsapp: '',
    };
  }

  const offer: LiveMedicalOffer = {
    id: `off-${Date.now()}`,
    clinic_id: session.clinic.id,
    provider_name: session.clinic.name_ar,
    org_type: session.clinic.org_type,
    is_independent_practitioner: Boolean(session.clinic.is_independent_practitioner),
    title_ar: input.titleAr,
    description_ar: input.descriptionAr,
    badge_ar: input.badgeAr || 'عرض جديد',
    original_price_egp: input.originalPriceEgp,
    discounted_price_egp: input.discountedPriceEgp,
    valid_until: input.validUntil || '2026-12-31',
    phone: '01001234567',
    whatsapp: '201001234567',
    is_sponsored: false,
    is_active: true,
  };
  demoOffers.unshift(offer);
  return offer;
}

export async function listLiveAdCampaigns(audience?: 'patient' | 'doctor' | 'clinic_owner' | 'all'): Promise<LiveAdCampaign[]> {
  let campaigns = [...demoAdCampaigns];

  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('ad_campaigns')
        .select('*')
        .order('created_at', { ascending: false });
      if (data && data.length > 0) {
        campaigns = data as LiveAdCampaign[];
      }
    } catch {
      // Fallback
    }
  }

  if (audience && audience !== 'all') {
    campaigns = campaigns.filter(
      (c) => c.status === 'active' && (c.target_audience === 'all' || c.target_audience === audience)
    );
  }
  return campaigns;
}

export async function createAdCampaign(input: {
  titleAr: string;
  subtitleAr: string;
  targetAudience: 'patient' | 'doctor' | 'clinic_owner' | 'all';
  callToActionAr: string;
  actionUrl?: string;
  budgetEgp: number;
  disclaimerAr?: string;
}): Promise<LiveAdCampaign> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول أولاً.');

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('ad_campaigns')
      .insert({
        clinic_id: session.clinic.id,
        advertiser_name: session.clinic.name_ar,
        org_type: session.clinic.org_type,
        title_ar: input.titleAr,
        subtitle_ar: input.subtitleAr,
        target_audience: input.targetAudience,
        badge_ar: 'إعلان ممول',
        action_url: input.actionUrl || '#offers',
        call_to_action_ar: input.callToActionAr || 'اعرف المزيد',
        disclaimer_ar: input.disclaimerAr || 'محتوى إعلاني معلّم بوضوح ومفصول عن السجلات الطبية.',
        budget_egp: input.budgetEgp,
        status: 'active',
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as LiveAdCampaign;
  }

  const camp: LiveAdCampaign = {
    id: `camp-${Date.now()}`,
    clinic_id: session.clinic.id,
    advertiser_name: session.clinic.name_ar,
    org_type: session.clinic.org_type,
    title_ar: input.titleAr,
    subtitle_ar: input.subtitleAr,
    target_audience: input.targetAudience,
    badge_ar: 'إعلان ممول',
    action_url: input.actionUrl || '#offers',
    call_to_action_ar: input.callToActionAr || 'اعرف المزيد',
    disclaimer_ar: input.disclaimerAr || 'محتوى إعلاني معلّم بوضوح ومفصول عن السجلات الطبية.',
    budget_egp: input.budgetEgp,
    status: 'active',
    impressions_count: 1,
    clicks_count: 0,
  };
  demoAdCampaigns.unshift(camp);
  return camp;
}

export async function recordAdEvent(campaignId: string, eventType: 'impression' | 'click'): Promise<void> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      await supabase.rpc('record_ad_event', { p_campaign_id: campaignId, p_event_type: eventType });
    } catch {
      // Non-blocking analytics
    }
    return;
  }

  const camp = demoAdCampaigns.find((c) => c.id === campaignId);
  if (camp) {
    if (eventType === 'impression') camp.impressions_count += 1;
    if (eventType === 'click') camp.clicks_count += 1;
  }
}

// -----------------------------------------------------------------------------
// Radiology Center Operations
// -----------------------------------------------------------------------------

export async function listRadiologyOrders(): Promise<RadiologyOrder[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('radiology_orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (data) return data as RadiologyOrder[];
    } catch {
      // Fallback
    }
  }
  return [...demoRadiologyOrders];
}

export async function createRadiologyOrder(input: {
  patientName: string;
  patientPhone: string;
  modality: RadiologyOrder['modality'];
  studyNameAr: string;
  referringDoctor?: string;
  priceEgp: number;
}): Promise<RadiologyOrder> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول أولاً.');

  const orderNumber = `RAD-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('radiology_orders')
      .insert({
        clinic_id: session.clinic.id,
        order_number: orderNumber,
        patient_name: input.patientName,
        patient_phone: input.patientPhone,
        modality: input.modality,
        study_name_ar: input.studyNameAr,
        referring_doctor: input.referringDoctor || null,
        scheduled_at: new Date().toISOString(),
        status: 'scheduled',
        price_egp: input.priceEgp,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as RadiologyOrder;
  }

  const order: RadiologyOrder = {
    id: `rad-ord-${Date.now()}`,
    clinic_id: session.clinic.id,
    order_number: orderNumber,
    patient_name: input.patientName,
    patient_phone: input.patientPhone,
    modality: input.modality,
    study_name_ar: input.studyNameAr,
    referring_doctor: input.referringDoctor || 'بدون تحويل خارجي',
    scheduled_at: new Date().toISOString().slice(0, 16),
    status: 'scheduled',
    radiologist_report: '',
    price_egp: input.priceEgp,
  };
  demoRadiologyOrders.unshift(order);
  return order;
}

export async function updateRadiologyOrderStatus(
  id: string,
  status: RadiologyOrder['status'],
  radiologistReport?: string
): Promise<void> {
  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { error } = await supabase
      .from('radiology_orders')
      .update({
        status,
        ...(radiologistReport !== undefined ? { radiologist_report: radiologistReport } : {}),
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const order = demoRadiologyOrders.find((r) => r.id === id);
  if (!order) throw new Error('طلب الأشعة غير موجود.');
  order.status = status;
  if (radiologistReport !== undefined) order.radiologist_report = radiologistReport;
}

// -----------------------------------------------------------------------------
// Pharmacy Operations
// -----------------------------------------------------------------------------

export async function listPharmacyDispenses(): Promise<PharmacyDispense[]> {
  if (!(await isDemoSession())) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('pharmacy_dispenses')
        .select('*')
        .order('created_at', { ascending: false });
      if (data) {
        return data.map((d: Record<string, unknown>) => ({
          id: String(d.id),
          clinic_id: String(d.clinic_id),
          dispense_number: String(d.dispense_number),
          patient_name: String(d.patient_name),
          patient_phone: String(d.patient_phone ?? ''),
          prescriber_name: String(d.prescriber_name ?? ''),
          items_summary: Array.isArray(d.items_json)
            ? (d.items_json as Array<{ name?: string }>).map((x) => x.name).join(' + ')
            : 'أصناف دوائية',
          total_egp: Number(d.total_egp),
          payment_method: String(d.payment_method ?? 'cash'),
          status: d.status as PharmacyDispense['status'],
          created_at: String(d.created_at),
        }));
      }
    } catch {
      // Fallback
    }
  }
  return [...demoPharmacyDispenses];
}

export async function createPharmacyDispense(input: {
  patientName: string;
  patientPhone?: string;
  prescriberName?: string;
  itemsSummary: string;
  totalEgp: number;
  paymentMethod: string;
}): Promise<PharmacyDispense> {
  const session = await getCurrentSession();
  if (!session) throw new Error('يرجى تسجيل الدخول أولاً.');

  const dispenseNumber = `RX-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;

  if (!(await isDemoSession())) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('pharmacy_dispenses')
      .insert({
        clinic_id: session.clinic.id,
        dispense_number: dispenseNumber,
        patient_name: input.patientName,
        patient_phone: input.patientPhone || null,
        prescriber_name: input.prescriberName || null,
        items_json: [{ name: input.itemsSummary }],
        total_egp: input.totalEgp,
        payment_method: input.paymentMethod,
        status: 'dispensed',
        dispensed_by: session.user.id,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      id: String(data.id),
      clinic_id: session.clinic.id,
      dispense_number: dispenseNumber,
      patient_name: input.patientName,
      patient_phone: input.patientPhone || '',
      prescriber_name: input.prescriberName || '',
      items_summary: input.itemsSummary,
      total_egp: input.totalEgp,
      payment_method: input.paymentMethod,
      status: 'dispensed',
      created_at: String(data.created_at),
    };
  }

  const record: PharmacyDispense = {
    id: `rx-disp-${Date.now()}`,
    clinic_id: session.clinic.id,
    dispense_number: dispenseNumber,
    patient_name: input.patientName,
    patient_phone: input.patientPhone || '',
    prescriber_name: input.prescriberName || 'صرف مباشر (OTC)',
    items_summary: input.itemsSummary,
    total_egp: input.totalEgp,
    payment_method: input.paymentMethod,
    status: 'dispensed',
    created_at: new Date().toISOString(),
  };
  demoPharmacyDispenses.unshift(record);
  return record;
}
