# RevHub functional completion and audit notes

This audit distinguishes the original use-case image from the application behavior found in the frontend and backend repositories. The PlantUML source in `USE_CASES.puml` represents the usable application scope after these changes.

## Expanded or repaired in the current project

- Added customer profile editing using the existing authenticated `PATCH /customer/profile` API.
- Added password recovery request and reset page. Supabase Auth sends the email; the recovery token is removed from the visible URL before the new password is submitted.
- Added signed-in password change with current-password reauthentication.
- Applied the `CUSTOMER` role guard to the customer API controller so Seller/Admin tokens do not use customer-only routes.
- Added persistent in-app notifications with per-user list/read APIs. Order creation and order status changes insert deduplicated notifications transactionally through a database trigger; customer and staff shells show the unread count and notification list.
- Bound checkout and test-ride idempotency keys to a request fingerprint. Reusing a key with changed request data returns a conflict.
- Restricted lead reassignment to Admin to match the database authorization rule.
- Corrected CartPage to use the selected variant ID from the cart item instead of trying to read `variantId` from the color string.
- Added an Admin test-ride queue with status filters, contact links, notes, and status actions using the existing Admin-only API.
- Added full Stripe deposit-refund requests, Admin decisions/retries, webhook reconciliation, and settlement. Only a succeeded provider refund cancels the order and releases its vehicle hold.
- Added aggregate 7/30/90-day Seller/Admin analytics with current-assignee attribution and Admin Seller filtering.
- Serialized checkout-session creation per order with a database claim, a stable provider idempotency key, and safe reuse after ambiguous provider errors.
- Added real Admin inventory paging and populated assigned lead IDs for staff handover displays.
- Fixed a catalog filter that discarded each variant's `deleted_at` field before checking it, which hid every vehicle with available stock from the homepage.
- Added chat history selection and a new conversation action after a conversation is closed.
- Fixed backend TypeScript issues discovered while validating the integration (DTO/Query imports, duplicate controller member name, Supabase relation typing).

## Existing capabilities confirmed in the code

- Catalog browsing, vehicle details, favorites, cart, checkout and Stripe deposit checkout/webhook verification.
- Customer order history/details, pending unpaid cancellation, appointment scheduling and completed-order reviews.
- AI chat with configurable Google/OpenRouter provider integration, conversation persistence/escalation, and test-ride request submission. External AI is modeled outside the RevHub boundary.
- Seller CRM, follow-up tasks, assigned order handling, inventory holds and dealer-balance recording.
- Admin catalog/inventory/staff management, approvals, leads, activity, business settings and AI configuration.

## Remaining product and deployment work

- Paid-order cancellation is intentionally still rejected; customers use the deposit-refund request flow instead.
- Hold/payment wording and Seller handover counts still need visual end-to-end review.
- Notifications cover order lifecycle and refund request/decision events. Lead/task assignment, approval, appointment, and test-ride notification events are not yet wired.
- Checkout attempt serialization is implemented, but provider timeout/retry concurrency still needs automated integration coverage against Stripe test mode.
- There has been no authenticated browser walkthrough against a deployed frontend/API, so real account, SMTP, AI, Stripe checkout, and refund journeys still need staging acceptance.

## Deployment and verification notes

- The migrations are under `revhub-be/supabase/migrations` and have been applied to Supabase project `revhub-data` (`swocqtoiitjgxysurqgi`), including test-ride, one-review-per-order, notifications, refunds, analytics, security, checkout-claim, and notification-policy performance migrations.
- Configure Supabase Auth email delivery and allow the frontend `/reset-password` URL in Auth redirect settings before enabling password recovery in a deployed environment.
- Frontend `npm run lint`, `npm run build`, and its three service/chatbot/pagination smoke-test scripts pass. Backend `npm run lint` and all 14 Jest suites (65 tests) pass. No live Stripe, email, or AI provider calls were made.
- Supabase security advisories still report leaked-password protection disabled. Enable it in Supabase Auth settings before production registration/password changes. RLS-enabled tables with no policies are intentionally backend-service-role-only; browser access is revoked.
- A runnable production deployment still needs a hosting target, production HTTPS origins, Supabase Auth SMTP/redirect allowlist, Stripe webhook registration, and real AI/Stripe provider credentials in the host secret manager. Do not put service-role, Stripe secret, webhook, or AI keys in frontend variables or this repository.
