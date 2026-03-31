import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const RESERVED_SUBDOMAINS = new Set(["www", "app", "admin", "api"]);

export async function proxy(request: NextRequest) {
  // Run Supabase session refresh on every request
  const sessionResponse = await updateSession(request);

  const hostname = request.headers.get("host") ?? "";
  const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN ?? "fflsite.ai";

  // Strip port for comparison (useful in local dev, e.g. localhost:3000)
  const hostWithoutPort = hostname.replace(/:\d+$/, "");

  // Detect subdomain: e.g. smithsfirearms.fflsite.ai → subdomain = "smithsfirearms"
  let subdomain: string | null = null;

  if (
    hostWithoutPort !== appDomain &&
    hostWithoutPort.endsWith(`.${appDomain}`)
  ) {
    const candidate = hostWithoutPort.slice(
      0,
      hostWithoutPort.length - appDomain.length - 1
    );
    // Only treat as a dealer subdomain if it is a single-level, non-reserved label
    if (candidate && !candidate.includes(".") && !RESERVED_SUBDOMAINS.has(candidate)) {
      subdomain = candidate;
    }
  }

  const { pathname } = request.nextUrl;

  // --- Subdomain → dealer rewrite ---
  if (subdomain) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = `/dealer/${subdomain}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  // --- Protected route guard ---
  const isProtected =
    pathname.startsWith("/dashboard") || pathname.startsWith("/admin");

  if (isProtected) {
    // Re-create a Supabase client to read the session that updateSession just
    // refreshed.  We import lazily to keep the proxy bundle lean.
    const { createServerClient } = await import("@supabase/ssr");

    // Build a minimal response so we can inspect cookies set by updateSession
    const tempResponse = NextResponse.next({ request });
    // Merge cookies from sessionResponse into the temp response so the client
    // can read the refreshed tokens
    sessionResponse.cookies.getAll().forEach(({ name, value }) => {
      tempResponse.cookies.set(name, value);
    });

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          // eslint-disable-next-line @typescript-eslint/no-empty-function
          setAll() {},
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      return NextResponse.redirect(loginUrl);
    }
  }

  // Return the session-refreshed response for all other routes
  return sessionResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static  (static files)
     * - _next/image   (image optimisation)
     * - favicon.ico   (browser favicon)
     * - public assets (files with a dot-extension in the root)
     */
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
