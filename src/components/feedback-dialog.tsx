"use client";

import { useEffect, useRef } from "react";
import type { SweetAlertIcon } from "sweetalert2";
import { showAlert } from "@/lib/sweet-alert";

export default function FeedbackDialog({
  title,
  message,
  onClose,
  actionLabel,
  onAction,
  icon = "info",
}: {
  title: string;
  message: string;
  onClose: () => void;
  actionLabel?: string;
  onAction?: () => void;
  icon?: SweetAlertIcon;
}) {
  const closeRef = useRef(onClose);
  const actionRef = useRef(onAction);

  useEffect(() => {
    closeRef.current = onClose;
    actionRef.current = onAction;
  }, [onAction, onClose]);

  useEffect(() => {
    let active = true;
    void showAlert({ title, text: message, icon }).then((result) => {
      if (!active) return;
      if (result.isConfirmed && actionLabel && actionRef.current) actionRef.current();
      else closeRef.current();
    });
    return () => {
      active = false;
    };
  }, [actionLabel, icon, message, title]);

  return null;
}
