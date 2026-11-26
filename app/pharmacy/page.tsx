import Link from 'next/link';
import { requireWorkspaceAccess } from '@/lib/session';
import { listPharmacyDispenses, listCareReferrals } from '@/lib/ecosystem';
import { listInventoryItems } from '@/lib/inventory';
import { WorkspaceShell } from '@/app/components/workspace-shell';
import { createPharmacyDispenseAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function PharmacyPage() {
  const session = await requireWorkspaceAccess('/pharmacy');
  const [dispenses, inventory, referrals] = await Promise.all([
    listPharmacyDispenses(),
    listInventoryItems(),
    listCareReferrals(),
  ]);

  const totalSales = dispenses.reduce((s, d) => s + d.total_egp, 0);
  const lowStock = inventory.filter((i) => i.quantity_on_hand <= i.reorder_level);
  const incomingRx = referrals.filter((r) => r.referral_type === 'pharmacy');

  return (
    <WorkspaceShell
      session={session}
      activePath="/pharmacy"
      title={`نظام الصيدلية · ${session.clinic.name_ar}`}
      subtitle="صرف الروشتات الإلكترونية، متابعة مخزون الأدوية والنواقص، وطلب التوريد من الشركات ومكاتب المستلزمات."
      actions={
        <Link href="/network" className="secondary-button text-xs">
          🛒 طلب نواقص من الموردين
        </Link>
      }
    >
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
          <p className="text-xs text-teal-800">عمليات الصرف المسجلة</p>
          <p className="mt-1 text-2xl font-bold text-teal-950">{dispenses.length}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs text-emerald-800">مبيعات الصرف</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950">{totalSales.toLocaleString('ar-EG')} ج.م</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs text-amber-800">نواقص المخزون</p>
          <p className="mt-1 text-2xl font-bold text-amber-950">{lowStock.length}</p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
          <p className="text-xs text-sky-800">روشتات محوّلة من العيادات</p>
          <p className="mt-1 text-2xl font-bold text-sky-950">{incomingRx.length}</p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-4">💊 صرف روشتة / بيع مباشر</h2>
        <form action={createPharmacyDispenseAction} className="grid gap-3 sm:grid-cols-3">
          <input name="patient_name" required placeholder="اسم المريض" className="field" />
          <input name="patient_phone" placeholder="رقم الهاتف" className="field" />
          <input name="prescriber_name" placeholder="الطبيب المعالج (اختياري)" className="field" />
          <input name="items_summary" required placeholder="الأصناف المصروفة (مثال: Augmentin 1g + Panadol)" className="field sm:col-span-2" />
          <div className="flex gap-2">
            <input name="total_egp" type="number" min="0" step="0.5" required placeholder="الإجمالي ج.م" className="field" />
            <select name="payment_method" className="field">
              <option value="cash">كاش</option>
              <option value="card">فيزا</option>
              <option value="instapay">إنستاباي</option>
            </select>
          </div>
          <button type="submit" className="primary-button sm:col-span-3">اعتماد الصرف وإصدار الفاتورة</button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-base font-bold text-slate-900">سجل عمليات الصرف الأخيرة</h2>
        <div className="divide-y divide-slate-100">
          {dispenses.map((d) => (
            <div key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-sm text-slate-900">
                  <span className="font-mono text-xs text-slate-500 ml-2">{d.dispense_number}</span>
                  {d.patient_name}
                </p>
                <p className="text-xs text-slate-600">{d.items_summary} · الطبيب: {d.prescriber_name || 'صرف مباشر'}</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                {d.total_egp} ج.م ({d.payment_method})
              </span>
            </div>
          ))}
        </div>
      </section>
    </WorkspaceShell>
  );
}
