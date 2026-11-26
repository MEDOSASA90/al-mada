import Link from 'next/link';
import { type CurrentSession } from '@/lib/session';
import { getOrgConfig } from '@/lib/organizations';
import { getAuthorizedNavItems, getRoleLabelAr } from '@/lib/rbac';
import { DemoRoleSwitcher } from '@/app/demo-role-switcher';
import { SignOutButton } from '@/app/sign-out-button';

export function WorkspaceShell({
  session,
  activePath,
  title,
  subtitle,
  actions,
  children,
}: {
  session: CurrentSession;
  activePath: string;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, membership, clinic, isDemo } = session;
  const orgConfig = getOrgConfig(clinic.org_type);
  const navItems = getAuthorizedNavItems(membership.role, clinic.org_type);

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-8" dir="rtl">
      <div className="mx-auto max-w-6xl space-y-5">
        {isDemo && (
          <div className="rounded-2xl border border-teal-200 bg-teal-50/90 p-4 text-teal-950 shadow-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">{orgConfig.icon}</span>
                <div>
                  <p className="font-bold text-xs sm:text-sm">
                    وضع المعاينة الحية · {orgConfig.labelAr}
                  </p>
                  <p className="text-[11px] text-teal-800">
                    بدّل بين الكيانات (عيادة، معمل، أشعة، صيدلية، مكتب مستلزمات، شركة أدوية) والأدوار لرؤية كل سيستم منفصل.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center rounded-full bg-teal-800 px-3 py-1 text-[11px] font-bold text-white">
                {getRoleLabelAr(membership.role)}
              </span>
            </div>
            <DemoRoleSwitcher currentRole={membership.role} currentOrgType={clinic.org_type} />
          </div>
        )}

        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                <span>{orgConfig.icon}</span>
                <span>{orgConfig.shortLabelAr}</span>
              </span>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs font-semibold text-teal-800">{getRoleLabelAr(membership.role)}</span>
            </div>
            <h1 className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900">
              {title || clinic.name_ar || clinic.name}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">
              {subtitle || `${clinic.name_ar} · ${user.email}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            <SignOutButton />
          </div>
        </header>

        <nav
          aria-label="الشاشات المصرح بها"
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs"
        >
          {navItems.map((item) => {
            const isActive =
              item.href === '/' ? activePath === '/' : activePath === item.href || activePath.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  isActive
                    ? 'bg-teal-800 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-700 hover:bg-teal-50 hover:text-teal-900 border border-slate-200'
                }`}
                title={item.description}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {children}
      </div>
    </main>
  );
}
