import Link from 'next/link';
import { requireWorkspaceAccess } from '@/lib/session';
import { listCatalogItems, listB2BSupplyOrders } from '@/lib/ecosystem';
import { WorkspaceShell } from '@/app/components/workspace-shell';
import { createCatalogItemAction, updateSupplyOrderStatusAction } from './actions';

export const dynamic = 'force-dynamic';

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'طلب جديد',
  confirmed: 'تم التأكيد',
  shipped: 'قيد التوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

const CATEGORY_LABELS: Record<string, string> = {
  medical_device: 'أجهزة قياس طبية (ضغط / سكر / حرارة)',
  orthopedic: 'عكازات ومشايات وجبائر تأهيل',
  consumables: 'مستهلكات طبية (قفازات / سرنجات / أنابيب)',
  pharma: 'أدوية ومستحضرات صيدلانية (جملة)',
  other: 'مستلزمات أخرى',
};

export default async function SuppliesPage() {
  const session = await requireWorkspaceAccess('/supplies');
  const isPharmaCompany = session.clinic.org_type === 'pharma_company';

  const [allCatalog, orders] = await Promise.all([
    listCatalogItems(),
    listB2BSupplyOrders(),
  ]);

  const myItems = allCatalog.filter(
    (c) => c.clinic_id === session.clinic.id || c.org_type === session.clinic.org_type
  );

  const pendingOrders = orders.filter((o) => o.status === 'pending' || o.status === 'confirmed');
  const totalOrderVolume = orders.reduce((s, o) => s + o.total_egp, 0);

  return (
    <WorkspaceShell
      session={session}
      activePath="/supplies"
      title={
        isPharmaCompany
          ? `نظام شركة الأدوية والتوريد الكبرى · ${session.clinic.name_ar}`
          : `نظام مكتب المستلزمات الطبية · ${session.clinic.name_ar}`
      }
      subtitle={
        isPharmaCompany
          ? 'إدارة كتالوج الجملة، عقود التوريد للعيادات والصيدليات والمعامل، والحملات الإعلانية.'
          : 'إدارة الأجهزة المنزلية والطبية الخفيفة (ضغط، سكر، عكازات، مستهلكات) وتوريدها للعيادات والصيدليات والأفراد.'
      }
      actions={
        <Link href="/network" className="secondary-button text-xs">
          📣 العروض والإعلانات
        </Link>
      }
    >
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
          <p className="text-xs text-orange-800">أصناف الكتالوج النشطة</p>
          <p className="mt-1 text-2xl font-bold text-orange-950">{myItems.length}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs text-amber-800">طلبات توريد تحتاج تنفيذ</p>
          <p className="mt-1 text-2xl font-bold text-amber-950">{pendingOrders.length}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs text-emerald-800">إجمالي حجم التوريدات</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950">{totalOrderVolume.toLocaleString('ar-EG')} ج.م</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">إجمالي الطلبات الواردة</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{orders.length}</p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-4">➕ إضافة صنف جديد للكتالوج (للبيع والتوريد)</h2>
        <form action={createCatalogItemAction} className="grid gap-3 sm:grid-cols-3">
          <input
            name="name_ar"
            required
            placeholder="اسم الصنف (مثال: جهاز ضغط رقمي / عكاز طبي / جهاز سكر)"
            className="field sm:col-span-2"
          />
          <input name="sku" placeholder="كود الصنف SKU (اختياري)" className="field" />
          <select name="category" className="field">
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <input name="unit" defaultValue="قطعة" placeholder="الوحدة (جهاز / زوج / علبة)" className="field" />
          <select name="target_audience" className="field">
            <option value="all">للجميع (عيادات وصيدليات وأفراد)</option>
            <option value="b2b">توريد B2B فقط (عيادات وصيدليات ومعامل)</option>
            <option value="patient">للأفراد والمرضى فقط</option>
          </select>
          <input name="unit_price_egp" type="number" min="0" step="0.5" required placeholder="سعر الوحدة (ج.م)" className="field" />
          <input name="min_order_qty" type="number" min="1" defaultValue="1" placeholder="أقل كمية للطلب" className="field" />
          <input name="stock_qty" type="number" min="0" defaultValue="20" placeholder="الرصيد المتاح بالمخزن" className="field" />
          <input
            name="description_ar"
            placeholder="وصف المواصفات والضمان..."
            className="field sm:col-span-3"
          />
          <button type="submit" className="primary-button sm:col-span-3">إضافة للكتالوج ونشره في الشبكة</button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">🚚 طلبات التوريد الواردة من العيادات والصيدليات والمعامل</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد طلبات توريد واردة بعد.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {orders.map((order) => (
              <div key={order.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">{order.order_number}</span>
                    <span className="font-bold text-sm text-slate-900">{order.item_name_ar}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                      {ORDER_STATUS_LABELS[order.status] ?? order.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    الجهة الطالبة: <strong>{order.buyer_name}</strong> · الكمية: {order.quantity} · الإجمالي:{' '}
                    <strong>{order.total_egp.toLocaleString('ar-EG')} ج.م</strong> · العنوان: {order.delivery_address}
                  </p>
                </div>
                <form action={updateSupplyOrderStatusAction} className="flex items-center gap-2">
                  <input type="hidden" name="order_id" value={order.id} />
                  <select name="status" defaultValue={order.status} className="field text-xs py-1.5">
                    <option value="confirmed">تأكيد الطلب</option>
                    <option value="shipped">تم الشحن</option>
                    <option value="delivered">تم التسليم</option>
                    <option value="cancelled">إلغاء</option>
                  </select>
                  <button type="submit" className="secondary-button text-xs py-1.5 px-3">تحديث</button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-base font-bold text-slate-900">📦 كتالوج الأصناف المسجل ({myItems.length})</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {myItems.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200 p-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-slate-900">{item.name_ar}</h3>
                <span className="font-mono text-xs font-bold text-teal-800">{item.unit_price_egp} ج.م / {item.unit}</span>
              </div>
              <p className="text-xs text-slate-600">{item.description_ar}</p>
              <p className="text-[11px] text-slate-500">
                المتوفر: {item.stock_qty} · أقل كمية: {item.min_order_qty} · SKU: {item.sku}
              </p>
            </div>
          ))}
        </div>
      </section>
    </WorkspaceShell>
  );
}
