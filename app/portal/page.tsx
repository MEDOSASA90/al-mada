import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isDemoSession } from '@/lib/session';
import { SignOutButton } from '@/app/sign-out-button';
import { DemoRoleSwitcher } from '@/app/demo-role-switcher';
import { listProviderProfiles, listLiveOffers, listLiveAdCampaigns } from '@/lib/ecosystem';
import {
  findNearestPharmaciesForPrescription,
  findNearestDiagnosticCenters,
} from '@/lib/geo-finder';
import {
  listWearableReadings,
  evaluatePatientRiskTrends,
  listMedicationReminders,
  listRefillRequests,
  listPediatricVaccinations,
  listEmergencySOSEvents,
  listServiceReviews,
} from '@/lib/patient-health-hub';
import { listInsurancePolicies, listTelemedicineSessions } from '@/lib/operations-extended';
import { AttachmentLink } from './attachment-link';
import { PortalLinkRequest } from './link-request';
import { PortalDirectoryClient } from './portal-directory-client';
import { PortalHealthHubClient } from './portal-health-hub-client';

export const dynamic = 'force-dynamic';

type PortalPatient = {
  id: string;
  clinic_id: string;
  file_number: string;
  full_name: string;
  clinic_name: string;
  last_visit_at: string | null;
  blood_type?: string;
};

type PortalSnapshot = {
  patients: PortalPatient[];
  appointments: Array<{ id: string; date: string; time: string; status: string; clinic_name: string; doctor_name: string | null }>;
  records: Array<{ id: string; created_at: string; chief_complaint: string | null; diagnosis: string | null; treatment_plan: string | null; clinic_name: string; doctor_name: string | null }>;
  conditions: Array<{ id: string; name: string; status: string; diagnosed_at: string | null; source: string; clinic_name: string }>;
  allergies: Array<{ id: string; substance: string; reaction: string | null; severity: string | null; source: string; clinic_name: string }>;
  attachments: Array<{ id: string; file_name: string; mime_type: string; size_bytes: number; kind: string; created_at: string; clinic_name: string }>;
};

export default async function PatientPortalPage() {
  const isDemo = (await isDemoSession()) || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  let snapshot: PortalSnapshot;
  let userEmail = 'patient@almada.eg';

  if (isDemo) {
    snapshot = {
      patients: [
        {
          id: '33333333-3333-3333-3333-333333333331',
          clinic_id: '00000000-0000-0000-0000-000000000001',
          file_number: '000101',
          full_name: 'محمد إبراهيم حسن',
          clinic_name: 'عيادة المدى التخصصية',
          last_visit_at: new Date().toISOString(),
          blood_type: 'A+',
        },
      ],
      appointments: [
        {
          id: '44444444-4444-4444-4444-444444444441',
          date: new Date().toISOString().slice(0, 10),
          time: '10:00',
          status: 'confirmed',
          clinic_name: 'عيادة المدى التخصصية',
          doctor_name: 'د. أحمد مصطفى شريف',
        },
      ],
      records: [
        {
          id: '55555555-5555-5555-5555-555555555551',
          created_at: new Date().toISOString(),
          chief_complaint: 'المريض يعاني من إجهاد عام واضطراب في قراءات السكر.',
          diagnosis: 'داء السكري من النوع الثاني غير المنضبط جزئياً.',
          treatment_plan: '1. Metformin 1000mg قرص مرتين يومياً مع وجبات الطعام.\n2. فحص السكر التراكمي دورياً كل 3 أشهر.\n3. المشي 30 دقيقة يومياً وتجنب السكريات البسيطة.',
          clinic_name: 'عيادة المدى التخصصية',
          doctor_name: 'د. أحمد مصطفى شريف',
        },
      ],
      conditions: [
        {
          id: 'cond-1',
          name: 'داء السكري (Type 2 Diabetes Mellitus)',
          status: 'active',
          diagnosed_at: '2024-02-10',
          source: 'clinical',
          clinic_name: 'عيادة المدى التخصصية',
        },
        {
          id: 'cond-2',
          name: 'ارتفاع طفيف في ضغط الدم (Borderline Hypertension)',
          status: 'monitoring',
          diagnosed_at: '2024-05-18',
          source: 'clinical',
          clinic_name: 'عيادة الباطنة الموحدة',
        },
      ],
      allergies: [
        {
          id: 'all-1',
          substance: 'Penicillin (بنسلين ومشتقاته)',
          reaction: 'صدمة حساسية شديدة وطفح جلدي وضيق تنفس (Anaphylaxis Risk)',
          severity: 'high',
          source: 'patient_reported',
          clinic_name: 'عيادة المدى التخصصية',
        },
      ],
      attachments: [
        {
          id: 'att-1',
          file_name: 'تقرير_تحليل_سكر_تراكمي_HbA1c_المختبر.pdf',
          mime_type: 'application/pdf',
          size_bytes: 345000,
          kind: 'lab_report',
          created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
          clinic_name: 'معمل المدى للتحاليل الطبية',
        },
        {
          id: 'att-2',
          file_name: 'أشعة_سونار_البطن_والحوض.pdf',
          mime_type: 'application/pdf',
          size_bytes: 820000,
          kind: 'radiology_report',
          created_at: new Date(Date.now() - 86400000 * 12).toISOString(),
          clinic_name: 'مركز المدى للأشعة',
        },
      ],
    };
  } else {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login');
    userEmail = user.email ?? '';

    const { data, error } = await supabase.rpc('get_my_patient_portal_snapshot');
    if (error) {
      return (
        <PortalShell email={userEmail} isDemo={isDemo}>
          <Notice>تعذّر تحميل الملف الصحي الآن. حاول مرة أخرى لاحقًا.</Notice>
        </PortalShell>
      );
    }
    snapshot = (data ?? {}) as PortalSnapshot;
  }

  const [
    providers,
    offers,
    ads,
    initialGeoResult,
    wearables,
    reminders,
    refills,
    vaccinations,
    sosEvents,
    reviews,
    insurancePolicies,
    telemedicineSessions,
  ] = await Promise.all([
    listProviderProfiles(),
    listLiveOffers(),
    listLiveAdCampaigns('patient'),
    findNearestPharmaciesForPrescription(['Glucophage 1000mg XR', 'Concor 5mg']),
    listWearableReadings(),
    listMedicationReminders(),
    listRefillRequests(),
    listPediatricVaccinations(),
    listEmergencySOSEvents(),
    listServiceReviews(),
    listInsurancePolicies(),
    listTelemedicineSessions(),
  ]);

  const initialLabMatches = findNearestDiagnosticCenters('lab', ['HbA1c', 'CBC']);
  const initialRadMatches = findNearestDiagnosticCenters('radiology', ['MRI']);
  const riskAssessment = evaluatePatientRiskTrends(wearables);

  const patients = snapshot.patients ?? [];
  const records = snapshot.records ?? [];
  const attachments = snapshot.attachments ?? [];
  const appointments = snapshot.appointments ?? [];
  const conditions = snapshot.conditions ?? [];
  const allergies = snapshot.allergies ?? [];
  const primaryPatient = patients[0] || null;

  return (
    <PortalShell email={userEmail} isDemo={isDemo}>
      {/* Overview Metric Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="ملفات مرتبطة بحسابك" value={patients.length} icon="📁" />
        <SummaryCard label="مواعيد مسجلة" value={appointments.length} icon="🗓️" />
        <SummaryCard label="زيارات موثقة" value={records.length} icon="🩺" />
        <SummaryCard label="تقارير ومعامل وأشعة" value={attachments.length} icon="📑" />
      </section>

      {/* 1. Patient Safety Card */}
      <section id="safety-card" className="relative overflow-hidden rounded-2xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-950 via-slate-900 to-teal-950 p-6 text-white shadow-xl">
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 border border-emerald-500/30">
              <span>جواز السفر الطبي الذكي · خاص بك وحدك</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white">
              {primaryPatient?.full_name || 'ملف المريض الموحد'}
            </h2>
            <p className="text-xs text-emerald-200/80 leading-relaxed max-w-2xl">
              لوحتك الصحية المعزولة بالكامل: تتابع منها زياراتك وروشتاتك وتحاليلك، وتستعرض عروض الأطباء الأفراد والمراكز والمعامل ومراكز الأشعة وتتواصل معهم مباشرة.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl bg-white/10 p-3 text-center border border-white/10">
              <p className="text-[10px] text-slate-300">فصيلة الدم</p>
              <p className="text-2xl font-black text-rose-400">{primaryPatient?.blood_type || 'A+'}</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3 text-center border border-white/10">
              <p className="text-[10px] text-slate-300">رقم الملف</p>
              <p className="text-sm font-mono font-bold text-emerald-300">{primaryPatient?.file_number || 'MED-000101'}</p>
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-emerald-500/20 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-rose-950/40 border border-rose-500/40 p-3.5">
            <p className="text-xs font-bold text-rose-300 mb-2">⛔ الحساسيات الدوائية المسجلة ({allergies.length})</p>
            <div className="flex flex-wrap gap-2">
              {allergies.length === 0 ? (
                <span className="text-xs text-rose-200/70">لا توجد حساسيات مسجلة.</span>
              ) : (
                allergies.map((all) => (
                  <span key={all.id} className="rounded-lg bg-rose-900/60 border border-rose-500/50 px-2.5 py-1 text-xs font-bold text-white">
                    {all.substance}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl bg-teal-950/40 border border-teal-500/40 p-3.5">
            <p className="text-xs font-bold text-teal-300 mb-2">🩺 الأمراض المزمنة ({conditions.length})</p>
            <div className="flex flex-wrap gap-2">
              {conditions.length === 0 ? (
                <span className="text-xs text-teal-200/70">لا توجد حالات مزمنة مسجلة.</span>
              ) : (
                conditions.map((c) => (
                  <span key={c.id} className="rounded-lg bg-teal-900/60 border border-teal-500/50 px-2.5 py-1 text-xs font-semibold text-white">
                    {c.name}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Geo-Stock Pharmacy/Lab/Radiology Finder, Wearables, Predictive AI, Reminders, Vaccinations, Insurance, Telemedicine, SOS & Reviews */}
      <PortalHealthHubClient
        initialGeoResult={initialGeoResult}
        initialLabMatches={initialLabMatches}
        initialRadMatches={initialRadMatches}
        wearables={wearables}
        riskAssessment={riskAssessment}
        reminders={reminders}
        refills={refills}
        vaccinations={vaccinations}
        sosEvents={sosEvents}
        reviews={reviews}
        insurancePolicies={insurancePolicies}
        telemedicineSessions={telemedicineSessions}
        providers={providers}
      />

      {/* 3. Interactive Providers Directory (Independent Doctors + Centers + Labs + Radiology + Pharmacies + Supplies), Offers & Ads */}
      <PortalDirectoryClient providers={providers} offers={offers} ads={ads} />

      {/* 3. Medical Records & E-Prescriptions */}
      <section id="records" className="portal-card">
        <SectionHeading
          title="ملفي الصحي والروشتات الإلكترونية"
          note="السجلات والروشتات المعتمدة من الأطباء الخاصة بحسابك فقط."
        />
        {records.length === 0 ? (
          <Empty>لا توجد زيارات طبية موثقة بملفك حتى الآن.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {records.map((record) => (
              <li key={record.id} className="py-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{record.diagnosis || record.chief_complaint || 'زيارة طبية عامة'}</p>
                    <span className="text-xs text-slate-500">
                      {record.clinic_name} {record.doctor_name ? `· ${record.doctor_name}` : ''} · {formatDate(record.created_at)}
                    </span>
                  </div>
                  <span className="rounded-full bg-emerald-100 text-emerald-800 text-xs px-2.5 py-0.5 font-bold">معتمد سريرياً</span>
                </div>
                {record.chief_complaint && (
                  <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <strong>الشكوى:</strong> {record.chief_complaint}
                  </p>
                )}
                {record.treatment_plan && (
                  <div className="text-xs text-slate-700 bg-teal-50/50 p-2.5 rounded-lg border border-teal-100">
                    <strong className="text-teal-900 block mb-1">الخطة العلاجية والروشتة:</strong>
                    <pre className="whitespace-pre-wrap font-sans text-xs">{record.treatment_plan}</pre>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 4. Labs & Radiology Attachments */}
      <section id="reports" className="portal-card">
        <SectionHeading
          title="التحاليل والأشعة والمرفقات الطبية"
          note="روابط تحميل آمنة وموقّعة لتقاريرك الطبية فقط."
        />
        {attachments.length === 0 ? (
          <Empty>لا توجد تحاليل أو أشعة مسجلة بملفك حتى الآن.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {attachments.map((file) => (
              <li key={file.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                <div>
                  <p className="font-bold text-slate-900 text-sm">{file.file_name}</p>
                  <p className="text-xs text-slate-500">
                    {fileKind(file.kind)} · {file.clinic_name} · {formatDate(file.created_at)} · {formatSize(file.size_bytes)}
                  </p>
                </div>
                <AttachmentLink id={file.id} fileName={file.file_name} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 5. My Appointments */}
      <section id="appointments" className="portal-card">
        <SectionHeading title="مواعيدي القادمة والسابقة" note="متابعة الحجوزات المسجلة على ملفك." />
        {appointments.length === 0 ? (
          <Empty>لا توجد مواعيد مسجلة بحسابك.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {appointments.map((a) => (
              <li key={a.id} className="py-3 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <p className="font-bold text-slate-900">{a.clinic_name} — {a.doctor_name || 'طبيب العيادة'}</p>
                  <p className="text-xs text-slate-500">التاريخ: {formatDate(a.date)} الساعة {a.time.slice(0, 5)}</p>
                </div>
                <span className="rounded-full bg-teal-100 text-teal-800 px-3 py-1 text-xs font-bold">
                  {a.status === 'confirmed' ? 'مؤكد' : a.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 6. Link Clinic File */}
      <section id="privacy" className="portal-card">
        <SectionHeading
          title="ربط ملف عيادة أو معمل بحسابك"
          note="أدخل رقم هاتفك أو رقم الملف لربط سجلك الطبي من أي جهة تستخدم نظام المدى."
        />
        <PortalLinkRequest />
      </section>
    </PortalShell>
  );
}

function PortalShell({
  email,
  isDemo,
  children,
}: {
  email: string;
  isDemo: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-8" dir="rtl">
      <div className="mx-auto max-w-5xl space-y-6">
        {isDemo && (
          <div className="rounded-2xl border border-teal-200 bg-teal-50/90 p-4 text-teal-950 shadow-xs space-y-2">
            <p className="font-bold text-xs">🛡️ وضع المريض المعزول (معاينة حية)</p>
            <DemoRoleSwitcher currentRole="patient" currentOrgType="clinic" />
          </div>
        )}

        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="eyebrow text-teal-700 font-bold">المدى للرعاية الصحية الموحدة · بوابة المريض المعزولة</p>
            <h1 className="text-2xl font-black text-slate-900">بوابتك الصحية ودليل الأطباء والعروض</h1>
            <p className="mt-1 text-xs text-slate-500 font-mono">{email}</p>
          </div>
          <SignOutButton />
        </header>

        <nav
          aria-label="أقسام بوابة المريض"
          className="flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 text-xs font-semibold shadow-sm"
        >
          <a className="nav-chip hover:bg-slate-100 px-3 py-1.5 rounded-lg transition" href="#safety-card">كارت السلامة</a>
          <a className="nav-chip hover:bg-slate-100 px-3 py-1.5 rounded-lg transition" href="#geo-finder">أقرب صيدلية ومعمل</a>
          <a className="nav-chip hover:bg-slate-100 px-3 py-1.5 rounded-lg transition" href="#wearables">الساعة الذكية والذكاء التنبؤي</a>
          <a className="nav-chip hover:bg-slate-100 px-3 py-1.5 rounded-lg transition" href="#reminders">الأدوية والتطعيمات</a>
          <a className="nav-chip hover:bg-slate-100 px-3 py-1.5 rounded-lg transition" href="#providers-directory">الأطباء الأفراد والمراكز</a>
          <a className="nav-chip hover:bg-slate-100 px-3 py-1.5 rounded-lg transition" href="#offers">العروض</a>
          <a className="nav-chip hover:bg-slate-100 px-3 py-1.5 rounded-lg transition" href="#records">الروشتات والزيارات</a>
          <a className="nav-chip hover:bg-slate-100 px-3 py-1.5 rounded-lg transition" href="#reports">التحاليل والأشعة</a>
          <a className="nav-chip hover:bg-slate-100 px-3 py-1.5 rounded-lg transition" href="#reviews">التقييمات</a>
        </nav>

        {children}

        <footer className="px-2 pb-6 text-xs leading-6 text-slate-500 text-center border-t border-slate-200 pt-4">
          شبكة المدى الطبية الموحدة © 2026 · بوابة المريض معزولة بالكامل وفقاً لقانون حماية البيانات المصري 151/2020.
        </footer>
      </div>
    </main>
  );
}

function SummaryCard({ label, value, icon }: { label: string; value: number; icon: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex items-center justify-between">
      <div>
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-black text-slate-900">{value}</p>
      </div>
      <span className="text-3xl p-2 bg-slate-50 rounded-xl border border-slate-100">{icon}</span>
    </div>
  );
}

function SectionHeading({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg bg-slate-50 p-4 text-xs text-slate-600 border border-slate-100">{children}</p>;
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 font-medium">{children}</div>;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('ar-EG');
}

function formatSize(size: number) {
  if (!Number.isFinite(size) || size <= 0) return 'حجم غير محدد';
  return size < 1_000_000 ? `${Math.round(size / 1000)} كيلوبايت` : `${(size / 1_000_000).toFixed(1)} ميجابايت`;
}

function fileKind(kind: string) {
  const value = kind.toLowerCase();
  if (value.includes('lab') || value.includes('analysis')) return 'تحليل دم / معملي';
  if (value.includes('image') || value.includes('radiology') || value.includes('scan')) return 'تقرير أشعة تشخيصية';
  return 'مستند طبي معتمد';
}
