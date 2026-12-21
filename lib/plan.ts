export const PRO_LOOKUP_KEY = "pro_monthly";
export const PRO_MONTHLY_CENTS = 1899;
export const PRO_MONTHLY_PRICE = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
}).format(PRO_MONTHLY_CENTS / 100);
