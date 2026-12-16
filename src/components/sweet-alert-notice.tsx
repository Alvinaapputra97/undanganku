"use client";

import { useEffect, useRef } from "react";
import type { SweetAlertIcon } from "sweetalert2";
import { showToast } from "@/lib/sweet-alert";

export default function SweetAlertNotice({
  message,
  icon,
  onDismiss,
}: {
  message: string;
  icon: SweetAlertIcon;
  onDismiss?: () => void;
}) {
  const lastNotice = useRef<string | null>(null);
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!message) {
      lastNotice.current = null;
      return;
    }
    const noticeKey = `${icon}:${message}`;
    if (lastNotice.current === noticeKey) return;
    lastNotice.current = noticeKey;
    let active = true;
    void showToast(message, icon).then(() => {
      if (active) onDismissRef.current?.();
    });
    return () => {
      active = false;
    };
  }, [icon, message]);

  return null;
}
