/**
 * Al-Mada Multi-Entity Organization Registry
 *
 * Defines the 6 supported healthcare & supply entities on the unified SaaS platform:
 * 1. clinic          — عيادة / مركز طبي / طبيب فردي مستقل
 * 2. lab             — معمل تحاليل طبية (LIMS)
 * 3. radiology       — مركز أشعة وتشخيص تصويري
 * 4. pharmacy        — صيدلية معتمدة
 * 5. supplies_office — مركز أو محل مستلزمات طبية صغيرة (أجهزة ضغط، سكر، عكازات، مستهلكات)
 * 6. pharma_company  — شركة أدوية أو مورد مستلزمات كبرى (B2B Wholesale)
 */

export type OrgType =
  | 'clinic'
  | 'lab'
  | 'radiology'
  | 'pharmacy'
  | 'supplies_office'
  | 'pharma_company';

export type OrgTypeConfig = {
  type: OrgType;
  labelAr: string;
  shortLabelAr: string;
  descriptionAr: string;
  icon: string;
  defaultHomePath: string;
  availableStaffRoles: string[];
  coreModules: string[];
};

export const ORG_TYPE_CONFIG: Record<OrgType, OrgTypeConfig> = {
  clinic: {
    type: 'clinic',
    labelAr: 'عيادة / مركز طبي / طبيب فردي',
    shortLabelAr: 'عيادة طبية',
    descriptionAr: 'إدارة المواعيد، الطابور، الكشف والروشتة الإلكترونية، الفواتير، المخزون، والباقات.',
    icon: '🩺',
    defaultHomePath: '/',
    availableStaffRoles: ['clinic_owner', 'clinic_admin', 'doctor', 'visiting_doctor', 'nurse', 'receptionist', 'accountant', 'inventory_manager'],
    coreModules: ['appointments', 'patients', 'queue', 'clinical', 'billing', 'packages', 'inventory', 'network'],
  },
  lab: {
    type: 'lab',
    labelAr: 'معمل تحاليل طبية (LIMS)',
    shortLabelAr: 'معمل تحاليل',
    descriptionAr: 'دورة حياة العينات والباركود، الأجهزة ومراقبة الجودة، السحب المنزلي، تقارير QR، والمخزون.',
    icon: '🔬',
    defaultHomePath: '/lab',
    availableStaffRoles: ['clinic_owner', 'clinic_admin', 'lab_technician', 'receptionist', 'accountant', 'inventory_manager'],
    coreModules: ['lab', 'patients', 'queue', 'billing', 'inventory', 'network'],
  },
  radiology: {
    type: 'radiology',
    labelAr: 'مركز أشعة وتشخيص تصويري',
    shortLabelAr: 'مركز أشعة',
    descriptionAr: 'جدولة أجهزة الرنين والمقطعية والسونار، تقارير الأشعة المعتمدة، استقبال التحويلات، والحسابات.',
    icon: '🩻',
    defaultHomePath: '/radiology',
    availableStaffRoles: ['clinic_owner', 'clinic_admin', 'radiology_technician', 'doctor', 'receptionist', 'accountant', 'inventory_manager'],
    coreModules: ['radiology', 'patients', 'queue', 'billing', 'inventory', 'network'],
  },
  pharmacy: {
    type: 'pharmacy',
    labelAr: 'صيدلية معتمدة',
    shortLabelAr: 'صيدلية',
    descriptionAr: 'صرف الروشتات الإلكترونية، مخزون الأدوية وتواريخ الصلاحية، الكاشير، وطلب النواقص من الموردين.',
    icon: '💊',
    defaultHomePath: '/pharmacy',
    availableStaffRoles: ['clinic_owner', 'clinic_admin', 'pharmacist', 'accountant', 'inventory_manager'],
    coreModules: ['pharmacy', 'billing', 'inventory', 'network'],
  },
  supplies_office: {
    type: 'supplies_office',
    labelAr: 'مكتب / محل مستلزمات طبية صغيرة',
    shortLabelAr: 'مستلزمات طبية',
    descriptionAr: 'توريد أجهزة الضغط والسكر والعكازات والمستهلكات الطبية للعيادات والصيدليات والمرضى.',
    icon: '🩹',
    defaultHomePath: '/supplies',
    availableStaffRoles: ['clinic_owner', 'clinic_admin', 'sales_rep', 'inventory_manager', 'accountant'],
    coreModules: ['supplies', 'inventory', 'billing', 'network'],
  },
  pharma_company: {
    type: 'pharma_company',
    labelAr: 'شركة أدوية ومستلزمات كبرى (B2B)',
    shortLabelAr: 'شركة أدوية وتوريد',
    descriptionAr: 'كتالوج الجملة، إدارة طلبات التوريد من العيادات والصيدليات والمعامل، الحملات الإعلانية، والحسابات.',
    icon: '🏭',
    defaultHomePath: '/supplies',
    availableStaffRoles: ['clinic_owner', 'clinic_admin', 'sales_rep', 'inventory_manager', 'accountant'],
    coreModules: ['supplies', 'inventory', 'billing', 'network'],
  },
};

export function isValidOrgType(value: string | undefined | null): value is OrgType {
  return Boolean(value && value in ORG_TYPE_CONFIG);
}

export function getOrgConfig(orgType: OrgType | string | undefined | null): OrgTypeConfig {
  if (isValidOrgType(orgType)) {
    return ORG_TYPE_CONFIG[orgType];
  }
  return ORG_TYPE_CONFIG.clinic;
}
