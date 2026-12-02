export function buildWhatsAppShareUrl(phone: string | null, message: string) {
  const digits = phone?.replace(/\D/g, "") ?? "";
  const recipient = digits.startsWith("00")
    ? digits.slice(2)
    : digits.startsWith("0")
      ? `62${digits.slice(1)}`
      : digits.startsWith("8")
        ? `62${digits}`
        : digits;
  const recipientPath = recipient ? `/${recipient}` : "";

  return `https://wa.me${recipientPath}?text=${encodeURIComponent(message)}`;
}
