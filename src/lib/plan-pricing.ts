type DiscountablePlan = {
  price: number;
  discountType: string | null;
  discountValue: number | null;
  discountStartsAt: Date | null;
  discountEndsAt: Date | null;
};

type PromoPlan = Pick<
  DiscountablePlan,
  "discountType" | "discountValue" | "discountStartsAt" | "discountEndsAt"
>;

const jakartaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function jakartaDateKey(value: Date) {
  const parts = jakartaDateFormatter.formatToParts(value);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export function getPlanPromoStatus(
  plan: PromoPlan,
  now = new Date(),
): "none" | "upcoming" | "active" | "ended" {
  if (
    (plan.discountType !== "PERCENT" && plan.discountType !== "FIXED") ||
    plan.discountValue === null
  ) return "none";
  const today = jakartaDateKey(now);
  if (plan.discountStartsAt && jakartaDateKey(plan.discountStartsAt) > today) return "upcoming";
  if (plan.discountEndsAt && jakartaDateKey(plan.discountEndsAt) < today) return "ended";
  return "active";
}

export function getPlanPrice(plan: DiscountablePlan, now = new Date()) {
  const discountValue = plan.discountValue;
  const discountType = plan.discountType;
  if (discountValue === null || discountType === null || getPlanPromoStatus(plan, now) !== "active") {
    return { price: plan.price, originalPrice: plan.price, discountAmount: 0, discountActive: false };
  }

  const discountAmount = discountType === "PERCENT"
    ? Math.floor((plan.price * discountValue) / 100)
    : discountType === "FIXED"
      ? discountValue
      : 0;
  const price = Math.max(1, plan.price - discountAmount);
  return {
    price,
    originalPrice: plan.price,
    discountAmount: plan.price - price,
    discountActive: price < plan.price,
  };
}
