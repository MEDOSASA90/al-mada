'use client';

import { useState } from 'react';
import { EGYPT_AREA_COORDS } from '@/lib/geo-presets';
import type { PrescriptionGeoSearchResponse, DiagnosticMatchResult } from '@/lib/geo-finder';
import type {
  WearableReading,
  PredictiveRiskAssessment,
  MedicationReminder,
  RefillRequest,
  PediatricVaccinationRecord,
  EmergencySOSEvent,
  ServiceReview,
} from '@/lib/patient-health-hub';
import type { InsurancePolicy, TelemedicineSession } from '@/lib/operations-extended';
import type { ProviderProfile } from '@/lib/ecosystem';
import {
  logWearableAction,
  addReminderAction,
  takeReminderAction,
  requestRefillAction,
  completeVaccineAction,
  triggerSosAction,
  submitReviewAction,
} from './actions';

export function PortalHealthHubClient({
  initialGeoResult,
  initialLabMatches,
  initialRadMatches,
  wearables,
  riskAssessment,
  reminders,
  refills,
  vaccinations,
  sosEvents,
  reviews,
  insurancePolicies,
  telemedicineSessions,
  providers,
}: {
  initialGeoResult: PrescriptionGeoSearchResponse;
  initialLabMatches: DiagnosticMatchResult[];
  initialRadMatches: DiagnosticMatchResult[];
  wearables: WearableReading[];
  riskAssessment: PredictiveRiskAssessment;
  reminders: MedicationReminder[];
  refills: RefillRequest[];
  vaccinations: PediatricVaccinationRecord[];
  sosEvents: EmergencySOSEvent[];
  reviews: ServiceReview[];
  insurancePolicies: InsurancePolicy[];
  telemedicineSessions: TelemedicineSession[];
  providers: ProviderProfile[];
}) {
  const [selectedAreaKey, setSelectedAreaKey] = useState(EGYPT_AREA_COORDS[0].key);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: EGYPT_AREA_COORDS[0].lat,
    lng: EGYPT_AREA_COORDS[0].lng,
  });
  const [medInput, setMedInput] = useState('Glucophage 1000mg XR, Concor 5mg');
  const [labInput, setLabInput] = useState('HbA1c, CBC');
  const [radInput, setRadInput] = useState('MRI');
  const [geoResult, setGeoResult] = useState<PrescriptionGeoSearchResponse>(initialGeoResult);
  const [labMatches, setLabMatches] = useState<DiagnosticMatchResult[]>(initialLabMatches);
  const [radMatches, setRadMatches] = useState<DiagnosticMatchResult[]>(initialRadMatches);
  const [searchingGeo, setSearchingGeo] = useState(false);

  async function runGeoSearch(customLat?: number, customLng?: number) {
    setSearchingGeo(true);
    try {
      const res = await fetch('/api/patient/geo-finder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medications: medInput.split(',').map((s) => s.trim()).filter(Boolean),
          labTests: labInput.split(',').map((s) => s.trim()).filter(Boolean),
          radiologyTests: radInput.split(',').map((s) => s.trim()).filter(Boolean),
          lat: customLat ?? coords.lat,
          lng: customLng ?? coords.lng,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setGeoResult(data.pharmacies);
        setLabMatches(data.labs);
        setRadMatches(data.radiology);
      }
    } finally {
      setSearchingGeo(false);
    }
  }

  function handleAreaChange(key: string) {
    setSelectedAreaKey(key);
    const preset = EGYPT_AREA_COORDS.find((a) => a.key === key);
    if (preset) {
      setCoords({ lat: preset.lat, lng: preset.lng });
      void runGeoSearch(preset.lat, preset.lng);
    }
  }

  function useBrowserGps() {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        void runGeoSearch(lat, lng);
      });
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Geo-Stock Finder: Nearest Stocked Pharmacy + Nearest Lab + Nearest Radiology */}
      <section id="geo-finder" className="portal-card border-2 border-teal-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              📍 أقرب صيدلية متوفر فيها علاجك + أقرب معمل ومركز أشعة
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              يدوّر تلقائيًا في المخزون اللحظي للصيدليات القريبة، ولو الدواء خلصان في الأقرب يرشح لك أقرب صيدلية تانية موجود فيها العلاج بالكامل.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedAreaKey}
              onChange={(e) => handleAreaChange(e.target.value)}
              className="field text-xs py-1.5"
              aria-label="اختر منطقتك"
            >
              {EGYPT_AREA_COORDS.map((area) => (
                <option key={area.key} value={area.key}>{area.labelAr}</option>
              ))}
            </select>
            <button type="button" onClick={useBrowserGps} className="secondary-button text-xs py-1.5 px-3">
              🎯 موقعي GPS
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-xs font-semibold text-slate-700">
            أدوية الروشتة (افصل بفاصلة)
            <input value={medInput} onChange={(e) => setMedInput(e.target.value)} className="field mt-1 text-xs" />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            التحاليل المطلوبة
            <input value={labInput} onChange={(e) => setLabInput(e.target.value)} className="field mt-1 text-xs" />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            الأشعة المطلوبة
            <input value={radInput} onChange={(e) => setRadInput(e.target.value)} className="field mt-1 text-xs" />
          </label>
        </div>
        <button
          type="button"
          disabled={searchingGeo}
          onClick={() => void runGeoSearch()}
          className="primary-button text-xs py-2 px-4"
        >
          {searchingGeo ? 'جارٍ فحص المخزون والمسافات…' : '🔍 ابحث عن أقرب صيدلية ومعمل وأشعة'}
        </button>

        {/* Smart Out-of-Stock Fallback Banner */}
        {geoResult.closestWasMissingDrugs && geoResult.closestPharmacy && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
            <p className="font-bold">
              ⚠️ تنبيه توفر الدواء: أقرب صيدلية إليك ({geoResult.closestPharmacy.pharmacy.name_ar} — على بُعد{' '}
              {geoResult.closestPharmacy.distanceKm} كم) ينقصها:{' '}
              <span className="text-rose-800">{geoResult.closestPharmacy.missingDrugs.join('، ')}</span>.
            </p>
            {geoResult.recommendedAlternative && (
              <p className="font-semibold text-emerald-900">
                ✅ البديل الأقرب المتوفر فيه كل العلاج بالكامل:{' '}
                <strong>{geoResult.recommendedAlternative.pharmacy.name_ar}</strong> ({geoResult.recommendedAlternative.distanceKm} كم · الوصول خلال{' '}
                {geoResult.recommendedAlternative.etaMinutes} دقيقة).
              </p>
            )}
          </div>
        )}

        {/* Ranked Pharmacies */}
        <div className="grid gap-3 md:grid-cols-2">
          {geoResult.rankedPharmacies.slice(0, 4).map((m) => (
            <div
              key={m.pharmacy.clinic_id}
              className={`rounded-xl border p-4 space-y-2 ${
                m.allAvailable ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">{m.pharmacy.name_ar}</h3>
                  <p className="text-[11px] text-slate-600">
                    📍 {m.pharmacy.address_ar} · <strong>{m.distanceKm} كم</strong> (~{m.etaMinutes} د)
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    m.allAvailable ? 'bg-emerald-700 text-white' : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {m.allAvailable ? 'متوفر بالكامل ✓' : `ناقص ${m.missingDrugs.length}`}
                </span>
              </div>

              {m.availableDrugs.length > 0 && (
                <div className="text-[11px] text-slate-700 space-y-0.5">
                  {m.availableDrugs.map((d) => (
                    <div key={d.matchedName} className="flex justify-between">
                      <span>✓ {d.matchedName} (متاح: {d.qty})</span>
                      <span className="font-bold">{d.priceEgp} ج.م</span>
                    </div>
                  ))}
                </div>
              )}
              {m.missingDrugs.length > 0 && (
                <p className="text-[11px] text-rose-700 font-semibold">
                  ✗ غير متوفر حالياً: {m.missingDrugs.join('، ')}
                </p>
              )}

              <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  الإجمالي المتاح: {m.estimatedTotalEgp} ج.م
                </span>
                <div className="flex items-center gap-1.5">
                  <a
                    href={`https://wa.me/${m.pharmacy.whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1"
                  >
                    💬 واتساب
                  </a>
                  <form action={requestRefillAction}>
                    <input type="hidden" name="pharmacy_clinic_id" value={m.pharmacy.clinic_id} />
                    <input type="hidden" name="pharmacy_name" value={m.pharmacy.name_ar} />
                    <input type="hidden" name="medication_name" value={medInput} />
                    <button type="submit" className="rounded-lg bg-teal-800 text-white text-[11px] font-bold px-2.5 py-1">
                      اطلب الصرف
                    </button>
                  </form>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Nearest Labs & Radiology */}
        <div className="grid gap-4 md:grid-cols-2 pt-2">
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900">🔬 أقرب معامل التحاليل المتاحة</h3>
            {labMatches.map((lab) => (
              <div key={lab.clinic_id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                <div className="flex justify-between font-bold">
                  <span>{lab.name_ar}</span>
                  <span className="text-teal-800">{lab.distanceKm} كم</span>
                </div>
                <p className="text-slate-600">{lab.address_ar} · خصم {lab.discountPercent}% · {lab.homeVisitAvailable ? 'سحب منزلي متاح 🏠' : ''}</p>
                <a href={`https://wa.me/${lab.whatsapp}`} target="_blank" rel="noopener noreferrer" className="inline-block text-emerald-700 font-bold">
                  💬 احجز التحليل واتساب ({lab.phone})
                </a>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900">🩻 أقرب مراكز الأشعة المتاحة</h3>
            {radMatches.map((rad) => (
              <div key={rad.clinic_id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                <div className="flex justify-between font-bold">
                  <span>{rad.name_ar}</span>
                  <span className="text-violet-800">{rad.distanceKm} كم</span>
                </div>
                <p className="text-slate-600">{rad.address_ar} · خصم {rad.discountPercent}%</p>
                <a href={`https://wa.me/${rad.whatsapp}`} target="_blank" rel="noopener noreferrer" className="inline-block text-emerald-700 font-bold">
                  💬 احجز الأشعة واتساب ({rad.phone})
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Smartwatches, Biometrics & Predictive AI Health Risk + Emergency SOS */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section id="wearables" className="portal-card lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">⌚ الساعة الذكية والأجهزة الحيوية + التنبؤ المبكر AI</h2>
              <p className="text-xs text-slate-500">تتزامن لحظياً بين تطبيق الموبايل والمتصفح وتنبّه طبيبك مبكراً.</p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                riskAssessment.riskLevel === 'high'
                  ? 'bg-rose-100 text-rose-900'
                  : riskAssessment.riskLevel === 'moderate'
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-emerald-100 text-emerald-900'
              }`}
            >
              مؤشر الخطورة: {riskAssessment.riskScore}/100
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
            <p className="font-bold text-slate-900">{riskAssessment.headlineAr}</p>
            {riskAssessment.warnings.map((w, i) => (
              <p key={i} className="text-rose-700">• {w}</p>
            ))}
            {riskAssessment.recommendations.map((rec, i) => (
              <p key={i} className="text-teal-800">✓ {rec}</p>
            ))}
          </div>

          <form action={logWearableAction} className="grid gap-2.5 sm:grid-cols-3">
            <input name="device_source" defaultValue="Apple Watch / جهاز منزلي" placeholder="اسم الجهاز" className="field text-xs" />
            <input name="heart_rate" type="number" placeholder="نبض القلب (bpm)" className="field text-xs" />
            <input name="blood_glucose" type="number" placeholder="سكر الدم (mg/dL)" className="field text-xs" />
            <input name="systolic_bp" type="number" placeholder="الضغط الانقباضي" className="field text-xs" />
            <input name="diastolic_bp" type="number" placeholder="الضغط الانبساطي" className="field text-xs" />
            <input name="spo2" type="number" placeholder="الأكسجين SpO2 %" className="field text-xs" />
            <button type="submit" className="primary-button sm:col-span-3 text-xs py-2">
              مزامنة القراءة مع ملفك وتطبيق الموبايل
            </button>
          </form>

          <div className="divide-y divide-slate-100">
            {wearables.slice(0, 4).map((w) => (
              <div key={w.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-slate-900">
                    {w.device_source} {w.is_critical ? '🚨' : ''}
                  </p>
                  <p className="text-slate-600">{w.notes}</p>
                </div>
                <span className="font-mono text-[11px] bg-slate-100 px-2.5 py-1 rounded">
                  HR: {w.heart_rate ?? '--'} · BP: {w.systolic_bp ?? '--'}/{w.diastolic_bp ?? '--'} · Glu: {w.blood_glucose ?? '--'} · SpO2: {w.spo2 ?? '--'}%
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Emergency SOS + Mobile Sync Status */}
        <section className="portal-card space-y-4 border border-rose-200 bg-rose-50/30">
          <div>
            <h2 className="text-base font-bold text-rose-950">🆘 طوارئ SOS وتطبيق الموبايل</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              إرسال فوري لكارت السلامة والحساسيات وفصيلة الدم وقت الطوارئ، وتثبيت البوابة كتطبيق موبايل.
            </p>
          </div>
          <form action={triggerSosAction} className="space-y-2">
            <input name="location_label" defaultValue="القاهرة - مدينة نصر" placeholder="وصف الموقع" className="field text-xs" />
            <button type="submit" className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs py-2.5 shadow-sm">
              🚨 تفعيل نداء طوارئ SOS ومشاركة الكارت
            </button>
          </form>
          {sosEvents.length > 0 && (
            <div className="rounded-xl bg-white border border-rose-200 p-3 text-xs">
              <p className="font-bold text-rose-900">آخر رمز طوارئ نشط: {sosEvents[0].emergency_token}</p>
              <p className="text-slate-600">الموقع: {sosEvents[0].location_label}</p>
            </div>
          )}
          <div className="rounded-xl bg-white border border-slate-200 p-3 text-xs space-y-1">
            <p className="font-bold text-slate-900">📱 الموبايل والمتصفح متزامنان لحظيًا</p>
            <p className="text-slate-600">يمكن تثبيت المنصة كتطبيق على الموبايل عبر PWA أو الربط بـ API المزامنة: <code className="font-mono">/api/patient/sync</code></p>
          </div>
        </section>
      </div>

      {/* 3. Medication Reminders, Refills & Pediatric Vaccinations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section id="reminders" className="portal-card space-y-3">
          <h2 className="text-base font-bold text-slate-900">⏰ تذكيرات الأدوية وإعادة الصرف ({reminders.length})</h2>
          <form action={addReminderAction} className="grid gap-2 sm:grid-cols-3">
            <input name="medication_name" required placeholder="اسم الدواء" className="field text-xs" />
            <input name="dosage_text" placeholder="الجرعة" className="field text-xs" />
            <input name="schedule_time" type="time" defaultValue="09:00" className="field text-xs" />
            <button type="submit" className="secondary-button sm:col-span-3 text-xs py-1.5">إضافة تذكير جديد</button>
          </form>
          <div className="divide-y divide-slate-100">
            {reminders.map((r) => (
              <div key={r.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{r.medication_name} ({r.schedule_time})</p>
                  <p className="text-slate-600">{r.dosage_text} · {r.last_taken_at ? 'تم أخذ الجرعة ✓' : 'بانتظار الجرعة'}</p>
                </div>
                <form action={takeReminderAction}>
                  <input type="hidden" name="id" value={r.id} />
                  <button type="submit" className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 px-2.5 py-1 font-bold">
                    تم الأخذ
                  </button>
                </form>
              </div>
            ))}
          </div>
          {refills.length > 0 && (
            <div className="pt-2 border-t border-slate-100 text-xs">
              <p className="font-bold text-slate-800 mb-1">طلبات إعادة الصرف ({refills.length}):</p>
              {refills.slice(0, 2).map((rf) => (
                <p key={rf.id} className="text-slate-600">• {rf.medication_name} ← {rf.pharmacy_name} ({rf.status})</p>
              ))}
            </div>
          )}
        </section>

        <section id="vaccinations" className="portal-card space-y-3">
          <h2 className="text-base font-bold text-slate-900">💉 سجل تطعيمات الأطفال (جدول وزارة الصحة المصرية)</h2>
          <div className="divide-y divide-slate-100">
            {vaccinations.map((v) => (
              <div key={v.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{v.age_milestone}</p>
                  <p className="text-slate-600">{v.vaccine_name}</p>
                </div>
                {v.status === 'completed' ? (
                  <span className="rounded-full bg-emerald-100 text-emerald-900 px-2.5 py-0.5 font-bold">
                    تم التطعيم ✓ {v.administered_at ? `(${v.administered_at})` : ''}
                  </span>
                ) : (
                  <form action={completeVaccineAction} className="flex items-center gap-1.5">
                    <input type="hidden" name="id" value={v.id} />
                    <input name="weight_kg" type="number" step="0.1" placeholder="الوزن كجم" className="field w-20 text-xs py-1" />
                    <button type="submit" className="secondary-button text-xs py-1 px-2.5">تسجيل التطعيم</button>
                  </form>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 4. Insurance Cards, Telemedicine Video Sessions & Service Reviews */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="portal-card space-y-2.5">
          <h2 className="text-base font-bold text-slate-900">🛡️ بطاقات التأمين الطبي</h2>
          {insurancePolicies.map((pol) => (
            <div key={pol.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-0.5">
              <p className="font-bold text-slate-900">{pol.provider_name}</p>
              <p className="text-slate-600 font-mono">#{pol.policy_number}</p>
              <p className="text-emerald-800 font-bold">نسبة التغطية: {pol.coverage_percent}% · ساري حتى {pol.valid_until}</p>
            </div>
          ))}
        </section>

        <section className="portal-card space-y-2.5">
          <h2 className="text-base font-bold text-slate-900">📹 الاستشارات المرئية عن بُعد</h2>
          {telemedicineSessions.map((tm) => (
            <div key={tm.id} className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-xs space-y-1">
              <p className="font-bold text-slate-900">{tm.doctor_name}</p>
              <p className="text-slate-600">غرفة: <span className="font-mono">{tm.meeting_room_id}</span> · {tm.scheduled_at}</p>
              <p className="text-indigo-900 font-semibold">{tm.clinical_summary}</p>
            </div>
          ))}
        </section>

        <section id="reviews" className="portal-card space-y-3">
          <h2 className="text-base font-bold text-slate-900">⭐ تقييم جودة الخدمات</h2>
          <form action={submitReviewAction} className="space-y-2">
            <select name="target_clinic_id" className="field text-xs">
              {providers.slice(0, 6).map((p) => (
                <option key={p.clinic_id} value={p.clinic_id}>{p.display_name}</option>
              ))}
            </select>
            <input type="hidden" name="target_name" value={providers[0]?.display_name || 'مقدم خدمة'} />
            <select name="rating" defaultValue="5" className="field text-xs">
              <option value="5">★★★★★ ممتاز (5/5)</option>
              <option value="4">★★★★ جيد جداً (4/5)</option>
              <option value="3">★★★ جيد (3/5)</option>
            </select>
            <input name="comment_ar" required placeholder="اكتب رأيك وتقييمك..." className="field text-xs" />
            <button type="submit" className="primary-button w-full text-xs py-1.5">إرسال التقييم</button>
          </form>
          <div className="space-y-1.5 pt-1">
            {reviews.slice(0, 2).map((rev) => (
              <div key={rev.id} className="text-[11px] bg-slate-50 rounded-lg p-2 border border-slate-100">
                <p className="font-bold text-slate-900">{'★'.repeat(rev.rating)} · {rev.target_name}</p>
                <p className="text-slate-600">{rev.comment_ar}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
