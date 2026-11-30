# RevHub prototype

RevHub is a mobile-first motorbike marketplace built with React, TypeScript, Tailwind CSS and Vite. Customer, seller, and admin workflows use the sibling NestJS API and its Supabase database.

## Run locally

1. Configure the hosted Supabase project in `../revhub-be/.env`, then start the Nest API from `../revhub-be` (see its README).
2. Copy `.env.example` to `.env.local`; set `VITE_API_URL` to the backend API origin.
3. Install dependencies with `npm install`.
4. Start the development server with `npm run dev` and open the local URL printed by Vite.

## Shopping prototype

- Register, sign in and sign out through the backend API.
- Browse and filter the Supabase-backed catalog, view product details, and save favorites.
- View expanded manufacturer specifications and use the admin incomplete-specification queue to update product records.
- Keep a persisted color selection per model in the cart and create a vehicle reservation.
- Review account orders and reviews in Vietnamese or English.
- Use the optional motorcycle-advisor chatbot when enabled and configured by an administrator.
- Open customer pages directly at `/`, `/catalog`, `/products/:modelId`, `/cart`, `/checkout/:modelId`, `/account`, `/orders` and `/orders/:orderId`.
- Chatbot preference answers are limited to the conversation session and are not saved as an account profile.

Checkout creates a pending reservation and collects the deposit through the backend payment provider. The chatbot fails closed and stays hidden unless its backend status is enabled and an administrator configures a provider/model. Set only the public API origin in the frontend; Supabase, Stripe, and AI credentials belong in backend secrets and are never sent to the browser.

## Project checks

- `npm run lint` runs the TypeScript check.
- `npm run build` creates a production bundle.
- `npm run test:chatbot-status` checks that the chatbot UI requires explicit backend enablement.

See [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) for the frontend and backend code layout.
