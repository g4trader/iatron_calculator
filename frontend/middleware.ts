import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Public entry points: one marketing page and the existing application/access flows.
const publicPageRoutes = new Set([
  "/", "/aplicacao", "/minha-pediatron", "/login",
  "/cadastro", "/register", "/mentory/login", "/mentory/register",
  "/forgot-password", "/reset-password", "/verify-email", "/resend-verification",
  "/mentory/privacidade", "/mentory/termos"
]);
const accountTokenRoutes = new Set(["/reset-password", "/verify-email", "/forgot-password", "/resend-verification"]);
const retiredLandingRoutes = new Set([
  "/mentory", "/ped-expert-mentory", "/ped-expert-mentory-lancamento",
  "/ped-expert-mentory-premium", "/ped-expert-mentory-lp4",
  "/ped-expert-mentory-founder", "/lancamento_mentoria"
]);
const protectedRoutes = [
  "/dashboard", "/billing", "/profile", "/admin", "/checkout",
  "/mentory", "/minha-pediatron/conta", "/organization", "/folha-pcr"
];
const SESSION_COOKIE_NAMES = [
  "authjs.session-token", "__Secure-authjs.session-token",
  "next-auth.session-token", "__Secure-next-auth.session-token"
];
const SKIN_COOKIE = "iatron_skin";
const CAMPAIGN_SKIN_PARAM = "utm_skin";
const VALID_SKINS = new Set(["dark", "light"]);

function campaignSkinFromRequest(req: NextRequest) {
  const value = req.nextUrl.searchParams.get(CAMPAIGN_SKIN_PARAM);
  return VALID_SKINS.has(value ?? "") ? value : null;
}

function cookieHeaderWithSkin(req: NextRequest, skin: string) {
  const existing = req.headers.get("cookie");
  const withoutSkin = existing
    ?.split(";")
    .map((item) => item.trim())
    .filter((item) => item && !item.startsWith(`${SKIN_COOKIE}=`))
    .join("; ");
  return withoutSkin ? `${withoutSkin}; ${SKIN_COOKIE}=${skin}` : `${SKIN_COOKIE}=${skin}`;
}

function persistCampaignSkin(response: NextResponse, req: NextRequest, skin: string | null) {
  if (!skin) return response;
  response.cookies.set(SKIN_COOKIE, skin, {
    httpOnly: false,
    sameSite: "lax",
    secure: req.nextUrl.protocol === "https:",
    path: "/",
    maxAge: 60 * 60 * 24 * 365
  });
  return response;
}

export default function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const route = pathname.replace(/\/+$/, "") || "/";
  const isProtected = protectedRoutes.some((prefix) => route === prefix || route.startsWith(`${prefix}/`));
  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
  const campaignSkin = campaignSkinFromRequest(req);

  function nextWithRequestId() {
    const headers = new Headers(req.headers);
    headers.set("x-request-id", requestId);
    if (campaignSkin) headers.set("cookie", cookieHeaderWithSkin(req, campaignSkin));
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("x-request-id", requestId);
    if (route !== "/" && !route.startsWith("/api/") && !route.startsWith("/_next/")) {
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    return persistCampaignSkin(response, req, campaignSkin);
  }

  function toHome() {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    // Keep campaign parameters on legacy links, but never move private tokens to the home URL.
    for (const key of Array.from(url.searchParams.keys())) {
      if (!key.startsWith("utm_") && !["gclid", "fbclid", "msclkid", "ttclid"].includes(key)) url.searchParams.delete(key);
    }
    const response = NextResponse.redirect(url, 307);
    response.headers.set("x-request-id", requestId);
    return persistCampaignSkin(response, req, campaignSkin);
  }

  // Recover previously issued links pointing at the production deployment alias.
  // The destination is fixed, and tokens never enter a different route or host.
  if (req.method === "GET" && accountTokenRoutes.has(route) && req.nextUrl.hostname === "frontend-two-lovat-72.vercel.app" && process.env.VERCEL_ENV === "production") {
    const canonical = new URL(req.nextUrl.pathname + req.nextUrl.search, "https://pediatron.com.br");
    const response = NextResponse.redirect(canonical, 307);
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }

  // Keep API/webhooks and framework resources untouched. Server handlers retain authorization.
  if (route === "/api" || route.startsWith("/api/") || route.startsWith("/_next/")) return nextWithRequestId();
  if (retiredLandingRoutes.has(route)) return toHome();
  if (publicPageRoutes.has(route)) return nextWithRequestId();

  // Cookie presence is just a routing hint; existing server-side session/RBAC checks remain authoritative.
  const hasSession = req.cookies.getAll().some(({ name }) =>
    SESSION_COOKIE_NAMES.some((cookie) => name === cookie || name.startsWith(cookie + "."))
  );
  if (route === "/folha-pcr" && !hasSession) return toHome();
  if (!isProtected) return toHome();

  if (!hasSession) {
    const loginUrl = new URL("/minha-pediatron", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${req.nextUrl.search}`);
    const response = NextResponse.redirect(loginUrl);
    response.headers.set("x-request-id", requestId);
    return persistCampaignSkin(response, req, campaignSkin);
  }

  return nextWithRequestId();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"]
};

