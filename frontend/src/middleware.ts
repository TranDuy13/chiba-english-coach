import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const TOKEN_COOKIE = "chiba.token";

const PROTECTED_PREFIXES = [
  "/learn",
  "/flashcard",
  "/notebook",
  "/profile",
  "/arena",
  "/games",
];
const ADMIN_PREFIXES = ["/admin"];
const AUTH_PAGES = ["/login", "/register"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(TOKEN_COOKIE)?.value ?? null;

  const isAuthPage = AUTH_PAGES.some((p) => pathname === p);
  const isProtected = [...PROTECTED_PREFIXES, ...ADMIN_PREFIXES].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  // Already signed in — bounce away from /login and /register
  if (token && isAuthPage) {
    const url = req.nextUrl.clone();
    url.pathname = "/learn";
    return NextResponse.redirect(url);
  }

  // Not signed in but trying to enter a protected zone
  if (!token && isProtected) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/register",
    "/learn/:path*",
    "/flashcard/:path*",
    "/notebook/:path*",
    "/profile/:path*",
    "/admin/:path*",
    "/exam/:path*",
    "/arena/:path*",
    "/games/:path*",
  ],
};
