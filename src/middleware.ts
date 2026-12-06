import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const { pathname } = req.nextUrl;

    // Admin-only routes enforced at middleware edge
    if (
      (pathname.startsWith("/policies") ||
        pathname.startsWith("/organization") ||
        pathname.startsWith("/payroll")) &&
      token?.role !== "SUPER_ADMIN"
    ) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }

    if (
      pathname.startsWith("/recruitment") &&
      token?.role !== "SUPER_ADMIN" &&
      token?.role !== "MANAGER"
    ) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => Boolean(token),
    },
    pages: {
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/ess/:path*",
    "/employees/:path*",
    "/attendance/:path*",
    "/leaves/:path*",
    "/recruitment/:path*",
    "/payroll/:path*",
    "/performance/:path*",
    "/separations/:path*",
    "/organization/:path*",
    "/policies/:path*",
    "/settings/:path*",
    "/print/:path*",
  ],
};
