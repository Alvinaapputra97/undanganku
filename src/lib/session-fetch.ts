"use client";

export async function sessionFetch(input: RequestInfo | URL, init?: RequestInit) {
  const response = await fetch(input, init);
  if (response.status === 401 && typeof window !== "undefined") {
    let destination: string;
    if (window.location.pathname.startsWith("/admin")) {
      destination = "/admin/login";
    } else {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      destination = `/login?redirectTo=${encodeURIComponent(currentPath)}`;
    }
    window.dispatchEvent(new CustomEvent("app:session-expired", { detail: destination }));
  }
  return response;
}
