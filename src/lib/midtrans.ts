import "server-only";

export function midtransBaseUrl(isProduction: boolean) {
  return isProduction
    ? "https://app.midtrans.com"
    : "https://app.sandbox.midtrans.com";
}

export function midtransApiBaseUrl(isProduction: boolean) {
  return isProduction
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";
}

export function midtransAuthorization(serverKey: string) {
  return `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
}

export function addPlanPeriod(date: Date, interval: string) {
  const result = new Date(date);
  if (interval === "YEAR") result.setFullYear(result.getFullYear() + 1);
  else result.setMonth(result.getMonth() + 1);
  return result;
}
