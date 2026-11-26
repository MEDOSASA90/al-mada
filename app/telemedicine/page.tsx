import { requireWorkspaceAccess } from '@/lib/session';
import { listTelemedicineSessions } from '@/lib/operations-extended';
import { WorkspaceShell } from '@/app/components/workspace-shell';
import { createTelemedicineAction, updateTelemedicineStatusAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function TelemedicinePage() {
  const session = await requireWorkspaceAccess('/telemedicine');
  const sessions = await listTelemedicineSessions();

  return (
    <WorkspaceShell
      session={session}
      activePath="/telemedicine"
      title={`الاستشارات الطبية المرئية عن بُعد · ${session.clinic.name_ar}`}
      subtitle="إدارة جلسات الكشف بالفيديو عبر الموبايل والمتصفح، وربط ملخص الجلسة مباشرة بملف المريض."
    >
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-4">📹 جدولة استشارة فيديو جديدة</h2>
        <form action={createTelemedicineAction} className="grid gap-3 sm:grid-cols-3">
          <input name="patient_name" required placeholder="اسم المريض" className="field" />
          <input name="doctor_name" required defaultValue="د. أحمد مصطفى شريف" placeholder="اسم الطبيب" className="field" />
          <input name="scheduled_at" type="datetime-local" className="field" />
          <input name="fee_egp" type="number" min="0" defaultValue="300" placeholder="رسوم الاستشارة ج.م" className="field" />
          <input name="clinical_summary" placeholder="سبب الاستشارة أو الملاحظات..." className="field sm:col-span-2" />
          <button type="submit" className="primary-button sm:col-span-3 text-xs">إنشاء غرفة الفيديو الآمنة</button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">جدول الجلسات المرئية ({sessions.length})</h2>
        <div className="divide-y divide-slate-100">
          {sessions.map((tm) => (
            <div key={tm.id} className="py-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900 text-sm">
                    {tm.patient_name} — <span className="text-teal-800">{tm.doctor_name}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    غرفة رقم: <strong className="font-mono">{tm.meeting_room_id}</strong> · الموعد: {tm.scheduled_at} · {tm.fee_egp} ج.م
                  </p>
                </div>
                <span className="rounded-full bg-indigo-50 text-indigo-900 px-3 py-1 text-xs font-bold">
                  {tm.status}
                </span>
              </div>
              <form action={updateTelemedicineStatusAction} className="flex flex-wrap gap-2 items-center">
                <input type="hidden" name="id" value={tm.id} />
                <select name="status" defaultValue={tm.status} className="field max-w-[160px] text-xs">
                  <option value="scheduled">مجدولة</option>
                  <option value="live">مباشرة الآن</option>
                  <option value="completed">منتهية وموثقة</option>
                  <option value="cancelled">ملغاة</option>
                </select>
                <input
                  name="clinical_summary"
                  defaultValue={tm.clinical_summary}
                  placeholder="ملخص الاستشارة والتوصيات..."
                  className="field flex-1 min-w-[200px] text-xs"
                />
                <button type="submit" className="secondary-button text-xs py-2 px-3">حفظ وتوثيق</button>
              </form>
            </div>
          ))}
        </div>
      </section>
    </WorkspaceShell>
  );
}
