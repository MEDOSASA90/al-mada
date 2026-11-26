import { requireWorkspaceAccess } from '@/lib/session';
import { listInsurancePolicies, listInsuranceClaims } from '@/lib/operations-extended';
import { WorkspaceShell } from '@/app/components/workspace-shell';
import {
  addInsurancePolicyAction,
  submitInsuranceClaimAction,
  updateClaimStatusAction,
} from './actions';

export const dynamic = 'force-dynamic';

export default async function InsurancePage() {
  const session = await requireWorkspaceAccess('/insurance');
  const [policies, claims] = await Promise.all([
    listInsurancePolicies(),
    listInsuranceClaims(),
  ]);

  const totalBilled = claims.reduce((s, c) => s + c.billed_amount_egp, 0);
  const totalCovered = claims.reduce((s, c) => s + c.covered_amount_egp, 0);

  return (
    <WorkspaceShell
      session={session}
      activePath="/insurance"
      title={`نظام التأمين الطبي والمطالبات · ${session.clinic.name_ar}`}
      subtitle="إدارة بوالص التأمين الطبي، حساب نسبة التحمل والموافقات المسبقة، ومتابعة المطالبات الإلكترونية."
    >
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">البوالص النشطة</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{policies.length}</p>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
          <p className="text-xs text-teal-800">المطالبات المقدمة</p>
          <p className="mt-1 text-2xl font-bold text-teal-950">{claims.length}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs text-emerald-800">تغطية شركات التأمين</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950">{totalCovered.toLocaleString('ar-EG')} ج.م</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">إجمالي الفواتير المؤمّنة</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{totalBilled.toLocaleString('ar-EG')} ج.م</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">🪪 تسجيل بوليصة تأمين طبي جديدة</h2>
          <form action={addInsurancePolicyAction} className="grid gap-3 sm:grid-cols-2">
            <input name="patient_name" required placeholder="اسم المريض" className="field" />
            <input name="provider_name" required placeholder="شركة التأمين (AXA / MetLife / نقابة...)" className="field" />
            <input name="policy_number" required placeholder="رقم البوليصة / الكارت" className="field" />
            <input name="coverage_percent" type="number" min="0" max="100" defaultValue="80" placeholder="نسبة التغطية %" className="field" />
            <input name="valid_until" type="date" defaultValue="2027-12-31" className="field sm:col-span-2" />
            <button type="submit" className="primary-button sm:col-span-2 text-xs">حفظ البوليصة</button>
          </form>

          <div className="divide-y divide-slate-100 pt-2">
            {policies.map((p) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-900">{p.patient_name}</p>
                  <p className="text-slate-600">{p.provider_name} · #{p.policy_number}</p>
                </div>
                <span className="rounded-full bg-teal-50 text-teal-900 px-2.5 py-1 font-bold">
                  تغطية {p.coverage_percent}%
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">🧾 رفع مطالبة تأمين إلكترونية</h2>
          <form action={submitInsuranceClaimAction} className="grid gap-3 sm:grid-cols-2">
            <input name="patient_name" required placeholder="اسم المريض" className="field" />
            <input name="insurance_company" required placeholder="شركة التأمين" className="field" />
            <input name="policy_number" required placeholder="رقم البوليصة" className="field" />
            <select name="service_type" className="field">
              <option value="consultation">كشف طبي</option>
              <option value="lab">تحاليل معملية</option>
              <option value="radiology">أشعة تشخيصية</option>
              <option value="pharmacy">صرف أدوية</option>
              <option value="procedure">إجراء طبي / جلسة</option>
            </select>
            <input name="billed_amount_egp" type="number" min="1" required placeholder="إجمالي الفاتورة ج.م" className="field" />
            <input name="coverage_percent" type="number" min="0" max="100" defaultValue="80" placeholder="نسبة التغطية %" className="field" />
            <input name="notes" placeholder="رقم الموافقة المسبقة أو ملاحظات..." className="field sm:col-span-2" />
            <button type="submit" className="primary-button sm:col-span-2 text-xs">تقديم المطالبة وحساب التحمل</button>
          </form>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-base font-bold text-slate-900">سجل المطالبات الطبية</h2>
        <div className="divide-y divide-slate-100">
          {claims.map((c) => (
            <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900">
                  <span className="font-mono text-slate-500 ml-2">{c.claim_number}</span>
                  {c.patient_name} · {c.insurance_company}
                </p>
                <p className="text-slate-600 mt-0.5">
                  الإجمالي: <strong>{c.billed_amount_egp} ج.م</strong> · تغطية التأمين: <strong className="text-emerald-800">{c.covered_amount_egp} ج.م</strong> · تحمل المريض: <strong className="text-amber-800">{c.patient_copay_egp} ج.م</strong>
                </p>
              </div>
              <form action={updateClaimStatusAction} className="flex items-center gap-2">
                <input type="hidden" name="id" value={c.id} />
                <select name="status" defaultValue={c.status} className="field text-xs py-1">
                  <option value="submitted">مقدمة</option>
                  <option value="pre_approved">موافقة مبدئية</option>
                  <option value="approved">معتمدة</option>
                  <option value="paid">تم التحصيل</option>
                  <option value="rejected">مرفوضة</option>
                </select>
                <button type="submit" className="secondary-button text-xs py-1 px-2.5">تحديث</button>
              </form>
            </div>
          ))}
        </div>
      </section>
    </WorkspaceShell>
  );
}
