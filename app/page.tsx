import Link from 'next/link';
import { redirect } from 'next/navigation';
import { listPatients } from '@/lib/patients';
import { listDoctors, listBranches } from '@/lib/staff';
import { countAppointmentsForToday } from '@/lib/appointments';
import { getTotalRevenue } from '@/lib/billing';
import { requireWorkspaceAccess } from '@/lib/session';
import { getDefaultHomeForUser } from '@/lib/rbac';
import { PatientForm } from '@/app/patients/patient-form';
import { WorkspaceShell } from '@/app/components/workspace-shell';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const session = await requireWorkspaceAccess('/');
  const { membership, clinic } = session;

  // Redirect specialized entity owners & specialized staff to their dedicated workspace
  const defaultHome = getDefaultHomeForUser(membership.role, clinic.org_type);
  if (defaultHome !== '/') {
    redirect(defaultHome);
  }

  let patients: Awaited<ReturnType<typeof listPatients>> = [];
  let doctors: Awaited<ReturnType<typeof listDoctors>> = [];
  let branches: Awaited<ReturnType<typeof listBranches>> = [];
  let todayAppointments = 0;
  let revenue = 0;
  let error: string | null = null;

  try {
    const [pts, docs, branchList, apptsCount, rev] = await Promise.all([
      listPatients({ limit: 25 }),
      listDoctors(),
      listBranches(),
      countAppointmentsForToday(),
      getTotalRevenue(),
    ]);
    patients = pts;
    doctors = docs;
    branches = branchList;
    todayAppointments = apptsCount;
    revenue = rev;
  } catch (e) {
    error = e instanceof Error ? e.message : 'تعذّر تحميل البيانات';
  }

  return (
    <WorkspaceShell
      session={session}
      activePath="/"
      actions={
        <Link href="/network" className="secondary-button inline-flex items-center text-xs">
          🌐 الشبكة والتوريد والإعلانات
        </Link>
      }
    >
      {/* Live Metrics Stats */}
      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="المرضى المسجلون" value={patients.length} tone="blue" href="/patients" />
        <Stat label="الأطباء المتاحون" value={doctors.length} tone="green" href="/settings/staff" />
        <Stat label="مواعيد اليوم" value={todayAppointments} tone="amber" href="/appointments" />
        <Stat label="الإيرادات المحصلة" value={`${revenue.toLocaleString('ar-EG')} ج.م`} tone="slate" href="/billing" />
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          تعذّر تحميل البيانات: {error}
        </div>
      )}

      <PatientForm doctors={doctors} branches={branches} />

      {/* Recent Patients */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-slate-900">أحدث المرضى</h2>
          <Link href="/patients" className="text-sm font-semibold text-teal-800 hover:underline">
            كل المرضى ←
          </Link>
        </div>
        {patients.length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-600">لا توجد سجلات مرضى حتى الآن.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {patients.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 py-3">
                <Link href={`/patients/${p.id}`} className="min-w-0">
                  <p className="font-medium text-slate-900 hover:text-teal-800">{p.full_name}</p>
                  <p className="text-sm text-slate-500">{p.file_number} · {p.phone}</p>
                </Link>
                <time className="shrink-0 text-xs text-slate-400" dateTime={p.created_at}>
                  {new Date(p.created_at).toLocaleDateString('ar-EG')}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </WorkspaceShell>
  );
}

function Stat({
  label,
  value,
  tone,
  href,
}: {
  label: string;
  value: string | number;
  tone: 'blue' | 'green' | 'amber' | 'slate';
  href?: string;
}) {
  const tones = {
    blue: 'bg-blue-50 text-blue-900',
    green: 'bg-emerald-50 text-emerald-900',
    amber: 'bg-amber-50 text-amber-900',
    slate: 'bg-slate-100 text-slate-900',
  };
  const content = (
    <div className={`rounded-xl p-5 ${tones[tone]} transition hover:opacity-95`}>
      <p className="text-xs opacity-75">{label}</p>
      <p className="mt-1 text-2xl font-bold truncate">{value}</p>
    </div>
  );

  return href ? <Link href={href}>{content}</Link> : content;
}
