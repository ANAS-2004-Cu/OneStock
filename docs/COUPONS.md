# Coupons

Created in Admin > Coupons. Checked only by the server (`server/src/coupons.js`, rules in `shared/coupons.ts`).

| Setting | Meaning |
|---|---|
| Type | Percent, fixed amount, or free shipping |
| Maximum discount | Cap for percent and free shipping |
| Minimum order | Products total needed |
| Everyone | No restriction |
| First order | No earlier order, except cancelled ones |
| New accounts | Registered less than N days ago |
| Loyal customers | At least N delivered orders |
| Win back | Ordered before, but not in the last N days |
| Specific people | Listed emails |
| Starts / Ends | Valid from the start of the first day to the end of the last |
| Total uses / per customer | Empty or 0 = no limit |
| Categories | Discount counts only those products |
| Payment | Cash only, transfer only, or any |
| Listed | Shown under "My coupons" to customers who qualify ("Specific people" always is) |

One coupon per order. Cancelling an order gives the use back.

**Limit to know:** "first order" and "new accounts" are per account. Someone can register again with another email.
For generous codes, also set a total usage limit.
