# Plan: Shiprocket shipping, with safe handling of sharp tools

## Context
Today staff type the courier name, AWB and tracking link by hand (`UpdateOrderTrackingModal`), checkout
charges nothing for delivery, SKUs have no weight, and the delivery address is one free-text box.
The aim is to quote live courier rates at checkout, book couriers from the admin order screen, and get
delivery updates automatically, for products that are sharp and expensive (end mills, drills, blades).

**Decided by you**
- Below a set order value the customer pays the live courier rate. At or above it, Sojar pays.
- Staff choose the courier for each order.
- Each tool is already packed in its own plastic tube or case.

**Assumed (tell me if wrong)**
- "Pointed products" means sharp or pointed tools.
- The free-shipping value is compared the same way as the minimum order value: total including GST, before coupon.
- Delivery within India only, prepaid or credit orders only (no cash on delivery).

## First: ask Shiprocket (before any code goes live)
I found no domestic Shiprocket rule that clearly allows or bans industrial cutting tools. Its export pages
ban some knives, and each courier has its own list. Get written answers from your account manager:
1. Which **surface** couriers accept solid carbide end mills, drills and oscillating blades (industrial, HSN 8207 / 8202 / 8208)?
2. What is the most they pay for a lost or damaged parcel, and what does insurance cost? A small box of carbide can be worth a lot.
3. What packing and label do they want for sharp goods?
4. How is the e-way bill number added for parcels above ₹50,000?

The answer to 1 becomes the **allowed couriers** list in settings. If nobody accepts blades, those orders stay
on the manual courier flow, which remains available.

## How it will work

**Customer, at checkout**
1. Enters address, city, state and **PIN code** as separate fields (prefilled from the profile).
2. The server estimates the parcel weight and asks Shiprocket for rates to that PIN.
3. The summary shows one of:
   - "Shipping ₹X", plus "Add ₹Y more for free shipping"
   - "Shipping: Free"
4. The total (including shipping and its GST) is what Razorpay charges or what goes on credit.

**Staff, on the order**
1. Pack the order. Click **Book courier**. The estimated weight and default box size are prefilled; staff enter the real ones.
2. Tick the **sharp goods checklist** (required):
   - tip and cutting edge covered, each tool in its closed tube or case
   - tubes can't move inside the carton, double-wall carton for heavy orders
   - "Sharp tools, handle with care" label on the box
   - photo taken of the packed box on the scale (needed for weight disputes)
3. See allowed couriers with price and delivery days. Pick one. AWB, pickup and label are created.
   The order stays Processing, so it can still be cancelled or rebooked.
4. Click **Mark dispatched** when handing over. This is today's "Shipped" step: stock goes out, the GST invoice is
   raised and the customer is told. The invoice goes in the box. Above ₹50,000 staff get the e-way bill reminder, as today.

**Automatic after that**

| Shiprocket says | What happens |
|---|---|
| Picked up, but order not marked dispatched | Admin alert: dispatch it now (invoice missing) |
| In transit / out for delivery | Tracking text updates on the customer's order |
| Delivery failed | Admin alert with the reason |
| Delivered | Order becomes Delivered and the customer sees the invoice |
| Returned to us | Admin alert only. Staff inspect the tools for chipped edges, then process the return and restock by hand |

**When a live rate isn't available** (Shiprocket down, PIN not served, parcel too heavy): the customer pays a
fallback charge from settings, and staff ship with any transporter. Checkout never stops because of Shiprocket.

## Weight of each tool
Carbide tools are solid rods, so weight can be estimated from sizes already saved:
`3.1416 / 4 × shank² × overall length × 14.5 g/cm³`, plus a tube weight. Example: 10 mm × 75 mm is about 85 g.
- New optional SKU field **Weight (g)**; when filled it wins over the estimate. It is in the SKU forms and the bulk update.
- SKUs with no sizes and no weight (blades, parts) use a default weight from settings. The settings page lists how many.
- Couriers bill the higher of real weight and L×B×H÷5000, so the default box size is included in the estimate.

Any difference between the estimated charge and the real courier bill is Sojar's. Both are stored, so it can be reviewed.

## Changes

### Migration `supabase/migrations/20261209_shipping.sql` (after 20261208)
- `product_variants.weight_g` (nullable).
- `sales_settings`: `free_shipping_above` (**null = shipping always free, exactly today's behaviour**),
  `shipping_fallback_charge`, `default_item_weight_g`, `packing_weight_g`, `box_l/b/h_cm`, `pickup_pincode`,
  `pickup_location` (name in Shiprocket), `allowed_couriers` (ids).
- `orders`: `shipping_amount` (before GST, default 0), `shipping_gst_rate`, `shipping_details` jsonb (address, city, state, pincode, contact, phone).
- `shipping_rates`: cached rate per PIN and half-kilo step, kept 30 minutes. Server only.
- `shipments`: order, Shiprocket ids, AWB, courier, quoted cost, weight, box, label link, status, checklist confirmed by and when.
  One active shipment per order (partial unique index), so a double click can't book twice. Server writes; a customer reads only
  tracking already copied to their order.
- `place_order`: new version of the function in `20261017_stock_ledger.sql`. It accepts `shipping`, checks its GST the same way
  as a line's, and adds it to `gst_amount` and `total_amount`. Coupons never discount shipping. The payment-total and
  credit-limit guards from 20261208 use `total_amount`, so they cover shipping with no change.
- Add `20261209_` to `isNew` in `tests/db/test-db.ts`.

### Server
- **`src/lib/server/shiprocket.ts`**, same style as `razorpay.ts`: plain `fetch`, off until env vars exist. Login token kept in memory;
  functions for rates, create order, assign AWB, pickup, label, cancel and track.
- **`src/lib/shipping.ts`** (pure): weight estimate and billable weight.
- **`src/lib/server/checkout/shipping.ts`**: `shippingFor(cart, pincode, orderValue)` returns free, live rate (cheapest allowed
  surface courier) or fallback.
- **Pricing**: `priceOrder` takes the shipping amount as an extra line not eligible for coupons, at the highest GST rate in the cart.
  Used by `previewCheckout`, `placeCustomerOrder` and `startOnlinePayment`.
- **No bypass**:
  - The charge is always worked out on the server. The browser only sends the amount it showed.
  - If that differs, the order is refused with `SHIPPING_CHANGED` and the new total is shown.
  - For online payment the charge is frozen in the payment record, so a rate change after paying can't cause a refund.
- **`src/actions/shipment.ts`** (admin, audited): get couriers, book, cancel booking, reprint label, refresh tracking. A failed step
  (for example AWB given but pickup failed) is saved and can be continued, not started again.
- **Order status**: move the shared part of `updateOrderStatus` (`src/actions/order.ts`) into `src/lib/server/order-status.ts`, so
  the webhook can mark Delivered without an admin session. Cancelling an order cancels its booking first.
- **`src/app/api/webhooks/shipping/route.ts`**: checks a secret token, then **asks Shiprocket for the AWB's real status** instead of
  trusting the message. Safe to receive twice. The path avoids the word "shiprocket" because its panel is reported to reject such URLs.
- **Invoice**: `createInvoiceFromOrder` adds a "Freight and packing" line when shipping was charged, so invoice and order totals match.

### Screens
- **Checkout**: PIN, city and state fields, shipping row, free-shipping hint. Cart drawer says "Shipping calculated at checkout".
- **Admin order**: `BookCourierModal` (weight, checklist, courier list) and a shipment panel (AWB, label, cancel, refresh).
  `UpdateOrderTrackingModal` stays for manual transporters.
- **Sales Settings**: a Shipping card.
- **Order totals**: shipping row for customer and admin, next to `OrderDiscountRow`.
- **`.env.example`**: `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD` (a separate API user), `SHIPROCKET_WEBHOOK_TOKEN`.

### Order of work
1. **Booking and tracking** (shipments, modal, webhook, address fields). Useful alone; customers still pay nothing.
2. **Charging for shipping** (weights, rates, checkout, order, invoice). Switched on by filling in `free_shipping_above`.

### Skipped for now
- Several parcels or part shipments per order: the system already ships an order only when all of it is in stock.
- Automatic return pickup through Shiprocket: staff arrange it until return volume justifies it.
- Automatic box choice: one default box; staff enter the real one when booking.

## Verification
- Existing test suite, type check and build. Temporary checks for the new `place_order` (shipping GST, coupon not applied to
  shipping, tampered amount refused) and the weight formula, following your "no test files for now" rule.
- At checkout: order just below, exactly at and above the free-shipping value; a coupon that takes it below; a PIN not served; Shiprocket switched off.
- Razorpay test mode: amount charged = order total = invoice before round-off.
- I found no Shiprocket test mode, so one real booking on your account: book, print label, cancel before pickup, check the money returns
  to the wallet. Then one real parcel through to Delivered.
- Field names for rates, tracking and the webhook must be checked against your account's real responses. I couldn't read the official API reference.

## What you need to provide
- Shiprocket account with KYC done, wallet balance, pickup address, and an API user.
- Written answers to the four questions above.
- Free-shipping value, fallback charge, usual box size, weight of an empty tube.
- Your CA's confirmation of GST on shipping (planned: the goods' rate, highest one if mixed) and of delivery to a state other than the billing state.
- Razorpay and migrations 20261205, 20261207 and 20261208 live first.

## Sources
- [Shiprocket export prohibited items](https://www.shiprocket.in/x/prohibited-items/)
- [Shiprocket restricted goods article](https://support.shiprocket.in/support/solutions/articles/43000460506-which-products-are-prohibited-dangerous-to-ship-via-shiprocket-) (found, full text not read)
- [Shiprocket API helpsheet](https://support.shiprocket.in/support/solutions/articles/43000337456-shiprocket-api-document-helpsheet)
- [Weight disputes](https://www.shiprocket.in/blog/reduce-weight-discrepancies/)
- [Node.js API guide, third party](https://www.knowsumit.in/blog/shiprocket-api-nodejs)
- [Webhook URL error report, third party](https://wordpress.org/support/topic/webhook-url-error-for-whiprocket/) (title only)
