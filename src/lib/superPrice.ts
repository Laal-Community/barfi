// Barfi Super's price: 99 AFN for 30 days (owner, Dec 30 2026: "99 AFN everywhere"). The ONE place it lives, with no
// imports, so the app (lib/superPlan.ts, lib/pay.ts) and the static /super page (src/super, built in Node) share it.
// The server's HesabPay price (api/_lib/pay.ts PRODUCTS.plus30) must match it: api/_lib/pay.test.ts checks that.
export const SUPER_PRICE_AFN = 99;
export const SUPER_DAYS = 30;

// Barfi Plus (برفی پلاس): 49 AFN for 30 days (owner, Dec 31 2026). Everything Super has except ad removal, with its own
// limits (lib/plans.ts). The server mirrors it: api/_lib/pay.ts PRODUCTS.bplus30 and public.barfi_plan_price (0025).
export const PLUS_PRICE_AFN = 49;
export const PLUS_DAYS = 30;
