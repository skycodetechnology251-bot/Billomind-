# BilloMind mobile app

React Native (Expo SDK 58) app for **BilloMind AI POS**: GST billing, products and stock, customers, reports,
CrazyShoppe online orders and price ideas, and client renewals, on Android and iPhone.

It talks to your BilloMind website (version **1.14.0 or later**) through its mobile API. Staff sign in with their
BilloMind email and password and see only what their role allows.

## What it does

| Area | In the app |
|---|---|
| Billing | Tap items or scan barcodes / CrazyShoppe QR labels, change quantities, discount, customer phone/GSTIN. GST and totals come from the server (same code as the website). Cash with change, UPI with an on-screen QR, card, split payments. Café: takeaway / dine-in / table. A retried checkout never makes two bills. |
| Bills | Today / 7 days / all, search. Each bill: Bluetooth print, share PDF, phone print, WhatsApp link (customer opens it without signing in), cancel with a reason. |
| Home | Today's sales with the change against yesterday, a 7-day chart, this month, 7 days and the average bill; quick actions by role; things that need attention (online orders, price ideas, renewals, overdue dues); how today was paid; today's top sellers; running-low items; recent bills. |
| Staff and roles (owner) | Add staff with their own sign-in, pick a ready-made role or make your own by ticking what it can do, switch a sign-in off at once. Reports, profit (cost price) and staff are always the owner's only; staff see a "Ready to bill" home without sales figures. |
| Products & stock | List, search, low stock. The add form follows the business type: sizes (several sizes make one style with stock per size), colour, fabric and pattern for clothing; short menu items for cafés; weight units for grocery; HSN and MRP for medicines; SAC service items for IT agencies. Camera photo, barcode scan (Scan to add on Products: an item already in BilloMind opens, a new barcode opens the add form filled in; a barcode another product has is flagged). CrazyShoppe publishing like the website form: picking a website category shows that category's own product details (e.g. Brand, Material, Warranty; required ones starred), shows sizes / colours only when the category takes them, and adds minimum order and bulk prices; if CrazyShoppe still needs something, the product is saved and the form marks what to fill in. Stock in / out / count, per branch, with history. |
| Barcodes & labels | Each product shows its barcode (EAN-13 for barcode numbers, Code 128 for SKUs, same as the website). Print labels with name, price, MRP and barcode: on the Bluetooth receipt printer, or as a PDF on A4, A5 or Letter with 1 to 5 labels across (rows fill the page), or a 50 × 25 mm label roll. |
| Home | Today vs yesterday, last 7 days, low stock, recent bills, things that need attention. |
| Customers | Shoppers from bills (by phone, with WhatsApp), service clients with dues; add a client. |
| Reports | Today, yesterday, 7 / 30 days, this month: net sales, GST, profit, payments, top items, categories. |
| CrazyShoppe | **Orders** tab with a badge for new orders; the app checks CrazyShoppe every 2 minutes while open (pull down to check now) and buzzes on a new order. Pack, ship (courier + tracking), deliver, cancel, and make the GST bill. Price ideas: lower or raise in one tap. |
| Renewals | Domains, hosting, SSL due or expired; send a reminder (email + WhatsApp) or draft the renewal invoice. |
| Printer | Bluetooth ESC/POS receipt printers, 58 mm or 80 mm, auto-print after each bill, kitchen ticket (KOT), UPI QR on the receipt. |

The look follows the website: a colourful background with frosted-glass panels, in the business's own brand colour
(red and yellow for e-commerce sellers), light and dark.

## Run it

```bash
npm install
npx expo start            # then press "a" for Android, or scan the QR with a development build
npx expo start --web      # quick look in the browser (no camera scanning or Bluetooth printing)
```

On the sign-in screen enter your BilloMind website address (for example `billing.crazyshoppe.com`), your email and password.

Bluetooth printing and the camera need a **development build or a release build**; they are not in Expo Go.

## Signed Android APK (GitHub, no setup on your computer)

`.github/workflows/android-apk.yml` builds the app on GitHub's machines:

1. Add three repository secrets once (Settings → Secrets and variables → Actions):
   `ANDROID_KEYSTORE_BASE64` (the release keystore, base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`billomind`).
2. Actions → **Android APK** → Run workflow (or push a tag such as `v1.0.1`).
3. After about 20 minutes the signed APK is on the **Releases** page, and as a build artifact.

Each build gets a higher version code, so a new APK installs over the old one. Without the secrets, every push
still builds a test APK (signed with a throw-away debug key, not published) to check that the app compiles.
Keep the keystore and its password safe: every update must be signed with the same key.

## Build the Android app (APK) and iPhone app with EAS

Builds run in the cloud with EAS, so you do not need Android Studio or Xcode:

```bash
npm install -g eas-cli      # or: npx eas-cli@latest ...
eas login
eas init                    # links this folder to your Expo account (once)
eas build -p android --profile preview      # an .apk you can install on any Android phone
eas build -p android --profile production   # .aab for Google Play
eas build -p ios --profile production       # for the App Store / TestFlight (Apple developer account needed)
eas build -p android --profile development  # development build to use with "npx expo start"
```

App ids: Android `com.skycode.billomind`, iOS `com.skycode.billomind` (change them in `app.json` before the first store upload if you want different ones).

## Bluetooth printers

Printing uses the local native module in `modules/bm-printer` (Kotlin for Android, Swift for iOS):

- **Android**: Classic Bluetooth (SPP) printers, the usual 58 mm / 80 mm ESC/POS printers. Pair the printer in the
  phone's Bluetooth settings first (PIN is often `0000` or `1234`), then More → Printer → Find printers. Bluetooth LE
  printers are found by scanning.
- **iPhone**: Bluetooth LE printers only (Apple does not allow Classic SPP printers without its MFi programme).
- The receipt is built in `src/lib/escpos.ts`: shop header, GSTIN, items, CGST/SGST/IGST, payments, savings on MRP,
  UPI QR, footer. Text is printed in ASCII (₹ prints as "Rs.").

Without a Bluetooth printer, "Share PDF" and "Print" use the phone's own sharing and print services.

## Project layout

```
src/app/            screens (Expo Router): (tabs)/ Home, Bill, Products, Bills, More; sale/, product/, online/, client/ …
src/components/     glass UI components, QR code
src/lib/            api client, sign-in, cart, money, receipt (ESC/POS), invoice HTML (PDF), printer, sharing, theme
modules/bm-printer/ native Bluetooth printing module
```

Checks:

```bash
npx tsc --noEmit    # types
npm test            # receipt, amount and money tests
```

## Server API

Base `https://<your BilloMind website>/api/v1`, header `Authorization: Bearer <token>`. Money is in paise.

- `POST /auth/token` `{email, password, device_name}` → `{token}`; `DELETE /auth/token` signs the phone out.
- `GET /mobile/bootstrap` (business, permissions, tax rates, units, payment methods), `GET /mobile/dashboard`.
- Billing: `POST /mobile/pos/preview`, `POST /mobile/pos/checkout` (with `client_uuid`), `GET /mobile/products/lookup?code=`.
- Products: `GET /mobile/products`, `GET|POST /mobile/products/{id}`, `POST /mobile/products`, `POST /mobile/products/{id}/stock`.
- Bills: `GET /mobile/sales`, `GET /mobile/sales/{id}` (full invoice + `share_url`), `POST /mobile/sales/{id}/cancel`.
- `GET /mobile/customers`, `GET|POST /mobile/clients`, `GET /mobile/reports?range=`.
- `GET /mobile/online-orders`, `GET /mobile/online-orders/{id}`, `POST /mobile/online-orders/{id}/status`,
  `POST /mobile/online-orders/pull` (check CrazyShoppe now), `POST /mobile/online-orders/{id}/refresh`, `POST /mobile/online-orders/{id}/invoice` (GST bill).
- `GET /mobile/price-ideas`, `POST /mobile/price-ideas/{id}/apply|dismiss`.
- `GET /mobile/renewals`, `POST /mobile/renewals/{id}/remind`, `POST /mobile/renewals/invoice`.

Every call checks the same role permissions as the website, and a token only ever sees its own business.

## Website address

The app always works with https://billing.crazyshoppe.com (`expo.extra.server` in `app.json`); there is no address to type at sign-in. For a test build against another BilloMind, set `EXPO_PUBLIC_SERVER` when building.

## Photos and backups

Product photos, nightly backups and old bills are kept in one Google Drive connected by the BilloMind admin (Admin → Google Drive on the website). There is nothing about Google Drive in the app.
