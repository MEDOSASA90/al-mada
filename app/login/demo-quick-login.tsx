'use client';

import { useState } from 'react';
import { type OrgType } from '@/lib/organizations';
import { getDefaultHomeForUser } from '@/lib/rbac';

export function DemoQuickLogin() {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  function selectAndEnter(key: string, role: string, orgType: OrgType) {
    setSelectedKey(key);
    document.cookie = `almada_demo_role=${role}; path=/; max-age=86400; SameSite=Lax`;
    document.cookie = `almada_demo_org_type=${orgType}; path=/; max-age=86400; SameSite=Lax`;
    window.location.href = getDefaultHomeForUser(role, orgType);
  }

  const demoAccounts: Array<{
    key: string;
    role: string;
    orgType: OrgType;
    title: string;
    subtitle: string;
    badge: string;
    color: string;
  }> = [
    {
      key: 'clinic-owner',
      role: 'clinic_owner',
      orgType: 'clinic',
      title: '👑 مالك العيادة / المركز الطبي',
      subtitle: 'إدارة كاملة للعيادة · المواعيد، الكشوفات، الحسابات، الطاقم، والتوريد',
      badge: 'عيادة',
      color: 'border-amber-300 bg-amber-50/70 hover:bg-amber-100/80 text-amber-950',
    },
    {
      key: 'doctor',
      role: 'doctor',
      orgType: 'clinic',
      title: '🩺 الطبيب المعالج (شاشة الكشف فقط)',
      subtitle: 'كشوفات اليوم، الروشتة الذكية، التحويلات، وأتعابه الخاصة بدون الإدارة',
      badge: 'دكتور',
      color: 'border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-950',
    },
    {
      key: 'receptionist',
      role: 'receptionist',
      orgType: 'clinic',
      title: '📋 موظف الاستقبال (بدون الملف الطبي)',
      subtitle: 'المواعيد، تسجيل المرضى الأساسي، الطابور، وطلبات ربط البوابة فقط',
      badge: 'استقبال',
      color: 'border-sky-300 bg-sky-50/70 hover:bg-sky-100/80 text-sky-950',
    },
    {
      key: 'accountant',
      role: 'accountant',
      orgType: 'clinic',
      title: '💳 الكاشير والمحاسب',
      subtitle: 'الفواتير، التحصيل، المصروفات، وتقفيل الوردية فقط',
      badge: 'كاشير',
      color: 'border-indigo-300 bg-indigo-50/70 hover:bg-indigo-100/80 text-indigo-950',
    },
    {
      key: 'lab-owner',
      role: 'clinic_owner',
      orgType: 'lab',
      title: '🔬 صاحب / مدير معمل تحاليل (LIMS)',
      subtitle: 'إدارة المعمل كاملة: العينات، الباركود، الأجهزة، النتائج، المخزون والحسابات',
      badge: 'معمل',
      color: 'border-cyan-300 bg-cyan-50/70 hover:bg-cyan-100/80 text-cyan-950',
    },
    {
      key: 'radiology-owner',
      role: 'clinic_owner',
      orgType: 'radiology',
      title: '🩻 مدير مركز أشعة وتصوير',
      subtitle: 'جدولة الرنين والمقطعية والسونار، تقارير الأشعة، التحويلات، والمخزون',
      badge: 'أشعة',
      color: 'border-violet-300 bg-violet-50/70 hover:bg-violet-100/80 text-violet-950',
    },
    {
      key: 'pharmacy-owner',
      role: 'clinic_owner',
      orgType: 'pharmacy',
      title: '💊 مدير صيدلية معتمدة',
      subtitle: 'صرف الروشتات، مخزون الأدوية، الكاشير، وطلبات التوريد من المكاتب والشركات',
      badge: 'صيدلية',
      color: 'border-teal-300 bg-teal-50/70 hover:bg-teal-100/80 text-teal-950',
    },
    {
      key: 'supplies-office',
      role: 'clinic_owner',
      orgType: 'supplies_office',
      title: '🩹 مكتب / محل مستلزمات طبية صغيرة',
      subtitle: 'أجهزة ضغط وسكر وعكازات ومستهلكات · كتالوج وطلبات توريد للعيادات والصيدليات',
      badge: 'مستلزمات',
      color: 'border-orange-300 bg-orange-50/70 hover:bg-orange-100/80 text-orange-950',
    },
    {
      key: 'pharma-company',
      role: 'clinic_owner',
      orgType: 'pharma_company',
      title: '🏭 شركة أدوية وتوريد كبرى (B2B)',
      subtitle: 'كتالوج الجملة، عقود التوريد، والحملات الإعلانية الموجهة',
      badge: 'شركة أدوية',
      color: 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-900',
    },
    {
      key: 'patient',
      role: 'patient',
      orgType: 'clinic',
      title: '🛡️ حساب مريض (بوابة معزولة بالكامل)',
      subtitle: 'ملفه الصحي فقط، عروض الأطباء الأفراد والمراكز، والتواصل والواتساب والإعلانات',
      badge: 'مريض',
      color: 'border-rose-300 bg-rose-50/70 hover:bg-rose-100/80 text-rose-950',
    },
  ];

  return (
    <div className="space-y-3 pt-3 border-t border-slate-200">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-slate-700">
          🚀 الدخول الفوري لأي كيان أو دور في المنظومة:
        </p>
        {selectedKey && <span className="text-xs text-teal-700 animate-pulse font-medium">جارٍ فتح المساحة…</span>}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {demoAccounts.map((acc) => (
          <button
            key={acc.key}
            type="button"
            disabled={Boolean(selectedKey)}
            onClick={() => selectAndEnter(acc.key, acc.role, acc.orgType)}
            className={`w-full text-right p-2.5 rounded-xl border text-xs transition flex items-center justify-between gap-2 shadow-2xs ${acc.color} ${
              selectedKey === acc.key ? 'ring-2 ring-teal-600' : ''
            }`}
          >
            <div className="min-w-0">
              <div className="font-bold text-xs text-slate-900 truncate">{acc.title}</div>
              <div className="text-slate-600 text-[11px] mt-0.5 line-clamp-2">{acc.subtitle}</div>
            </div>
            <span className="shrink-0 rounded-md bg-white/85 px-2 py-1 text-[10px] font-bold shadow-2xs">
              {selectedKey === acc.key ? 'جارٍ…' : `${acc.badge} ➔`}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
