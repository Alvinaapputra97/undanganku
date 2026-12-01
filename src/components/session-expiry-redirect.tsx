"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export default function SessionExpiryRedirect() {
  const router = useRouter();
  const isRedirecting = useRef(false);

  useEffect(() => {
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

    window.addEventListener("app:session-expired", handleSessionExpired);
    return () => window.removeEventListener("app:session-expired", handleSessionExpired);
  }, [router]);

  return null;
}
