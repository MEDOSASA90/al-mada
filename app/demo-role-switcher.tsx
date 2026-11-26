'use client';

import { useState } from 'react';
import { ORG_TYPE_CONFIG, type OrgType } from '@/lib/organizations';
import { getDefaultHomeForUser, getRoleLabelAr } from '@/lib/rbac';

export function DemoRoleSwitcher({
  currentRole,
  currentOrgType = 'clinic',
}: {
  currentRole: string;
  currentOrgType?: OrgType;
}) {
  const [switching, setSwitching] = useState(false);

  function switchContext(role: string, orgType: OrgType) {
    setSwitching(true);
    document.cookie = `almada_demo_role=${role}; path=/; max-age=86400; SameSite=Lax`;
    document.cookie = `almada_demo_org_type=${orgType}; path=/; max-age=86400; SameSite=Lax`;
    window.location.href = getDefaultHomeForUser(role, orgType);
  }

  const orgTypes = Object.values(ORG_TYPE_CONFIG);
  const currentOrgConfig = ORG_TYPE_CONFIG[currentOrgType] ?? ORG_TYPE_CONFIG.clinic;
  const rolesForOrg = [...currentOrgConfig.availableStaffRoles, 'patient'];

  return (
    <div className="space-y-2 pt-2 border-t border-teal-200/60 mt-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-bold text-teal-950 ml-1">نوع المنشأة:</span>
        {orgTypes.map((org) => {
          const active = currentOrgType === org.type && currentRole !== 'patient';
          return (
            <button
              key={org.type}
              type="button"
              disabled={switching || active}
              onClick={() => switchContext('clinic_owner', org.type)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                active
                  ? 'bg-slate-900 text-white cursor-default'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
              title={org.descriptionAr}
            >
              {org.icon} {org.shortLabelAr}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-bold text-teal-900 ml-1">الدور الوظيفي (فصل الشاشات):</span>
        {rolesForOrg.map((roleId) => {
          const active = currentRole === roleId;
          return (
            <button
              key={roleId}
              type="button"
              disabled={switching || active}
              onClick={() => switchContext(roleId, currentOrgType)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                active
                  ? 'bg-teal-900 text-white cursor-default'
                  : 'bg-white text-slate-700 hover:bg-teal-100 hover:text-teal-950 border border-teal-200'
              }`}
            >
              {roleId === 'patient' ? '🛡️ ' : ''}
              {getRoleLabelAr(roleId)}
            </button>
          );
        })}
        {switching && <span className="text-xs text-teal-700 animate-pulse font-medium">جارٍ التحويل…</span>}
      </div>
    </div>
  );
}
