import { requireWorkspaceAccess } from '@/lib/session';
import { listRadiologyOrders, listCareReferrals } from '@/lib/ecosystem';
import { WorkspaceShell } from '@/app/components/workspace-shell';
import { createRadiologyOrderAction, updateRadiologyOrderAction } from './actions';

export const dynamic = 'force-dynamic';

const MODALITY_LABELS: Record<string, string> = {
  xray: 'أشعة سينية (X-Ray)',
  ultrasound: 'موجات فوق صوتية (US)',
  ct: 'أشعة مقطعية (CT)',
  mri: 'رنين مغناطيسي (MRI)',
  echo: 'إيكو على القلب (Echo)',
  mammogram: 'ماموجرام',
  dexa: 'قياس هشاشة العظام (DEXA)',
};

const STATUS_LABELS: Record<string, string> = {
  scheduled: 'محجوز',
  in_imaging: 'جاري التصوير',
  pending_report: 'بانتظار التقرير',
  reported: 'تم اعتماد التقرير',
  delivered: 'تم التسليم',
};

export default async function RadiologyPage() {
  const session = await requireWorkspaceAccess('/radiology');
  const [orders, referrals] = await Promise.all([
    listRadiologyOrders(),
    listCareReferrals(),
  ]);

  const incomingReferrals = referrals.filter((r) => r.referral_type === 'radiology');

  return (
    <WorkspaceShell
      session={session}
      activePath="/radiology"
      title={`نظام مركز الأشعة · ${session.clinic.name_ar}`}
      subtitle="إدارة فحوصات الأشعة (MRI / CT / سونار / X-Ray)، تقارير الاستشاريين، والتحويلات الواردة."
    >
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">إجمالي الفحوصات</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{orders.length}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs text-amber-800">بانتظار التقرير</p>
          <p className="mt-1 text-2xl font-bold text-amber-950">
            {orders.filter((o) => o.status === 'pending_report' || o.status === 'scheduled').length}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs text-emerald-800">تقارير معتمدة</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950">
            {orders.filter((o) => o.status === 'reported' || o.status === 'delivered').length}
          </p>
        </div>
        <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
          <p className="text-xs text-violet-800">تحويلات من العيادات</p>
          <p className="mt-1 text-2xl font-bold text-violet-950">{incomingReferrals.length}</p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-4">➕ تسجيل فحص أشعة جديد</h2>
        <form action={createRadiologyOrderAction} className="grid gap-3 sm:grid-cols-3">
          <input name="patient_name" required placeholder="اسم المريض" className="field" />
          <input name="patient_phone" placeholder="رقم الهاتف" className="field" />
          <select name="modality" className="field">
            {Object.entries(MODALITY_LABELS).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
          <input name="study_name_ar" required placeholder="اسم الفحص (مثال: رنين على الركبة)" className="field sm:col-span-2" />
          <input name="referring_doctor" placeholder="الطبيب المحوّل (اختياري)" className="field" />
          <input name="price_egp" type="number" min="0" defaultValue="450" placeholder="السعر (ج.م)" className="field" />
          <button type="submit" className="primary-button sm:col-span-2">تسجيل الفحص في الجدول</button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">🩻 قائمة فحوصات الأشعة والتقارير</h2>
        <div className="divide-y divide-slate-100">
          {orders.map((order) => (
            <div key={order.id} className="py-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-mono text-slate-500 ml-2">{order.order_number}</span>
                  <span className="font-bold text-slate-900">{order.patient_name}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span className="text-xs font-semibold text-violet-800">{MODALITY_LABELS[order.modality]}</span>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
                  {STATUS_LABELS[order.status] ?? order.status} · {order.price_egp} ج.م
                </span>
              </div>
              <p className="text-sm text-slate-700">{order.study_name_ar} — محوّل من: {order.referring_doctor}</p>
              {order.radiologist_report && (
                <p className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-950 font-mono">
                  التقرير المعتمد: {order.radiologist_report}
                </p>
              )}
              <form action={updateRadiologyOrderAction} className="flex flex-wrap gap-2 items-center">
                <input type="hidden" name="id" value={order.id} />
                <select name="status" defaultValue={order.status} className="field max-w-[180px] text-xs">
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <input
                  name="radiologist_report"
                  defaultValue={order.radiologist_report}
                  placeholder="اكتب تقرير استشاري الأشعة هنا..."
                  className="field flex-1 min-w-[220px] text-xs"
                />
                <button type="submit" className="secondary-button text-xs py-2 px-3">حفظ وتحديث الحالة</button>
              </form>
            </div>
          ))}
        </div>
      </section>
    </WorkspaceShell>
  );
}
