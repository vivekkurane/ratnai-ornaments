import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { updateSession } from "@/lib/supabase/proxy";

const intlMiddleware = createIntlMiddleware(routing);

const PUBLIC_ADMIN_PATHS = ["/admin/login"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Back-office and auth callbacks: session refresh + authentication gate.
  // Authorisation (role) is enforced again in server code and by RLS.
  if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/auth/")) {
    const { response, isAuthenticated } = await updateSession(request);

    const isPublicAdminPath = PUBLIC_ADMIN_PATHS.some((p) => pathname === p);
    if (pathname.startsWith("/admin") && !isPublicAdminPath && !isAuthenticated) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      const redirect = NextResponse.redirect(loginUrl);
      for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
      return redirect;
    }
    return response;
  }

  // Public site: locale detection and /en|/mr|/hi prefixing.
  return intlMiddleware(request);
}

export const config = {
  // Skip Next internals and files with an extension (icons, images, robots.txt…).
  matcher: ["/((?!_next|_vercel|.*\\..*).*)"],
};
