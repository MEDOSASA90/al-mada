import { requireWorkspaceAccess } from '@/lib/session';
import {
  listCatalogItems,
  listB2BSupplyOrders,
  listCareReferrals,
  listProviderProfiles,
  listLiveOffers,
  listLiveAdCampaigns,
} from '@/lib/ecosystem';
import { WorkspaceShell } from '@/app/components/workspace-shell';
import {
  placeB2BOrderAction,
  createReferralAction,
  updateReferralStatusAction,
  saveProviderProfileAction,
  publishOfferAction,
  createAdCampaignAction,
} from './actions';

export const dynamic = 'force-dynamic';

export default async function NetworkHubPage() {
  const session = await requireWorkspaceAccess('/network');

  const [catalog, orders, referrals, providers, offers, campaigns] = await Promise.all([
    listCatalogItems({ audience: 'b2b' }),
    listB2BSupplyOrders(),
    listCareReferrals(),
    listProviderProfiles(),
    listLiveOffers(),
    listLiveAdCampaigns(),
  ]);

  const ownProfile = providers.find((p) => p.clinic_id === session.clinic.id);
  const referralTargets = providers.filter((p) =>
    ['lab', 'radiology', 'pharmacy', 'clinic'].includes(p.org_type)
  );

  return (
    <WorkspaceShell
      session={session}
      activePath="/network"
      title="شبكة المدى الصحية وسوق التوريد والإعلانات"
      subtitle="ربط العيادات والمعامل ومراكز الأشعة والصيدليات ومكاتب المستلزمات وشركات الأدوية وبوابة المريض."
    >
      {/* 1. B2B Procurement from Supplies Offices & Pharma Companies */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">🛒 سوق التوريد (B2B) — اطلب من مكاتب المستلزمات وشركات الأدوية</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            توريد مباشر لأجهزة الضغط والسكر والعكازات والمستهلكات الطبية وأصناف الجملة مع متابعة حالة الطلب.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.map((item) => (
            <form key={item.id} action={placeB2BOrderAction} className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                  {item.org_type === 'supplies_office' ? '🩹 مكتب مستلزمات' : '🏭 شركة أدوية/توريد'} · {item.seller_name}
                </span>
                <h3 className="font-bold text-sm text-slate-900">{item.name_ar}</h3>
                <p className="text-xs text-slate-600">{item.description_ar}</p>
                <p className="text-sm font-extrabold text-teal-800 pt-1">
                  {item.unit_price_egp.toLocaleString('ar-EG')} ج.م <span className="text-xs font-normal text-slate-500">/ {item.unit}</span>
                </p>
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <input type="hidden" name="catalog_item_id" value={item.id} />
                <div className="flex gap-2">
                  <input
                    name="quantity"
                    type="number"
                    min={item.min_order_qty}
                    defaultValue={item.min_order_qty}
                    className="field w-20 text-xs"
                    aria-label="الكمية"
                  />
                  <input
                    name="delivery_address"
                    defaultValue={session.clinic.name_ar}
                    placeholder="عنوان الاستلام"
                    className="field flex-1 text-xs"
                  />
                </div>
                <button type="submit" className="primary-button w-full text-xs py-2">
                  إرسال طلب توريد
                </button>
              </div>
            </form>
          ))}
        </div>

        {orders.length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <h3 className="text-sm font-bold text-slate-800">طلبات التوريد الحالية ({orders.length})</h3>
            <div className="divide-y divide-slate-100">
              {orders.slice(0, 5).map((o) => (
                <div key={o.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    <strong className="font-mono">{o.order_number}</strong> · {o.item_name_ar} (×{o.quantity}) ←{' '}
                    <span className="text-slate-600">{o.seller_name}</span>
                  </span>
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-bold text-teal-900">
                    {o.total_egp.toLocaleString('ar-EG')} ج.م · {o.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. Cross-Entity Care Referrals */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">🔗 التحويلات الطبية المترابطة (عيادة ↔ معمل ↔ أشعة ↔ صيدلية)</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            إرسال طلبات التحاليل والأشعة والروشتات بين الكيانات المعتمدة واستقبال النتيجة.
          </p>
        </div>

        <form action={createReferralAction} className="grid gap-3 sm:grid-cols-3">
          <input name="patient_name" required placeholder="اسم المريض" className="field" />
          <select name="referral_type" className="field">
            <option value="lab">تحويل لمعمل تحاليل</option>
            <option value="radiology">تحويل لمركز أشعة</option>
            <option value="pharmacy">تحويل روشتة لصيدلية</option>
            <option value="specialist">تحويل لطبيب استشاري</option>
          </select>
          <select name="target_clinic_id" className="field">
            {referralTargets.map((t) => (
              <option key={t.clinic_id} value={t.clinic_id}>
                {t.display_name}
              </option>
            ))}
          </select>
          <input type="hidden" name="target_name" value={referralTargets[0]?.display_name || 'شريك معتمد'} />
          <input name="title_ar" required placeholder="المطلوب (مثال: أشعة مقطعية على الصدر / تحليل وظائف كبد)" className="field sm:col-span-2" />
          <input name="clinical_notes" placeholder="ملاحظات سريرية موجزة" className="field" />
          <button type="submit" className="primary-button sm:col-span-3">إرسال التحويل عبر الشبكة</button>
        </form>

        <div className="divide-y divide-slate-100">
          {referrals.map((r) => (
            <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-bold text-slate-900">
                  {r.patient_name} · {r.title_ar}
                </p>
                <p className="text-slate-600">
                  من: {r.source_name} ← إلى: {r.target_name} · الحالة: <strong>{r.status}</strong>
                </p>
                {r.result_summary && <p className="text-emerald-800 font-semibold">النتيجة: {r.result_summary}</p>}
              </div>
              <form action={updateReferralStatusAction} className="flex items-center gap-1.5">
                <input type="hidden" name="id" value={r.id} />
                <input name="result_summary" placeholder="ملخص النتيجة..." className="field text-xs py-1 w-40" />
                <select name="status" defaultValue={r.status} className="field text-xs py-1">
                  <option value="accepted">قبول</option>
                  <option value="in_progress">قيد التنفيذ</option>
                  <option value="completed">اكتمل</option>
                </select>
                <button type="submit" className="secondary-button text-xs py-1 px-2.5">تحديث</button>
              </form>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Public Profile, Offers & Advertising Campaigns */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Public Profile for Patients */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">🪪 ملفي في دليل المرضى (الشهادات، التخصص، والواتساب)</h2>
          <form action={saveProviderProfileAction} className="space-y-3">
            <input
              name="display_name"
              required
              defaultValue={ownProfile?.display_name || session.clinic.name_ar}
              placeholder="الاسم الظاهر للمرضى"
              className="field"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                name="is_independent_practitioner"
                defaultChecked={ownProfile?.is_independent_practitioner}
                className="h-4 w-4"
              />
              <span>إظهار كـ طبيب فردي مستقل</span>
            </label>
            <input
              name="specialty_ar"
              defaultValue={ownProfile?.specialty_ar || ''}
              placeholder="التخصص الدقيق"
              className="field"
            />
            <input
              name="qualifications_ar"
              defaultValue={ownProfile?.qualifications_ar || ''}
              placeholder="الشهادات والمؤهلات العلمية (مثال: دكتوراه طب القاهرة / زمالة...)"
              className="field"
            />
            <div className="grid grid-cols-2 gap-2">
              <input name="phone" defaultValue={ownProfile?.phone || ''} placeholder="رقم التليفون" className="field" />
              <input name="whatsapp" defaultValue={ownProfile?.whatsapp || ''} placeholder="رقم الواتساب (2010...)" className="field" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input name="city" defaultValue={ownProfile?.city || ''} placeholder="المدينة" className="field" />
              <input name="consultation_fee_egp" type="number" defaultValue={ownProfile?.consultation_fee_egp ?? ''} placeholder="سعر الكشف ج.م" className="field" />
            </div>
            <input name="address_ar" defaultValue={ownProfile?.address_ar || ''} placeholder="العنوان التفصيلي" className="field" />
            <input name="working_hours" defaultValue={ownProfile?.working_hours || ''} placeholder="مواعيد العمل" className="field" />
            <textarea name="bio_ar" rows={2} defaultValue={ownProfile?.bio_ar || ''} placeholder="نبذة تعريفية للمرضى..." className="field" />
            <button type="submit" className="primary-button w-full text-xs">حفظ ونشر الملف في بوابة المريض</button>
          </form>
        </section>

        {/* Offers + Ads */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-slate-900">🎁 نشر عرض جديد لبوابة المرضى ({offers.length})</h2>
            <form action={publishOfferAction} className="grid gap-2.5 sm:grid-cols-2">
              <input name="title_ar" required placeholder="عنوان العرض (مثال: خصم ٢٠٪ على الكشف والتحاليل)" className="field sm:col-span-2" />
              <input name="badge_ar" placeholder="شارة العرض (خصم ٣٠٪)" className="field" />
              <input name="valid_until" type="date" defaultValue="2026-12-31" className="field" />
              <input name="original_price_egp" type="number" min="0" required placeholder="السعر قبل الخصم" className="field" />
              <input name="discounted_price_egp" type="number" min="0" required placeholder="السعر بعد الخصم" className="field" />
              <input name="description_ar" placeholder="تفاصيل العرض..." className="field sm:col-span-2" />
              <button type="submit" className="primary-button sm:col-span-2 text-xs">نشر العرض للمرضى الآن</button>
            </form>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-slate-900">📣 منظومة الإعلانات الممولة ({campaigns.length})</h2>
            <form action={createAdCampaignAction} className="grid gap-2.5 sm:grid-cols-2">
              <input name="title_ar" required placeholder="عنوان الإعلان" className="field sm:col-span-2" />
              <input name="subtitle_ar" required placeholder="نص الإعلان المختصر" className="field sm:col-span-2" />
              <select name="target_audience" className="field">
                <option value="patient">جمهور: المرضى في البوابة</option>
                <option value="clinic_owner">جمهور: أصحاب العيادات والصيدليات (B2B)</option>
                <option value="all">الجميع</option>
              </select>
              <input name="budget_egp" type="number" min="100" defaultValue="1500" placeholder="الميزانية ج.م" className="field" />
              <input name="call_to_action_ar" defaultValue="احجز أو تواصل الآن" className="field sm:col-span-2" />
              <button type="submit" className="primary-button sm:col-span-2 text-xs">إطلاق الحملة الإعلانية</button>
            </form>
            <div className="divide-y divide-slate-100 pt-2">
              {campaigns.map((c) => (
                <div key={c.id} className="py-2 text-xs flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{c.title_ar}</p>
                    <p className="text-slate-500">{c.advertiser_name} · جمهور: {c.target_audience}</p>
                  </div>
                  <span className="font-mono text-[11px] bg-slate-100 px-2 py-1 rounded">
                    👁️ {c.impressions_count} · 👆 {c.clicks_count}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </WorkspaceShell>
  );
}
