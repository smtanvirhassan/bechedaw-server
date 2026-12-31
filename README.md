# Bechedaw.com — Backend Server (`bechedaw-server`)

## Project Purpose
Express + TypeScript + MongoDB modular backend API for **Bechedaw.com — Community Buy & Sell Marketplace for Pre-Owned Goods**. Provides BetterAuth authentication with MongoDB adapter & JWT/JWKS verification, live database RBAC, moderated pre-owned listings with MongoDB search/filter/sort/pagination, Stripe Checkout (BDT) with idempotent server-side verification, private GridFS NID storage, ImgBB public image uploads, MongoDB aggregation analytics for all three dashboards, and the Gemini-powered **Bechedaw Assistant**.

## Live URL & Repositories
- Production API URL: https://bechedaw-server-cdr0.onrender.com
- Production Client URL: https://bechedaw-client-eight-alpha.vercel.app
- Server Repository: https://github.com/smtanvirhassan/bechedaw-server.git
- Client Repository: https://github.com/smtanvirhassan/bechedaw-client.git

## Key Features
- **Modular Architecture:** Every domain module (`user`, `sellerApplication`, `category`, `listing`, `order`, `payment`, `review`, `notification`, `upload`, `analytics`, `ai`) separates `model`, `validation`, `service`, `controller`, and `routes`.
- **BetterAuth + JWKS JWT & Live RBAC:** Verifies BetterAuth JWTs against JWKS via `jose` and reads live `role`, `sellerStatus`, and `isBanned` from MongoDB on every protected request.
- **Secure Media Handling:** Public images upload through Express to ImgBB; private seller NID documents are stored exclusively in MongoDB GridFS (`nidDocuments`) with owner/admin-only streaming.
- **Stripe Checkout (Test Mode, BDT):** Server-sourced pricing from MongoDB, atomic listing sale claim, idempotent payment creation with unique `transactionId`, automatic concurrency refund protection, and Admin Stripe refund support.
- **Challenge 1 — Bechedaw Assistant:** Server-only Google Gemini API (`@google/genai`) strictly grounded on real approved MongoDB listings with server-side ID validation and rate limiting.
- **Challenge 2 — Advanced Search:** Backend MongoDB queries for title/description search, category/price/condition/location filters, sorting (`price_asc`, `price_desc`, `newest`, `views`), and pagination.
- **Challenge 4 — Aggregation Analytics:** MongoDB aggregation pipelines (`$match`, `$group`, `$project`, `$lookup`, `$sort`) powering User, Seller, and Admin dashboards.

## Test Credentials (Seeded via `npm run seed`)
| Role | Email | Password | Status |
| :--- | :--- | :--- | :--- |
| Admin | `admin@bechedaw.com` | `Admin123!` | Active Admin |
| Buyer (User) | `buyer@bechedaw.com` | `Buyer123!` | Active Buyer |
| Approved Seller | `seller@bechedaw.com` | `Seller123!` | Approved Seller |
| Approved Seller 2 | `seller2@bechedaw.com` | `Seller123!` | Approved Seller |
| Pending Seller | `pending.seller@bechedaw.com` | `Pending123!` | Pending Approval |

## Setup & Commands
1. Copy `.env.example` to `.env` and fill in all required secrets.
2. Install dependencies: `npm install`
3. Seed database: `npm run seed`
4. Run development server: `npm run dev`
5. Type-check, test, and build: `npm run typecheck && npm test && npm run build`

## Core npm Packages Used
`express`, `typescript`, `mongoose`, `mongodb`, `better-auth`, `jose`, `stripe`, `@google/genai`, `zod`, `multer`, `cors`, `helmet`, `morgan`, `cookie-parser`, `express-rate-limit`, `dotenv`, `tsx`, `vitest`, `supertest`.
