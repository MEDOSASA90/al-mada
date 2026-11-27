import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { canAccessRoute, getDefaultHomeForUser, VALID_DEMO_ROLES } from '@/lib/rbac';
import { isValidOrgType, type OrgType } from '@/lib/organizations';

export async function refreshSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // 1. If demo role is selected, apply strict workspace route enforcement immediately
  const demoRole = request.cookies.get('almada_demo_role')?.value;
  const demoOrgCookie = request.cookies.get('almada_demo_org_type')?.value;
  const demoOrgType: OrgType = isValidOrgType(demoOrgCookie) ? demoOrgCookie : 'clinic';

  if (demoRole && (VALID_DEMO_ROLES as readonly string[]).includes(demoRole)) {
    const pathname = request.nextUrl.pathname;
    if (pathname === '/login') {
      const target = request.nextUrl.clone();
      target.pathname = getDefaultHomeForUser(demoRole, demoOrgType);
      target.search = '';
      return NextResponse.redirect(target);
    }

    const isStaticOrAuth =
      pathname.startsWith('/_next') ||
      pathname.startsWith('/api/') ||
      pathname === '/manifest.webmanifest' ||
      pathname.startsWith('/auth/') ||
      pathname === '/onboarding' ||
      pathname === '/forgot-password' ||
      pathname === '/reset-password';

    if (!isStaticOrAuth && !canAccessRoute(demoRole, demoOrgType, pathname)) {
      const fallback = request.nextUrl.clone();
      fallback.pathname = getDefaultHomeForUser(demoRole, demoOrgType);
      fallback.search = '';
      return NextResponse.redirect(fallback);
    }

    return response;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const isPublic = request.nextUrl.pathname === '/login'
    || request.nextUrl.pathname === '/forgot-password'
    || request.nextUrl.pathname === '/reset-password'
    || request.nextUrl.pathname === '/manifest.webmanifest'
    || request.nextUrl.pathname.startsWith('/auth/');

  if (!user && !isPublic) {
    if (request.nextUrl.pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const login = request.nextUrl.clone();
    login.pathname = '/login';
    login.searchParams.set('next', request.nextUrl.pathname);
    const redirect = NextResponse.redirect(login);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  if (user && request.nextUrl.pathname === '/login') {
    const home = request.nextUrl.clone();
    home.pathname = '/';
    home.search = '';
    const redirect = NextResponse.redirect(home);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}
