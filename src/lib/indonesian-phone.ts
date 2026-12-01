export function normalizeIndonesianPhone(value: string) {
  const trimmed = value.trim();
  if (!/^\+?[0-9().\s-]+$/.test(trimmed)) return null;

  const digits = trimmed.replace(/\D/g, "");
  const national = digits.startsWith("62")
    ? digits.slice(2)
    : digits.startsWith("0")
      ? digits.slice(1)
      : digits;

  if (!/^8\d{8,11}$/.test(national)) return null;
  return `+62${national}`;
}
