"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { SESSION_IDLE_TIMEOUT_MS } from "@/lib/session-config";

const SESSION_ACTIVITY_REFRESH_MS = 60 * 1000;

export default function SessionExpiryRedirect() {
  const router = useRouter();
  const isRedirecting = useRef(false);

  useEffect(() => {
    let lastActivityAt = Date.now();
    let lastRefreshAt = 0;
    let refreshInProgress = false;
    let expiryTimer: ReturnType<typeof setTimeout>;

    function loginDestination() {
      const { pathname, search } = window.location;
      if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
        return "/admin/login";
      }
      if (pathname.startsWith("/akun") || pathname.startsWith("/user")) {
        return `/login?redirectTo=${encodeURIComponent(`${pathname}${search}`)}`;
      }
      return null;
    }

    async function expireSession() {
      if (isRedirecting.current) return;
      isRedirecting.current = true;

      try {
        const responses = await Promise.all([
          fetch("/api/auth/logout", { method: "POST" }),
          fetch("/api/admin/logout", { method: "POST" }),
        ]);
        if (responses.some((response) => !response.ok)) {
          console.error("Gagal menghapus sesi yang tidak aktif.");
        }
      } catch (error) {
        console.error("Gagal menghapus sesi yang tidak aktif.", error);
      }

      const destination = loginDestination();
      if (destination) {
        router.replace(destination);
        return;
      }

      isRedirecting.current = false;
      lastActivityAt = Date.now();
      scheduleExpiry();
    }

    function scheduleExpiry() {
      clearTimeout(expiryTimer);
      const remaining = SESSION_IDLE_TIMEOUT_MS - (Date.now() - lastActivityAt);
      if (remaining <= 0) {
        void expireSession();
        return;
      }
      expiryTimer = setTimeout(() => void expireSession(), remaining);
    }

    async function refreshSession() {
      if (refreshInProgress) return;
      refreshInProgress = true;
      try {
        const response = await fetch("/api/auth/session-activity", { method: "POST" });
        if (!response.ok) {
          console.error("Gagal memperbarui aktivitas sesi.");
          return;
        }
        const sessions = await response.json() as { account?: boolean; admin?: boolean };
        const pathname = window.location.pathname;
        const hasRelevantSession = pathname.startsWith("/admin")
          ? sessions.admin === true
          : pathname.startsWith("/akun") || pathname.startsWith("/user")
            ? sessions.account === true
            : true;
        if (!hasRelevantSession) {
          const destination = loginDestination();
          if (destination) {
            window.dispatchEvent(new CustomEvent("app:session-expired", { detail: destination }));
          }
        }
      } catch (error) {
        console.error("Gagal memperbarui aktivitas sesi.", error);
      } finally {
        lastRefreshAt = Date.now();
        refreshInProgress = false;
      }
    }

    function handleActivity() {
      if (Date.now() - lastActivityAt >= SESSION_IDLE_TIMEOUT_MS) {
        void expireSession();
        return;
      }

      lastActivityAt = Date.now();
      scheduleExpiry();
      if (Date.now() - lastRefreshAt >= SESSION_ACTIVITY_REFRESH_MS) {
        void refreshSession();
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") handleActivity();
    }

    function handleSessionExpired(event: Event) {
      if (isRedirecting.current || !(event instanceof CustomEvent)) return;
      const destination = event.detail;
      if (
        typeof destination !== "string" ||
        (destination !== "/admin/login" && !destination.startsWith("/login?redirectTo="))
      ) return;
      isRedirecting.current = true;
      router.replace(destination);
    }

    const activityEvents = ["keydown", "mousedown", "mousemove", "scroll", "touchstart"];
    activityEvents.forEach((eventName) =>
      window.addEventListener(eventName, handleActivity, { passive: true }),
    );
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("app:session-expired", handleSessionExpired);

    void refreshSession();
    scheduleExpiry();
    const refreshTimer = setInterval(() => {
      if (Date.now() - lastActivityAt < SESSION_ACTIVITY_REFRESH_MS) {
        void refreshSession();
      }
    }, SESSION_ACTIVITY_REFRESH_MS);

    return () => {
      clearTimeout(expiryTimer);
      clearInterval(refreshTimer);
      activityEvents.forEach((eventName) =>
        window.removeEventListener(eventName, handleActivity),
      );
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("app:session-expired", handleSessionExpired);
    };
  }, [router]);

  return null;
}
