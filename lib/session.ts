import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';
import { DEMO_CLINIC, DEMO_USER, DEMO_DOCTORS } from './demo-data';
import { isValidOrgType, type OrgType } from './organizations';
import { canAccessRoute, getDefaultHomeForUser, VALID_DEMO_ROLES } from './rbac';

export type CurrentSession = {
  user: { id: string; email: string };
  membership: { clinic_id: string; role: string };
  clinic: {
    name: string;
    name_ar: string;
    id: string;
    org_type: OrgType;
    is_independent_practitioner?: boolean;
  };
  isDemo: boolean;
};

const DEMO_ORG_NAMES: Record<OrgType, { id: string; name: string; name_ar: string }> = {
  clinic: { id: DEMO_CLINIC.id, name: DEMO_CLINIC.name, name_ar: DEMO_CLINIC.name_ar },
  lab: { id: 'org-lab-1', name: 'Al-Mada Precision Lab', name_ar: 'معمل المدى للتحاليل الطبية' },
  radiology: { id: 'org-rad-1', name: 'Al-Mada Scan Center', name_ar: 'مركز المدى للأشعة والتصوير' },
  pharmacy: { id: 'org-pharm-1', name: 'Al-Mada Care Pharmacy', name_ar: 'صيدلية المدى المعتمدة' },
  supplies_office: { id: 'org-sup-1', name: 'El-Shifa Medical Supplies', name_ar: 'مكتب الشفاء للمستلزمات الطبية' },
  pharma_company: { id: 'org-pharma-1', name: 'Al-Mada Pharma Distribution', name_ar: 'شركة المدى للأدوية والتوريد' },
};

export async function isDemoSession(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const demoRoleCookie = cookieStore.get('almada_demo_role')?.value;
    if (demoRoleCookie && (VALID_DEMO_ROLES as readonly string[]).includes(demoRoleCookie)) {
      return true;
    }
  } catch {
    // Outside of request context (e.g. Jest runner or scripts)
  }
  return !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}

export async function getCurrentSession(): Promise<CurrentSession | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let demoRoleCookie: string | undefined;
  let demoOrgCookie: string | undefined;

  try {
    const cookieStore = await cookies();
    demoRoleCookie = cookieStore.get('almada_demo_role')?.value;
    demoOrgCookie = cookieStore.get('almada_demo_org_type')?.value;
  } catch {
    // Outside of request context
  }

  const demoOrgType: OrgType = isValidOrgType(demoOrgCookie) ? demoOrgCookie : 'clinic';
  const demoOrgInfo = DEMO_ORG_NAMES[demoOrgType];

  // 1. Explicit Demo Role Cookie takes immediate precedence (works on Vercel and local)
  if (demoRoleCookie && (VALID_DEMO_ROLES as readonly string[]).includes(demoRoleCookie)) {
    const role = demoRoleCookie;
    const emailMap: Record<string, string> = {
      receptionist: 'reception@almada.eg',
      doctor: DEMO_DOCTORS[0].email,
      visiting_doctor: DEMO_DOCTORS[1]?.email || DEMO_DOCTORS[0].email,
      nurse: 'nurse@almada.eg',
      accountant: 'finance@almada.eg',
      inventory_manager: 'inventory@almada.eg',
      lab_technician: 'lab@almada.eg',
      radiology_technician: 'radiology@almada.eg',
      pharmacist: 'pharmacy@almada.eg',
      sales_rep: 'supplies@almada.eg',
      patient: 'patient@almada.eg',
    };

    const email = emailMap[role] || DEMO_USER.email;
    const userId = role === 'doctor' ? DEMO_DOCTORS[0].id : DEMO_USER.id;

    return {
      user: { id: userId, email },
      membership: { clinic_id: demoOrgInfo.id, role },
      clinic: {
        id: demoOrgInfo.id,
        name: demoOrgInfo.name,
        name_ar: demoOrgInfo.name_ar,
        org_type: demoOrgType,
        is_independent_practitioner: false,
      },
      isDemo: true,
    };
  }

  // 2. Offline / Demo mode when Supabase is not configured
  if (!url || !key) {
    return {
      user: { id: DEMO_USER.id, email: DEMO_USER.email },
      membership: { clinic_id: demoOrgInfo.id, role: DEMO_USER.role },
      clinic: {
        id: demoOrgInfo.id,
        name: demoOrgInfo.name,
        name_ar: demoOrgInfo.name_ar,
        org_type: demoOrgType,
        is_independent_practitioner: false,
      },
      isDemo: true,
    };
  }

  // 3. Cloud Supabase authentication
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: membership } = await supabase
      .from('user_clinic_memberships')
      .select('clinic_id, role')
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('is_primary', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!membership) {
      const { data: patientLink } = await supabase
        .from('patients')
        .select('id, clinic_id')
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .limit(1)
        .maybeSingle();

      if (patientLink) {
        return {
          user: { id: user.id, email: user.email ?? '' },
          membership: { clinic_id: patientLink.clinic_id, role: 'patient' },
          clinic: {
            id: patientLink.clinic_id,
            name: 'Patient Portal',
            name_ar: 'بوابة المريض',
            org_type: 'clinic',
          },
          isDemo: false,
        };
      }
      return null;
    }

    const { data: clinic } = await supabase
      .from('clinics')
      .select('name, name_ar, org_type, is_independent_practitioner')
      .eq('id', membership.clinic_id)
      .maybeSingle();

    const resolvedOrgType: OrgType = isValidOrgType(clinic?.org_type) ? clinic.org_type : 'clinic';

    return {
      user: { id: user.id, email: user.email ?? '' },
      membership: { clinic_id: membership.clinic_id, role: membership.role },
      clinic: {
        id: membership.clinic_id,
        name: clinic?.name || 'My Organization',
        name_ar: clinic?.name_ar || clinic?.name || 'منشأتي',
        org_type: resolvedOrgType,
        is_independent_practitioner: Boolean(clinic?.is_independent_practitioner),
      },
      isDemo: false,
    };
  } catch {
    return {
      user: { id: DEMO_USER.id, email: DEMO_USER.email },
      membership: { clinic_id: DEMO_CLINIC.id, role: DEMO_USER.role },
      clinic: {
        id: DEMO_CLINIC.id,
        name: DEMO_CLINIC.name,
        name_ar: DEMO_CLINIC.name_ar,
        org_type: 'clinic',
        is_independent_practitioner: false,
      },
      isDemo: true,
    };
  }
}

/**
 * Server Component route guard: verifies session & strict role/entity authorization.
 */
export async function requireWorkspaceAccess(pathname: string): Promise<CurrentSession> {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const role = session.membership.role;
  const orgType = session.clinic.org_type ?? 'clinic';

  if (!canAccessRoute(role, orgType, pathname)) {
    redirect(getDefaultHomeForUser(role, orgType));
  }

  return session;
}
