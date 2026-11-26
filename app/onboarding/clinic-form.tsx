'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/browser';
import { ORG_TYPE_CONFIG, type OrgType } from '@/lib/organizations';
import { getDefaultHomeForUser } from '@/lib/rbac';

export function ClinicForm() {
  const router = useRouter();
  const [orgType, setOrgType] = useState<OrgType>('clinic');
  const [isIndependent, setIsIndependent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(formData: FormData) {
    setBusy(true);
    setError('');
    const name = String(formData.get('name') ?? '').trim();
    const slug = String(formData.get('slug') ?? '').trim().toLowerCase();
    const phone = String(formData.get('phone') ?? '').trim();
    const whatsapp = String(formData.get('whatsapp') ?? '').trim();
    const city = String(formData.get('city') ?? '').trim();
    const specialties = String(formData.get('specialties') ?? '').trim();
    const qualifications = String(formData.get('qualifications') ?? '').trim();

    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc('create_organization_for_current_user', {
      p_name: name,
      p_slug: slug,
      p_org_type: orgType,
      p_is_independent: orgType === 'clinic' ? isIndependent : false,
      p_phone: phone || null,
      p_whatsapp: whatsapp || null,
      p_city: city || null,
      p_specialties: specialties || null,
      p_qualifications: qualifications || null,
    });

    if (rpcError) {
      // Backward compatibility fallback if migration 0014 hasn't been applied yet
      if (rpcError.message.includes('create_organization_for_current_user')) {
        const { error: legacyErr } = await supabase.rpc('create_clinic_for_current_user', {
          p_name: name,
          p_slug: slug,
        });
        if (legacyErr) {
          setError(legacyErr.message);
          setBusy(false);
          return;
        }
      } else {
        setError(rpcError.message);
        setBusy(false);
        return;
      }
    }

    router.replace(getDefaultHomeForUser('clinic_owner', orgType));
    router.refresh();
  }

  return (
    <form action={submit} className="space-y-4">
      <div>
        <span className="block text-sm font-semibold text-slate-800 mb-2">اختر نوع الكيان الطبي أو التجاري</span>
        <div className="grid gap-2 sm:grid-cols-2">
          {Object.values(ORG_TYPE_CONFIG).map((cfg) => (
            <button
              key={cfg.type}
              type="button"
              onClick={() => setOrgType(cfg.type)}
              className={`rounded-xl border p-3 text-right transition ${
                orgType === cfg.type
                  ? 'border-teal-700 bg-teal-50 ring-2 ring-teal-600/30'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="font-bold text-sm text-slate-900">
                {cfg.icon} {cfg.shortLabelAr}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">{cfg.descriptionAr}</div>
            </button>
          ))}
        </div>
      </div>

      {orgType === 'clinic' && (
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={isIndependent}
            onChange={(e) => setIsIndependent(e.target.checked)}
            className="h-4 w-4 rounded text-teal-700"
          />
          <span>تسجيل كـ طبيب فردي مستقل (يظهر بملف الشهادات والتخصص في دليل المرضى)</span>
        </label>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          اسم المنشأة أو الطبيب
          <input name="name" required minLength={2} maxLength={120} className="field mt-1" placeholder="مثال: مكتب الشفاء للمستلزمات" />
        </label>
        <label className="block text-sm font-medium">
          الرابط المختصر (Slug)
          <input name="slug" required minLength={3} maxLength={50} pattern="[a-zA-Z0-9-]+" className="field mt-1 text-left" dir="ltr" placeholder="alshifa-supplies" />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm font-medium">
          رقم الهاتف
          <input name="phone" className="field mt-1" placeholder="01001234567" />
        </label>
        <label className="block text-sm font-medium">
          رقم الواتساب
          <input name="whatsapp" className="field mt-1" placeholder="201001234567" />
        </label>
        <label className="block text-sm font-medium">
          المدينة / المنطقة
          <input name="city" className="field mt-1" placeholder="القاهرة - مدينة نصر" />
        </label>
      </div>

      <label className="block text-sm font-medium">
        التخصص أو المنتجات الأساسية
        <input
          name="specialties"
          className="field mt-1"
          placeholder="مثال: باطنة وسكر / تحاليل طبية / أجهزة ضغط وسكر وعكازات"
        />
      </label>

      <label className="block text-sm font-medium">
        الشهادات العلمية أو التراخيص (تظهر في الدليل للمرضى والشركاء)
        <input
          name="qualifications"
          className="field mt-1"
          placeholder="مثال: دكتوراه الباطنة جامعة القاهرة / ترخيص وزارة الصحة"
        />
      </label>

      {error && <p role="status" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <button disabled={busy} className="primary-button w-full">
        {busy ? 'جارٍ إنشاء النظام المخصص…' : `إنشاء مساحة ${ORG_TYPE_CONFIG[orgType].shortLabelAr}`}
      </button>
    </form>
  );
}
