export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_REQUIREMENTS_MESSAGE =
  "Password harus minimal 8 karakter serta mengandung huruf kecil, huruf kapital, angka, dan karakter spesial.";

export function getPasswordRequirements(password: string) {
  return [
    { label: `Minimal ${PASSWORD_MIN_LENGTH} karakter`, met: password.length >= PASSWORD_MIN_LENGTH },
    { label: "Huruf kecil (a-z)", met: /[a-z]/.test(password) },
    { label: "Huruf kapital (A-Z)", met: /[A-Z]/.test(password) },
    { label: "Angka (0-9)", met: /[0-9]/.test(password) },
    { label: "Karakter spesial/operator (mis. !@#)", met: /[^A-Za-z0-9\s]/.test(password) },
  ];
}

export function isPasswordStrong(password: string) {
  return getPasswordRequirements(password).every((requirement) => requirement.met);
}
