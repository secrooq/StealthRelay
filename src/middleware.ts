if (typeof globalThis !== "undefined") {
  const g = globalThis as any;
  if (!g.process) g.process = {};
  
  try {
    // Copy Cloudflare edge environment bindings safely without replacing the process.env Proxy
    const cfEnv = g.__cloudflare_env;
    if (cfEnv && typeof cfEnv === "object" && g.process.env) {
      for (const key of Object.keys(cfEnv)) {
        try {
          g.process.env[key] = String(cfEnv[key]);
        } catch (e) {
          // Ignore read-only or proxy-level set failures outside requests
        }
      }
    }
    
    // Apply defaults safely if they are not already set
    if (g.process.env) {
      try {
        // Runtime AUTH_SECRET is resolved dynamically when needed by NextAuth
        if (!g.process.env.AUTH_TRUST_HOST) {
          g.process.env.AUTH_TRUST_HOST = "true";
        }
      } catch (e) {
        // Ignore read-only or proxy-level set failures outside requests
      }
    }
  } catch (e) {
    console.error("[MIDDLEWARE_ENV_PATCH_ERROR] Failed to patch process.env:", e);
  }
}


import { auth } from "@/auth";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, getEnv } from "@/lib/db";

const CACHEABLE_PUBLIC_PATHS = new Set([
  "/",
  "/pricing",
  "/products",
  "/features",
  "/security",
  "/about",
  "/contact",
  "/blog",
  "/legal",
  "/terms",
  "/privacy",
  "/dpa",
  "/cookie-policy",
  "/solutions",
  "/docs",
  "/status",
]);

// Protected paths requiring active user session (All 12 Sovereign Products + User Dashboards)
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/relay",
  "/stealthrelay",
  "/vault",
  "/stealthvault",
  "/secret",
  "/stealthvanish",
  "/pass",
  "/stealthpass",
  "/stealthchat",
  "/share",
  "/stealthshare",
  "/notes",
  "/stealthnotes",
  "/calendar",
  "/stealthcalendar",
  "/book",
  "/stealthbookings",
  "/meeting",
  "/stealthmeeting",
  "/contacts",
  "/stealthcontacts",
  "/tasks",
  "/stealthtasks",
  "/crm",
  "/stealthcrm",
  "/settings"
];

export default async function middleware(req: NextRequest) {
  try {
    const pathname = req.nextUrl.pathname;
    const hostname = req.nextUrl.hostname;
    const hasSessionCookie =
      req.cookies.has("authjs.session-token") ||
      req.cookies.has("__Secure-authjs.session-token");
    
    // A. ENFORCE STAGING BASIC AUTHENTICATION GATE
    const stagingPass = getEnv("STAGING_PASS");
    if (stagingPass) {
      const authHeader = req.headers.get("authorization");
      const expectedUser = getEnv("STAGING_USER") || "admin";
      
      let authenticated = false;
      if (authHeader && authHeader.startsWith("Basic ")) {
        try {
          const credentials = atob(authHeader.substring(6)).split(":");
          if (credentials[0] === expectedUser && credentials[1] === stagingPass) {
            authenticated = true;
          }
        } catch (e) {
          // Gracefully ignore malformed Base64 headers
        }
      }
      
      if (!authenticated) {
        return new NextResponse("Unauthorized Operational Entry.", {
          status: 401,
          headers: {
            "WWW-Authenticate": 'Basic realm="StealthRelay Staging Matrix"',
          },
        });
      }
    }

    // 1. CANONICAL DOMAIN REDIRECT (.pages.dev bypass)
    // Only redirect production pages.dev subdomain if not running staging/preview sandboxes
    if (hostname === "stealthrelay-antigravity.pages.dev" && !stagingPass && pathname !== "/api/test-sync") {
      const targetUrl = new URL(pathname + req.nextUrl.search, "https://stealthrelay.com");
      return NextResponse.redirect(targetUrl, { status: 308 });
    }

    // 2. PUBLIC OPEN-SOURCE USER EDITION (Admin gateway excluded)
    if (pathname.startsWith("/admin") || pathname.startsWith("/stealthadmin")) {
      return new NextResponse("Not Found", { status: 404 });
    }

    // 3. USER AREA SECURITY GATING (lazy-invoke auth() only for protected routes or active sessions on /login)
    // Allow public access to public booking profile pages, public recipient share links, and instant meeting rooms
    const isPublicRecipientRoute =
      pathname.startsWith("/book/") ||
      pathname.startsWith("/notes/share/") ||
      pathname.startsWith("/pass/share/") ||
      pathname.startsWith("/s/") ||
      pathname.startsWith("/meeting/");
    const isProtected =
      !isPublicRecipientRoute &&
      PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

    if (isProtected || (pathname === "/login" && hasSessionCookie)) {
      const session = await auth();
      if (isProtected) {
        if (!session) {
          const loginUrl = new URL("/login", req.url);
          loginUrl.searchParams.set("callbackUrl", req.url);
          return NextResponse.redirect(loginUrl);
        }
        if ((session?.user as any)?.twoFactorPending) {
          const twoFaUrl = new URL("/login", req.url);
          twoFaUrl.searchParams.set("step", "2fa");
          twoFaUrl.searchParams.set("callbackUrl", req.url);
          return NextResponse.redirect(twoFaUrl);
        }
      }
    }

    // 4. STATIC-SHELL REWRITES FOR DYNAMIC CLIENT ROUTES (keeps Cloudflare Worker under 25 MiB limit)
    const STATIC_PRODUCT_SLUGS = new Set([
      "bookings", "calendar", "canvas", "chat", "contacts", "crm", "meeting",
      "notes", "pass", "relay", "share", "sheet", "sign", "tasks", "vanish", "vault", "writer", "view",
    ]);
    const rewritePrefixes = [
      "/embed/book/",
      "/notes/share/",
      "/pass/share/",
      "/book/",
      "/canvas/",
      "/chat/",
      "/meeting/",
      "/sheet/",
      "/s/",
      "/sign/",
      "/verify/",
      "/v/",
      "/writer/",
    ];
    for (const prefix of rewritePrefixes) {
      if (pathname.startsWith(prefix) && pathname !== `${prefix}view`) {
        return NextResponse.rewrite(new URL(`${prefix}view${req.nextUrl.search}`, req.url));
      }
    }
    if (pathname.startsWith("/embed/") && pathname !== "/embed/view" && !pathname.startsWith("/embed/book")) {
      return NextResponse.rewrite(new URL(`/embed/view${req.nextUrl.search}`, req.url));
    }
    if (pathname.startsWith("/products/")) {
      const rest = pathname.slice("/products/".length).split("/")[0];
      if (rest && !STATIC_PRODUCT_SLUGS.has(rest)) {
        return NextResponse.rewrite(new URL(`/products/view${req.nextUrl.search}`, req.url));
      }
    }

    const response = NextResponse.next();
    if (
      CACHEABLE_PUBLIC_PATHS.has(pathname) &&
      !stagingPass &&
      !hasSessionCookie
    ) {
      response.headers.set(
        "Cache-Control",
        "public, max-age=30, s-maxage=180, stale-while-revalidate=600"
      );
    }
    return response;
  } catch (error) {
    console.error("[MIDDLEWARE_CRITICAL_RECOVERY]", error);
    return NextResponse.next();
  }
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
