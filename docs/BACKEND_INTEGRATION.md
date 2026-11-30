# Backend integration

The customer and staff service providers call the Nest API configured by `VITE_API_URL` (default `http://localhost:3001/api`). The API connects to the hosted Supabase project configured in the backend environment; this app does not connect to Supabase directly from the browser. The service-role key is backend-only.

## Available flows

- Account signup, signin, refresh, signout and profile/session restoration.
- Public vehicle catalog and reviews; authenticated persistent favorites and cart.
- VIN-specific checkout reservation with a 30-minute hold, Stripe Checkout deposit, server-owned order/payment state, and customer order detail.
- Signed Stripe webhook processing with event deduplication; local payment simulation is available only when explicitly enabled outside production.
- Customer appointment date/time selection after deposit and seller/admin recording of the remaining dealership balance.
- Seller inventory/holds, orders, leads/tasks and approval requests.
- Admin product/inventory/customer/order management, seller provisioning and handover, settings, approvals and audit history.

Role access and record ownership are enforced by the backend. UI adapters map API DTOs to existing page models. Chatbot configuration is documented separately.

## Local configuration

In `revhub-be`, set `SUPABASE_URL` to the hosted project URL, `SUPABASE_ANON_KEY` to its publishable/anon key, and `SUPABASE_SERVICE_ROLE_KEY` to its service-role key. Apply the reviewed migrations under `revhub-be/supabase/migrations/` to that project. Keep both Supabase keys in the backend `.env`; do not add them to frontend environment variables. Set `WEB_ORIGIN` to the Vite origin (normally `http://localhost:3000`).

In `revhub`, set `VITE_API_URL=http://localhost:3001/api` in `.env.local`, install dependencies, and run the Vite app. In `revhub-be`, install dependencies and run the Nest API on port `3001`. For deployment, use the deployed API URL and the matching frontend origin; never expose the service-role key in the browser. The Next.js `@supabase/ssr` helpers and middleware from generic Supabase setup instructions do not apply to this Vite + Nest architecture.

## Deposit checkout

Apply the three new migrations in timestamp order to the connected test Supabase project. The first fixes malformed synthetic VINs, assigns usable colors to active variants, enforces the 17-character VIN shape, and changes `checkout_hold_minutes` to 30. The second adds payment session/event records and the transactional order lifecycle RPCs. The third requires an appointment and active vehicle hold before dealership balance recording. Catalog routes then return only image-backed products with available VIN counts and selectable colors per variant.

The checkout API reserves the exact selected variant/VIN and calculates the order fees on the server. It redirects to hosted Stripe Checkout when both backend Stripe credentials are set. The database starts with a 30-minute VIN hold; Stripe sessions use a 31-minute expiry (30-minute minimum plus a one-minute request-latency margin), and the hold is aligned to the expiry returned by Stripe. Stripe sends events to `POST /api/payments/webhook`; configure that URL in the Stripe dashboard and set the matching webhook signing secret. The webhook uses the raw request body, verifies the signature, checks session/order/amount/currency association, and deduplicates Stripe event IDs before recording the deposit. It extends the vehicle hold to 48 hours. A checkout cancel return or expiry releases the temporary VIN hold.

After the backend reports a confirmed deposit, the customer can select an appointment date and time within the active hold. A Seller assigned to the order or an Admin records the server-calculated remaining balance at the dealership; the API then advances the order to `DOCS_PROCESSING`.

For local frontend flow only, leave Stripe keys blank and set `PAYMENT_SKIP_VERIFY=true` in the backend `.env` with `NODE_ENV=development`. The customer sees a local simulation page with success and cancel actions. The server logs a warning each time the verification bypass runs. The flag defaults to false, and the API refuses to start in production when it is true. Do not deploy with this flag enabled.

When connecting Stripe, provide `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` only in the backend environment, then set `PAYMENT_SKIP_VERIFY=false`. Replace the one marked `TODO(payment-verify)` in `revhub-be/src/payments/payments.service.ts` with authoritative payment-status retrieval/checking. Keep webhook signature validation, the amount/currency/session/order checks, and event idempotency in place. This app uses hosted Checkout, so it does not need a Stripe publishable key in the frontend.

The assistant did not run tests/builds or contact Stripe Sandbox. Manually check exact-color/VIN selection, successful and cancelled/expired deposit flows, duplicate webhook delivery, owner/staff access boundaries, 48-hour appointment scheduling, and one-time dealership balance recording.
