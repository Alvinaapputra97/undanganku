type DiscountablePlan = {
  price: number;
  discountType: string | null;
  discountValue: number | null;
  discountStartsAt: Date | null;
  discountEndsAt: Date | null;
};

export function getPlanPrice(plan: DiscountablePlan, now = new Date()) {
  const discountValue = plan.discountValue;
  const discountType = plan.discountType;
  if (
    discountValue === null ||
    discountType === null ||
    (plan.discountStartsAt !== null && plan.discountStartsAt > now) ||
    (plan.discountEndsAt !== null && plan.discountEndsAt <= now)
  ) {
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
