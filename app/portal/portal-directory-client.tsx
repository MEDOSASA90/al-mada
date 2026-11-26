'use client';

import { useState } from 'react';
import type { ProviderProfile, LiveMedicalOffer, LiveAdCampaign } from '@/lib/ecosystem';
import { trackAdClickAction } from './actions';

type FilterType = 'all' | 'independent_doctor' | 'clinic' | 'lab' | 'radiology' | 'pharmacy' | 'supplies_office';

const FILTER_TABS: Array<{ id: FilterType; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'independent_doctor', label: '👨‍⚕️ أطباء أفراد مستقلون' },
  { id: 'clinic', label: '🏥 مراكز وعيادات' },
  { id: 'lab', label: '🔬 معامل تحاليل' },
  { id: 'radiology', label: '🩻 مراكز أشعة' },
  { id: 'pharmacy', label: '💊 صيدليات' },
  { id: 'supplies_office', label: '🩹 مستلزمات وأجهزة منزلية' },
];

export function PortalDirectoryClient({
  providers,
  offers,
  ads,
}: {
  providers: ProviderProfile[];
  offers: LiveMedicalOffer[];
  ads: LiveAdCampaign[];
}) {
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');

  const filteredProviders = providers.filter((p) => {
    if (p.org_type === 'pharma_company') return false; // B2B wholesalers hidden from direct patient care list
    if (filter === 'independent_doctor' && !p.is_independent_practitioner) return false;
    if (filter === 'clinic' && (p.org_type !== 'clinic' || p.is_independent_practitioner)) return false;
    if (['lab', 'radiology', 'pharmacy', 'supplies_office'].includes(filter) && p.org_type !== filter) return false;

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        p.display_name.toLowerCase().includes(q) ||
        p.specialty_ar.toLowerCase().includes(q) ||
        p.qualifications_ar.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.address_ar.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredOffers = offers.filter((o) => {
    if (filter === 'independent_doctor') return o.is_independent_practitioner;
    if (filter === 'clinic') return o.org_type === 'clinic' && !o.is_independent_practitioner;
    if (['lab', 'radiology', 'pharmacy', 'supplies_office'].includes(filter)) return o.org_type === filter;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Live Sponsored Ads Banner */}
      {ads.length > 0 && (
        <section id="ads-hub" className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-blue-50 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <span className="rounded bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5">إعلانات ممولة</span>
              <span className="text-xs font-semibold text-indigo-900">حملات وعروض معلّمة بوضوح من شركاء المنصة</span>
            </div>
            <span className="text-[10px] text-slate-500">منفصلة تماماً عن سجلك الطبي</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {ads.map((ad) => (
              <div key={ad.id} className="rounded-xl border border-indigo-100 bg-white p-4 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">{ad.badge_ar}</span>
                    <span className="text-[11px] text-slate-500">{ad.advertiser_name}</span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{ad.title_ar}</h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{ad.subtitle_ar}</p>
                  {ad.disclaimer_ar && <p className="mt-2 text-[10px] text-slate-400 italic">{ad.disclaimer_ar}</p>}
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <a
                    href={ad.action_url || '#offers'}
                    onClick={() => {
                      void trackAdClickAction(ad.id);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900"
                  >
                    <span>{ad.call_to_action_ar}</span>
                    <span>←</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Search & Filter Directory of Independent Doctors, Centers, Labs, Radiology, Pharmacies & Supplies */}
      <section id="providers-directory" className="portal-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              🩺 دليل الأطباء الأفراد والمراكز والمعامل والأشعة والمستلزمات
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              اطّلع على التخصص، الشهادات العلمية، العنوان، وأرقام الهاتف والواتساب للتواصل المباشر.
            </p>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالاسم أو التخصص أو المنطقة..."
            className="field max-w-xs text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                filter === tab.id
                  ? 'bg-teal-800 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredProviders.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">لا توجد جهات مطابقة لبحثك حالياً.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredProviders.map((prov) => (
              <div
                key={prov.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between gap-3 hover:border-teal-400 transition"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-teal-50 text-teal-900 border border-teal-200 px-2.5 py-0.5 text-[10px] font-bold">
                      {prov.is_independent_practitioner
                        ? '👨‍⚕️ طبيب فردي مستقل'
                        : prov.org_type === 'lab'
                        ? '🔬 معمل تحاليل'
                        : prov.org_type === 'radiology'
                        ? '🩻 مركز أشعة'
                        : prov.org_type === 'pharmacy'
                        ? '💊 صيدلية'
                        : prov.org_type === 'supplies_office'
                        ? '🩹 مكتب مستلزمات طبية'
                        : '🏥 مركز / عيادة'}
                    </span>
                    {prov.consultation_fee_egp && (
                      <span className="text-xs font-bold text-slate-800">
                        الكشف: {prov.consultation_fee_egp} ج.م
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{prov.display_name}</h3>
                  <p className="text-xs font-semibold text-teal-800">{prov.specialty_ar}</p>
                  {prov.qualifications_ar && (
                    <p className="text-[11px] text-slate-700 bg-slate-50 rounded-lg p-2 border border-slate-100">
                      <strong>🎓 الشهادات والتراخيص:</strong> {prov.qualifications_ar}
                    </p>
                  )}
                  <p className="text-xs text-slate-600">📍 {prov.address_ar} ({prov.city})</p>
                  <p className="text-[11px] text-slate-500">🕒 {prov.working_hours}</p>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <a
                    href={`tel:${prov.phone}`}
                    className="rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-1.5 font-bold text-slate-800 transition"
                  >
                    📞 {prov.phone}
                  </a>
                  {prov.whatsapp && (
                    <a
                      href={`https://wa.me/${prov.whatsapp.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 font-bold text-white transition"
                    >
                      💬 تواصل واتساب مباشر
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Live Offers from Doctors, Centers, Labs, Radiology & Supplies */}
      <section id="offers" className="portal-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">🎁 العروض الطبية والباقات الحالية ({filteredOffers.length})</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              عروض مقدمة من الأطباء الأفراد، المراكز الطبية، المعامل، مراكز الأشعة، ومكاتب المستلزمات.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {filteredOffers.map((offer) => (
            <div key={offer.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-rose-100 text-rose-900 font-bold text-[11px] px-2.5 py-0.5">
                    {offer.badge_ar}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {offer.is_independent_practitioner ? '👨‍⚕️ طبيب فردي · ' : ''}
                    {offer.provider_name}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 text-sm">{offer.title_ar}</h3>
                <p className="text-xs text-slate-600">{offer.description_ar}</p>
              </div>
              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <span className="text-base font-black text-slate-900">{offer.discounted_price_egp} ج.م</span>
                  {offer.original_price_egp > offer.discounted_price_egp && (
                    <span className="mr-2 text-xs text-slate-400 line-through">{offer.original_price_egp} ج.م</span>
                  )}
                  <span className="block text-[10px] text-slate-500">ساري حتى {offer.valid_until}</span>
                </div>
                {offer.whatsapp && (
                  <a
                    href={`https://wa.me/${offer.whatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`مرحباً، أرغب في الاستفادة من عرض: ${offer.title_ar}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs px-3 py-2 transition"
                  >
                    احجز العرض واتساب
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
