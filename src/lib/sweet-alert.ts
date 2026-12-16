"use client";

import Swal, { type SweetAlertIcon } from "sweetalert2";

type ConfirmationOptions = {
  title: string;
  text: string;
  confirmButtonText: string;
  cancelButtonText?: string;
  danger?: boolean;
};

const swalClasses = {
  popup: "satu-moment-swal-popup",
  title: "satu-moment-swal-title",
  htmlContainer: "satu-moment-swal-message",
  actions: "satu-moment-swal-actions",
  confirmButton: "satu-moment-swal-confirm",
  cancelButton: "satu-moment-swal-cancel",
};

export function showToast(message: string, icon: SweetAlertIcon = "info") {
  return Swal.fire({
    toast: true,
    position: "top-end",
    icon,
    title: message,
    timer: 4500,
    timerProgressBar: true,
    showConfirmButton: false,
    customClass: {
      popup: "satu-moment-swal-toast",
      title: "satu-moment-swal-toast-title",
    },
  });
}

export async function confirmAction({
  title,
  text,
  confirmButtonText,
  cancelButtonText = "Batal",
  danger = true,
}: ConfirmationOptions) {
  const result = await Swal.fire({
    icon: "warning",
    title,
    text,
    showCancelButton: true,
    reverseButtons: true,
    focusCancel: true,
    confirmButtonText,
    cancelButtonText,
    buttonsStyling: false,
    customClass: {
      ...swalClasses,
      confirmButton: danger ? "satu-moment-swal-danger" : swalClasses.confirmButton,
    },
  });
  return result.isConfirmed;
}

export function showAlert({
  title,
  text,
  icon = "info",
}: {
  title: string;
  text: string;
  icon?: SweetAlertIcon;
}) {
  return Swal.fire({
    icon,
    title,
    text,
    confirmButtonText: "Tutup",
    buttonsStyling: false,
    customClass: swalClasses,
  });
}
