# RevHub Seller and Admin prototype

**Updated:** 27 September 2026

## Entry points

- `/staff` opens the demo role chooser for a customer/guest, sends Seller to `/staff/seller/today`, and sends Admin to `/staff/admin/overview`.
- Seller routes: `/staff/seller/today`, `/staff/seller/inventory`, `/staff/seller/customers`, and `/staff/seller/orders`.
- Admin routes: `/staff/admin/overview`, `/staff/admin/orders`, `/staff/admin/inventory`, `/staff/admin/products`, `/staff/admin/customers`, `/staff/admin/staff`, `/staff/admin/approvals`, `/staff/admin/activity`, and `/staff/admin/settings`.
- The staff portal has its own responsive navigation, locale and theme controls. Customer navigation is not mounted inside the staff shell.

## Prototype workflows

- Seller can search inventory, filter vehicle status, hold an available VIN for the configured duration (four hours by default), release an active hold, review assigned leads and orders, and record CRM outcomes. No advisor conversation, budget, purpose, body or gender answers are part of staff records.
- CRM outcomes support reached, callback, no answer, invalid phone and lost customer. No-answer schedules a retry up to the service limit; invalid phone flags the lead; lost customer closes further tasks.
- Admin can review demo deposits and orders, advance legal order states, record a reasoned demo cancellation, create inventory fixtures, update catalog price, assign leads, create/edit Seller demo accounts, hand off Seller assignments, decide pending approvals and update business settings.
- Product price edits affect future catalog/order calculations. Existing orders retain their stored price breakdown.
- Supported mutations write mock activity entries; the activity screen reads these entries.

## Role boundaries

- Seller routes are read-only for orders and cannot access product or inventory administration. Seller can only hold and release available/owned inventory holds.
- Admin owns global configuration and inventory/product/staff/order oversight. There is no Super Admin role, route or permission tier.
- Route guards and service checks require an active Seller/Admin demo membership, but they are prototype safeguards; they are not server-side authorization.

## Data and backend seams

- `src/services/staff/contracts.ts` defines the frontend service interface. `src/services/staff/mockStaffServices.ts` adapts it to the existing in-memory customer/order/catalog state and staff fixtures.
- `src/data/mockStaff.ts` contains fake demo identities and contact details. State resets when the app reloads; no browser storage or API request is used.
- Replace the mock provider with an authenticated API adapter and map backend DTOs to the current domain types. The backend must enforce role access, VIN availability/locking, hold expiry, order transitions, approval deadlines, audit retention, validation and privacy boundaries.
- No real credentials, customer communications, payment/refund, persistent order processing, concurrent inventory locking, push notification, camera or QR flow is connected.
- Cancellation/refund is only a local demo status transition; it does not move money. A session-local activity list is not a production audit log.

## Verification

- `npm run lint` (`tsc --noEmit`) passed after the final source edits.
- `npm run build` passed after the final source edits (Vite production bundle generated successfully).
- Browser verification was limited to opening `/staff` and confirming the guest role chooser; Seller/Admin interaction, narrow viewport, theme and locale walkthroughs still need a complete manual review.
- No automated tests were added or run.

## Implementation notes

- Role-specific route files exist for the planned Seller and Admin screens, and record detail routes load their record by URL ID. These route files currently delegate rendering and service orchestration to `StaffWorkflowPage`; the workflow has not yet been decomposed into focused page modules and shared components as the plan originally proposed.
- Staff error feedback uses localized messages for known service failures. Less common paths and dynamic activity summaries still need a full English/Vietnamese audit in the UI.
- The prototype supports review of the principal workflows and backend seams, but it has not had the complete interaction and responsive review needed to call every screen production-ready.
- Approval-list reads only update shared state when at least one pending request has actually expired. This guard prevents a render loop where a read recreated the service provider and repeatedly retriggered page loading.
