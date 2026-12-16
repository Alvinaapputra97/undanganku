"use client";

export async function sessionFetch(input: RequestInfo | URL, init?: RequestInit) {
  const response = await fetch(input, init);
  if (response.status === 401 && typeof window !== "undefined") {
    const { pathname, search } = window.location;
    const isAdminRoute = pathname.startsWith("/admin") && pathname !== "/admin/login";
    const isAccountRoute = pathname.startsWith("/user") || pathname.startsWith("/akun");
    if (!isAdminRoute && !isAccountRoute) return response;

    try {
      const sessionResponse = await fetch("/api/auth/session-activity", { method: "POST" });
      if (!sessionResponse.ok) return response;
      const sessions = await sessionResponse.json() as { account?: boolean; admin?: boolean };
      const hasSession = isAdminRoute ? sessions.admin === true : sessions.account === true;
      if (!hasSession) {
        const destination = isAdminRoute
          ? "/admin/login"
          : `/login?redirectTo=${encodeURIComponent(`${pathname}${search}`)}`;
        window.dispatchEvent(new CustomEvent("app:session-expired", { detail: destination }));
      }
    } catch (error) {
      console.error("Gagal memverifikasi sesi setelah respons 401.", error);
    }
  }
  return response;
}
