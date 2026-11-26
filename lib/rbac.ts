/**
 * Al-Mada Role-Based Workspace Access Control (RBAC) & Navigation Router
 *
 * Pure module (safe for Edge Middleware, Server Components, Client Components, and Jest).
 * Ensures every user only sees and accesses the routes strictly belonging to their role & entity type.
 */

import { type OrgType } from './organizations';

export const VALID_DEMO_ROLES = [
  'clinic_owner',
  'clinic_admin',
  'doctor',
  'visiting_doctor',
  'nurse',
  'receptionist',
  'accountant',
  'inventory_manager',
  'lab_technician',
  'radiology_technician',
  'pharmacist',
  'sales_rep',
  'patient',
] as const;

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  description: string;
};

export type RoleWorkspacePolicy = {
  homePath: string;
  allowedPrefixes: string[];
  navItems: NavItem[];
};

const ROLE_LABELS_AR: Record<string, string> = {
  super_admin: 'مدير المنصة',
  clinic_owner: 'مالك المنشأة',
  clinic_admin: 'مدير المنشأة',
  doctor: 'طبيب',
  visiting_doctor: 'طبيب زائر',
  nurse: 'تمريض',
  receptionist: 'استقبال',
  accountant: 'محاسب / كاشير',
  inventory_manager: 'مسؤول المخزون والعهدة',
  lab_technician: 'أخصائي تحاليل طبية',
  radiology_technician: 'أخصائي أشعة',
  pharmacist: 'صيدلي',
  sales_rep: 'مسؤول مبيعات وتوريد',
  patient: 'مريض',
};

export function getRoleLabelAr(role: string): string {
  return ROLE_LABELS_AR[role] ?? role;
}

const ALL_NAV_CATALOG: Record<string, NavItem> = {
  home: { href: '/', label: 'لوحة الإدارة', icon: '🏠', description: 'الملخص والمؤشرات' },
  appointments: { href: '/appointments', label: 'المواعيد', icon: '📅', description: 'حجز وتنظيم الكشوفات' },
  patients: { href: '/patients', label: 'المرضى', icon: '👥', description: 'الملفات والبيانات' },
  queue: { href: '/queue', label: 'طابور الانتظار', icon: '📢', description: 'استدعاء الأدوار' },
  clinical: { href: '/clinical', label: 'الكشف والروشتة', icon: '🩺', description: 'كشوفات اليوم والروشتة' },
  billing: { href: '/billing', label: 'الحسابات والكاشير', icon: '💳', description: 'فواتير ومصروفات ووردية' },
  doctorBilling: { href: '/billing', label: 'أتعابي وحساباتي', icon: '💳', description: 'مستحقاتي من الكشوفات' },
  lab: { href: '/lab', label: 'معمل التحاليل', icon: '🔬', description: 'عينات ونتائج وباركود' },
  radiology: { href: '/radiology', label: 'مركز الأشعة', icon: '🩻', description: 'فحوصات وتقارير الأشعة' },
  pharmacy: { href: '/pharmacy', label: 'الصيدلية', icon: '💊', description: 'صرف الروشتات والدواء' },
  supplies: { href: '/supplies', label: 'إدارة التوريد والكتالوج', icon: '🩹', description: 'منتجات وطلبات B2B' },
  packages: { href: '/packages', label: 'باقات الجلسات', icon: '🎁', description: 'متابعة الباقات' },
  inventory: { href: '/inventory', label: 'المخزون والعهدة', icon: '📦', description: 'أرصدة ونواقص وصرف' },
  network: { href: '/network', label: 'الشبكة والعروض والإعلانات', icon: '🌐', description: 'توريد B2B، تحويلات، عروض وإعلانات' },
  insurance: { href: '/insurance', label: 'التأمين والمطالبات', icon: '🛡️', description: 'بوالص التأمين والموافقات' },
  telemedicine: { href: '/telemedicine', label: 'الاستشارات المرئية', icon: '📹', description: 'كشف عن بُعد بالفيديو' },
  settings: { href: '/settings', label: 'الإعدادات', icon: '⚙️', description: 'الطاقم والفروع والاشتراك' },
  portal: { href: '/portal', label: 'بوابة المريض', icon: '🛡️', description: 'ملفي الصحي والعروض' },
};

function navList(keys: Array<keyof typeof ALL_NAV_CATALOG>): NavItem[] {
  return keys.map((k) => ALL_NAV_CATALOG[k]);
}

/**
 * Resolve exact workspace policy for a given (role, orgType).
 */
export function getWorkspacePolicy(role: string, orgType: OrgType = 'clinic'): RoleWorkspacePolicy {
  // 1. Patient is strictly isolated to /portal ONLY
  if (role === 'patient') {
    return {
      homePath: '/portal',
      allowedPrefixes: ['/portal'],
      navItems: navList(['portal']),
    };
  }

  // 2. Specialized operational roles (across any entity)
  if (role === 'doctor' || role === 'visiting_doctor') {
    if (orgType === 'radiology') {
      return {
        homePath: '/radiology',
        allowedPrefixes: ['/radiology', '/patients', '/billing', '/network'],
        navItems: navList(['radiology', 'patients', 'doctorBilling', 'network']),
      };
    }
    return {
      homePath: '/clinical',
      allowedPrefixes: ['/clinical', '/appointments', '/patients', '/queue', '/billing', '/network', '/telemedicine'],
      navItems: navList(['clinical', 'appointments', 'patients', 'queue', 'telemedicine', 'doctorBilling', 'network']),
    };
  }

  if (role === 'nurse') {
    return {
      homePath: '/queue',
      allowedPrefixes: ['/queue', '/appointments', '/patients'],
      navItems: navList(['queue', 'appointments', 'patients']),
    };
  }

  if (role === 'receptionist') {
    const basePrefixes = ['/appointments', '/patients', '/queue', '/settings/patient-links'];
    const baseNav: Array<keyof typeof ALL_NAV_CATALOG> = ['appointments', 'patients', 'queue'];
    if (orgType === 'lab') {
      basePrefixes.push('/lab');
      baseNav.push('lab');
    } else if (orgType === 'radiology') {
      basePrefixes.push('/radiology');
      baseNav.push('radiology');
    }
    return {
      homePath: orgType === 'lab' ? '/lab' : orgType === 'radiology' ? '/radiology' : '/appointments',
      allowedPrefixes: basePrefixes,
      navItems: navList(baseNav),
    };
  }

  if (role === 'accountant') {
    return {
      homePath: '/billing',
      allowedPrefixes: ['/billing', '/packages', '/inventory', '/network', '/insurance'],
      navItems: navList(['billing', 'insurance', 'packages', 'inventory', 'network']),
    };
  }

  if (role === 'inventory_manager') {
    const prefixes = ['/inventory', '/packages', '/network'];
    const nav: Array<keyof typeof ALL_NAV_CATALOG> = ['inventory', 'packages', 'network'];
    if (orgType === 'supplies_office' || orgType === 'pharma_company') {
      prefixes.push('/supplies');
      nav.unshift('supplies');
    }
    return {
      homePath: orgType === 'supplies_office' || orgType === 'pharma_company' ? '/supplies' : '/inventory',
      allowedPrefixes: prefixes,
      navItems: navList(nav),
    };
  }

  if (role === 'lab_technician') {
    return {
      homePath: '/lab',
      allowedPrefixes: ['/lab', '/queue', '/inventory', '/network'],
      navItems: navList(['lab', 'queue', 'inventory', 'network']),
    };
  }

  if (role === 'radiology_technician') {
    return {
      homePath: '/radiology',
      allowedPrefixes: ['/radiology', '/queue', '/inventory', '/network'],
      navItems: navList(['radiology', 'queue', 'inventory', 'network']),
    };
  }

  if (role === 'pharmacist') {
    return {
      homePath: '/pharmacy',
      allowedPrefixes: ['/pharmacy', '/inventory', '/billing', '/network', '/insurance'],
      navItems: navList(['pharmacy', 'inventory', 'billing', 'insurance', 'network']),
    };
  }

  if (role === 'sales_rep') {
    return {
      homePath: '/supplies',
      allowedPrefixes: ['/supplies', '/inventory', '/billing', '/network'],
      navItems: navList(['supplies', 'inventory', 'billing', 'network']),
    };
  }

  // 3. Entity Owners & Admins (customized by their entity type)
  switch (orgType) {
    case 'lab':
      return {
        homePath: '/lab',
        allowedPrefixes: ['/', '/lab', '/patients', '/queue', '/billing', '/inventory', '/network', '/insurance', '/settings'],
        navItems: navList(['lab', 'patients', 'queue', 'billing', 'insurance', 'inventory', 'network', 'settings']),
      };
    case 'radiology':
      return {
        homePath: '/radiology',
        allowedPrefixes: ['/', '/radiology', '/patients', '/queue', '/billing', '/inventory', '/network', '/insurance', '/settings'],
        navItems: navList(['radiology', 'patients', 'queue', 'billing', 'insurance', 'inventory', 'network', 'settings']),
      };
    case 'pharmacy':
      return {
        homePath: '/pharmacy',
        allowedPrefixes: ['/', '/pharmacy', '/inventory', '/billing', '/network', '/insurance', '/settings'],
        navItems: navList(['pharmacy', 'inventory', 'billing', 'insurance', 'network', 'settings']),
      };
    case 'supplies_office':
    case 'pharma_company':
      return {
        homePath: '/supplies',
        allowedPrefixes: ['/', '/supplies', '/inventory', '/billing', '/network', '/settings'],
        navItems: navList(['supplies', 'inventory', 'billing', 'network', 'settings']),
      };
    case 'clinic':
    default:
      return {
        homePath: '/',
        allowedPrefixes: [
          '/',
          '/appointments',
          '/patients',
          '/queue',
          '/clinical',
          '/telemedicine',
          '/billing',
          '/insurance',
          '/lab',
          '/packages',
          '/inventory',
          '/network',
          '/settings',
          '/portal',
        ],
        navItems: navList([
          'home',
          'appointments',
          'patients',
          'queue',
          'clinical',
          'telemedicine',
          'billing',
          'insurance',
          'packages',
          'inventory',
          'network',
          'settings',
        ]),
      };
  }
}

export function getDefaultHomeForUser(role: string, orgType: OrgType = 'clinic'): string {
  return getWorkspacePolicy(role, orgType).homePath;
}

export function getAuthorizedNavItems(role: string, orgType: OrgType = 'clinic'): NavItem[] {
  return getWorkspacePolicy(role, orgType).navItems;
}

export function canAccessRoute(role: string, orgType: OrgType, pathname: string): boolean {
  const policy = getWorkspacePolicy(role, orgType);
  if (pathname === '/') {
    return policy.allowedPrefixes.includes('/');
  }
  return policy.allowedPrefixes.some(
    (prefix) => prefix !== '/' && (pathname === prefix || pathname.startsWith(`${prefix}/`))
  );
}
