import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ClinicForm } from './clinic-form';

export default async function OnboardingPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (configured) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login');
    const { data: membership } = await supabase.from('user_clinic_memberships').select('id').limit(1).maybeSingle();
    if (membership) redirect('/');
  }

  return (
    <main className="auth-shell" dir="rtl">
      <section className="auth-card max-w-2xl w-full">
        <p className="eyebrow">المدى · إعداد المنشأة والنظام المتخصص</p>
        <h1 className="text-2xl font-bold">اختر نوع كيانك وأنشئ نظامك المتكامل</h1>
        <p className="mt-2 mb-6 text-sm text-slate-600">
          كل كيان (عيادة، طبيب فردي، معمل تحاليل، مركز أشعة، صيدلية، مكتب مستلزمات، أو شركة أدوية) يحصل على نظام معزول بالكامل لإدارة الموظفين والمخزون والحسابات والتوريد.
        </p>
        <ClinicForm />
      </section>
    </main>
  );
}
