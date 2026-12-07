# Window Cloud Functions

All money, balances, moderation and support run here. Firestore rules stop any client from
changing swipe, super-swipe or token balances, creating likes that cost a swipe, or recording
purchases. **The app does not work without these functions deployed.**

| Area | Functions |
| --- | --- |
| Economy (`economy.ts`) | `claimDailySwipes`, `claimAppBonus`, `swipe`, `upgradeToSuper`, `refundSuperSwipe` |
| Payments (`economy.ts`) | `createOrder` (server prices the item and opens a Razorpay order), `verifyPayment` (checks the signature with the key secret, fetches the payment from Razorpay, captures it if needed, then credits once), `razorpayWebhook` (same fulfilment from Razorpay's side) |
| Accounts and safety (`accounts.ts`) | `onProfileCreated` + `resendGuardianEmail` + `guardianConsent` (parent/guardian confirmation for 13–17 year olds), `onReportCreated` (emails every report; hides a listing after 3 different reporters) |
| Support (`index.ts`) | `supportReply` (Gemini), `supportTicketChanged` (dispute emails, staff-approved account deletion), `supportSweep` (12 h escalation, retention clean-up) |

## Setup (once per Firebase project, Blaze plan)

```sh
cd code/functions && npm install

firebase functions:secrets:set GEMINI_API_KEY           # https://aistudio.google.com/apikey
firebase functions:secrets:set SMTP_USER                # mailbox that sends email
firebase functions:secrets:set SMTP_PASS                # its app password
firebase functions:secrets:set RAZORPAY_KEY_SECRET      # Razorpay dashboard → API keys
firebase functions:secrets:set RAZORPAY_WEBHOOK_SECRET  # Razorpay dashboard → Webhooks
```

Parameters go in `functions/.env.<project-id>` (not committed) or are asked for on first deploy:

| Param | Example | Notes |
| --- | --- | --- |
| `RAZORPAY_KEY_ID` | `rzp_live_…` | Public key id. Kept out of the repo; empty disables payments. |
| `PUBLIC_SITE_URL` | `https://window.example.com` | For privacy-policy links in emails. |
| `PUBLIC_FUNCTIONS_URL` | `https://asia-south1-<project>.cloudfunctions.net` | Optional; guardian links default to this. |
| `SUPPORT_INBOX` | `piyushmalik.work@gmail.com` | Issue tickets, reports, guardian declines. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | |
| `FUNCTIONS_REGION` | `asia-south1` | Must match your Firestore location. The app reads `VITE_FUNCTIONS_REGION`. |

Razorpay webhook: point it at `https://<region>-<project>.cloudfunctions.net/razorpayWebhook`
with the events `payment.captured` and `order.paid`.

## Deploy

Rules and functions must go out together (the rules assume the functions exist):

```sh
cd code
npx firebase deploy --only functions:support,firestore
```

or run the **firebase** workflow by hand from the GitHub Actions tab.

## Staff procedures

- **Account deletion:** a "Delete my account" ticket is emailed to the team. Confirm the request
  is genuine (e.g. reply to the account's email address). Then in the Firebase console set
  `deletionApproved: true` on that `supportTickets` document. The function deletes the profile,
  shops, listings, likes, chats, reviews, reports and the login. Purchases/orders are kept for tax.
- **Reports:** clear `products/{id}.moderation` to restore a listing, or delete it. Set the report's
  `status` to `actioned` or `dismissed`.
- **Restoring a super swipe by hand:** increment `users/{uid}.superSwipes` in the console.

## Local development

`pnpm test:e2e` (from `code/`) runs the app's end-to-end tests on the Auth, Firestore and Functions
emulators. Without Razorpay keys the emulator uses simulated orders; production refuses them.

```sh
npm --prefix functions run build && npm --prefix functions test
```
