<div align="center">

# UYOTA

**Non-Custodial Milestone Escrow & Order Protection for Custom Social Commerce**
<<<<<<< HEAD

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

_Protecting buyers from pre-order scams while unlocking staged working capital for bespoke vendors._

</div>

---

## Overview

**Uyota** is milestone-based escrow, specification-locking, and order-tracking infrastructure built for pre-order, bespoke, and made-to-order social commerce (independent streetwear labels, custom tailors, shoemakers, luxury wig makers, and artisans selling across Instagram, WhatsApp, and TikTok).

Unlike generic "all-or-nothing" escrow platforms that freeze 100% of funds until final delivery—starving custom makers of upfront material liquidity—Uyota splits each protected checkout into programmable production tranches orchestrated on top of licensed payment rails.

---

## Core Architecture

Uyota enforces a strict separation between **state orchestration** and **fund custody**:

```text
[ Buyer Browser (Zero-App Web Link) ]
                 │
                 ▼
┌─────────────────────────────────┐
│      Licensed Payment Rail      │  ◄── Captures & holds funds in regulated pool
│      (Paystack / Monnify)       │
└────────────────┬────────────────┘
                 │  HMAC-SHA512 Verified Webhooks
                 ▼
┌─────────────────────────────────┐
│           UYOTA CORE            │
│  • Locked Specification Ledger  │
│  • Kobo-Exact Tranche Engine    │
│  • Deterministic Timer Queues   │
└────────────────┬────────────────┘
                 │  Idempotent Split Directives
                 ▼
┌─────────────────────────────────┐
│    Vendor Settlement Account    │  ◄── Staged Releases: Deposit → Proof → Delivery
└─────────────────────────────────┘
```

### How an Order Moves Through Uyota

| Stage                        | State                           | Trigger & Financial Action                                                                                                                                                          |
| :--------------------------- | :------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0. Spec Lock**             | `PENDING_PAYMENT`               | Vendor creates a smart order link locking exact specs (size, color, fabric, notes), delivery deadline, and tranche splits.                                                          |
| **1. Material Deposit**      | `FUNDED_STAGE_1`                | Buyer pays via bank transfer, card, or USSD (no app download required). **Stage 1 (e.g., 40%)** disburses immediately so the vendor can buy raw materials.                          |
| **2. Proof-of-Work**         | `STAGE_2_REVIEW`                | Vendor uploads timestamped photo/video progress. Buyer has **24 hours** to approve or flag issues before **Stage 2 (e.g., 30%)** auto-releases.                                     |
| **3. Delivery & Settlement** | `DELIVERY_WINDOW` → `COMPLETED` | Vendor logs dispatch/waybill. After delivery, a **48-hour inspection countdown** runs before **Stage 3 (final 30%)** settles and updates the vendor's public **Fulfillment Score**. |
| **Exception Path**           | `DISPUTED` → `RESOLVED`         | Unreleased tranches freeze immediately while both sides submit evidence evaluated against the locked specs from Stage 0.                                                            |

---

## Key Features & Guardrails

- **Bank-Agnostic, Zero-App Buyer Checkout:** Lightweight mobile links (`/o/[slug]`) designed for fast loading inside Instagram, TikTok, and WhatsApp in-app browsers.
- **Integer Kobo Ledger:** All financial calculations run strictly in integer kobo (`1 NGN = 100 kobo`) with deterministic remainder reconciliation and an immutable `LedgerTransaction` + `OrderStateLog` audit trail.
- **Tiered Anti-Fraud Deposit Caps:** New unverified vendors are capped at a **40% Stage 1 material deposit**, unlocking up to **60%** after KYC verification and 10+ dispute-free fulfilled orders.
- **Small-Ticket Margin Protection:** Enforces a **₦10,000 minimum order floor** and supports flexible fee allocation (`BUYER`, `VENDOR`, or `SPLIT`).
- **Deterministic Auto-Release Safeguards:** Protects vendors from buyer ghosting after delivery while giving buyers a fair inspection window.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Server Actions, Route Handlers) & TypeScript
- **Styling & UI:** Tailwind CSS, Shadcn UI, Lucide Icons
- **Database & ORM:** PostgreSQL & Prisma 7 (`@prisma/adapter-pg`)
- **Payments & Payouts:** Paystack REST API (Bank Resolution, Transfer Recipients, Checkout Initialization, Split Transfers)
- **Timers & Rate Limiting:** Upstash QStash & Redis _(Phase 4–5)_
- **Storage & Notifications:** Cloudflare R2, Resend, WhatsApp Business Cloud API _(Phase 4–5)_

---

## Project Structure

```text
src/
├── app/
│   ├── (auth)/                   # Vendor authentication
│   ├── (dashboard)/              # Vendor payout settings & order link generator
│   ├── o/[orderSlug]/            # Public zero-app buyer checkout & tracking view
│   ├── v/[vendorHandle]/         # Public vendor Fulfillment Score profile
│   ├── admin/                    # Dispute arbitration & payout freeze console
│   └── api/
│       ├── webhooks/paystack/    # HMAC-SHA512 verified payment & transfer events
│       └── jobs/auto-release/    # Delayed timer callbacks (24h / 48h)
├── lib/
│   ├── prisma.ts                 # PostgreSQL connection pool & Prisma 7 client
│   ├── escrow/
│   │   ├── calculator.ts         # Kobo-exact fee & tranche split engine
│   │   ├── state-machine.ts      # Allowed state transition guards
│   │   └── types.ts              # Zod validation schemas
│   ├── paystack/
│   │   └── client.ts             # Paystack API wrapper
│   ├── storage/                  # Pre-signed R2 upload utilities
│   └── notifications/            # WhatsApp & email templates
└── prisma/
    ├── schema.prisma             # Database models & enums
    └── seed.ts                   # Development vendor seed script
```

---

## Local Development Setup

### 1. Prerequisites

- Node.js `v20+`
- PostgreSQL `v15+` running locally (or a hosted Postgres URL)
- A [Paystack](https://paystack.com/) developer account (Test Keys)

### 2. Installation

```bash
git clone [https://github.com/](https://github.com/)<your-username>/uyota.git
cd uyota
npm install
```

### 3. Environment Configuration

Copy the example environment file and fill in your local PostgreSQL and Paystack credentials:

```bash
cp .env.example .env
```

Required variables for local development:

```env
NEXT_PUBLIC_APP_URL="http://localhost:3000"
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/uyota_dev?schema=public"
PAYSTACK_SECRET_KEY="sk_test_xxxxxxxxxxxxxxxxxxxxxxxx"
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY="pk_test_xxxxxxxxxxxxxxxxxxxxxxxx"
```

### 4. Database Setup & Seed

```bash
npx prisma migrate dev --name init_uyota_core
npx prisma generate
npx tsx prisma/seed.ts
```

### 5. Run the Development Server

```bash
npm run dev
```

Open `http://localhost:3000/settings` to connect a test bank account and `http://localhost:3000/orders/new` to generate your first spec-locked order link.

---

## Build Roadmap

- [x] **Phase 0:** Project scaffolding, TypeScript strict mode, Tailwind/Shadcn UI, Husky pre-commit hooks
- [x] **Phase 1:** PostgreSQL schema, double-entry kobo ledger, tranche calculator & state machine guards
- [x] **Phase 2:** Paystack bank resolution, transfer recipient registration & spec-locked order link generator
- [ ] **Phase 3:** Zero-app `/o/[orderSlug]` buyer checkout UI & idempotent Paystack webhook handler
- [ ] **Phase 4:** Cloudflare R2 proof-of-work uploads, 24h/48h auto-release timers & dispute freeze flow
- [ ] **Phase 5:** WhatsApp/Email notifications, public `/v/[handle]` Fulfillment Score profile & production hardening

---

## License

=======

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

_Protecting buyers from pre-order scams while unlocking staged working capital for bespoke vendors._

</div>

---

## Overview

**Uyota** is milestone-based escrow, specification-locking, and order-tracking infrastructure built for pre-order, bespoke, and made-to-order social commerce (independent streetwear labels, custom tailors, shoemakers, luxury wig makers, and artisans selling across Instagram, WhatsApp, and TikTok).

Unlike generic "all-or-nothing" escrow platforms that freeze 100% of funds until final delivery—starving custom makers of upfront material liquidity—Uyota splits each protected checkout into programmable production tranches orchestrated on top of licensed payment rails.

---

## Core Architecture

Uyota enforces a strict separation between **state orchestration** and **fund custody**:

```text
[ Buyer Browser (Zero-App Web Link) ]
                 │
                 ▼
┌─────────────────────────────────┐
│      Licensed Payment Rail      │  ◄── Captures & holds funds in regulated pool
│      (Paystack / Monnify)       │
└────────────────┬────────────────┘
                 │  HMAC-SHA512 Verified Webhooks
                 ▼
┌─────────────────────────────────┐
│           UYOTA CORE            │
│  • Locked Specification Ledger  │
│  • Kobo-Exact Tranche Engine    │
│  • Deterministic Timer Queues   │
└────────────────┬────────────────┘
                 │  Idempotent Split Directives
                 ▼
┌─────────────────────────────────┐
│    Vendor Settlement Account    │  ◄── Staged Releases: Deposit → Proof → Delivery
└─────────────────────────────────┘
```

### How an Order Moves Through Uyota

| Stage                        | State                           | Trigger & Financial Action                                                                                                                                                          |
| :--------------------------- | :------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0. Spec Lock**             | `PENDING_PAYMENT`               | Vendor creates a smart order link locking exact specs (size, color, fabric, notes), delivery deadline, and tranche splits.                                                          |
| **1. Material Deposit**      | `FUNDED_STAGE_1`                | Buyer pays via bank transfer, card, or USSD (no app download required). **Stage 1 (e.g., 40%)** disburses immediately so the vendor can buy raw materials.                          |
| **2. Proof-of-Work**         | `STAGE_2_REVIEW`                | Vendor uploads timestamped photo/video progress. Buyer has **24 hours** to approve or flag issues before **Stage 2 (e.g., 30%)** auto-releases.                                     |
| **3. Delivery & Settlement** | `DELIVERY_WINDOW` → `COMPLETED` | Vendor logs dispatch/waybill. After delivery, a **48-hour inspection countdown** runs before **Stage 3 (final 30%)** settles and updates the vendor's public **Fulfillment Score**. |
| **Exception Path**           | `DISPUTED` → `RESOLVED`         | Unreleased tranches freeze immediately while both sides submit evidence evaluated against the locked specs from Stage 0.                                                            |

---

## Key Features & Guardrails

- **Bank-Agnostic, Zero-App Buyer Checkout:** Lightweight mobile links (`/o/[slug]`) designed for fast loading inside Instagram, TikTok, and WhatsApp in-app browsers.
- **Integer Kobo Ledger:** All financial calculations run strictly in integer kobo (`1 NGN = 100 kobo`) with deterministic remainder reconciliation and an immutable `LedgerTransaction` + `OrderStateLog` audit trail.
- **Tiered Anti-Fraud Deposit Caps:** New unverified vendors are capped at a **40% Stage 1 material deposit**, unlocking up to **60%** after KYC verification and 10+ dispute-free fulfilled orders.
- **Small-Ticket Margin Protection:** Enforces a **₦10,000 minimum order floor** and supports flexible fee allocation (`BUYER`, `VENDOR`, or `SPLIT`).
- **Deterministic Auto-Release Safeguards:** Protects vendors from buyer ghosting after delivery while giving buyers a fair inspection window.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Server Actions, Route Handlers) & TypeScript
- **Styling & UI:** Tailwind CSS, Shadcn UI, Lucide Icons
- **Database & ORM:** PostgreSQL & Prisma 7 (`@prisma/adapter-pg`)
- **Payments & Payouts:** Paystack REST API (Bank Resolution, Transfer Recipients, Checkout Initialization, Split Transfers)
- **Timers & Rate Limiting:** Upstash QStash & Redis _(Phase 4–5)_
- **Storage & Notifications:** Cloudflare R2, Resend, WhatsApp Business Cloud API _(Phase 4–5)_

---

## Project Structure

```text
src/
├── app/
│   ├── (auth)/                   # Vendor authentication
│   ├── (dashboard)/              # Vendor payout settings & order link generator
│   ├── o/[orderSlug]/            # Public zero-app buyer checkout & tracking view
│   ├── v/[vendorHandle]/         # Public vendor Fulfillment Score profile
│   ├── admin/                    # Dispute arbitration & payout freeze console
│   └── api/
│       ├── webhooks/paystack/    # HMAC-SHA512 verified payment & transfer events
│       └── jobs/auto-release/    # Delayed timer callbacks (24h / 48h)
├── lib/
│   ├── prisma.ts                 # PostgreSQL connection pool & Prisma 7 client
│   ├── escrow/
│   │   ├── calculator.ts         # Kobo-exact fee & tranche split engine
│   │   ├── state-machine.ts      # Allowed state transition guards
│   │   └── types.ts              # Zod validation schemas
│   ├── paystack/
│   │   └── client.ts             # Paystack API wrapper
│   ├── storage/                  # Pre-signed R2 upload utilities
│   └── notifications/            # WhatsApp & email templates
└── prisma/
    ├── schema.prisma             # Database models & enums
    └── seed.ts                   # Development vendor seed script
```

---

## Local Development Setup

### 1. Prerequisites

- Node.js `v20+`
- PostgreSQL `v15+` running locally (or a hosted Postgres URL)
- A [Paystack](https://paystack.com/) developer account (Test Keys)

### 2. Installation

```bash
git clone [https://github.com/](https://github.com/)<your-username>/uyota.git
cd uyota
npm install
```

### 3. Environment Configuration

Copy the example environment file and fill in your local PostgreSQL and Paystack credentials:

```bash
cp .env.example .env
```

Required variables for local development:

```env
NEXT_PUBLIC_APP_URL="http://localhost:3000"
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/uyota_dev?schema=public"
PAYSTACK_SECRET_KEY="sk_test_xxxxxxxxxxxxxxxxxxxxxxxx"
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY="pk_test_xxxxxxxxxxxxxxxxxxxxxxxx"
```

### 4. Database Setup & Seed

```bash
npx prisma migrate dev --name init_uyota_core
npx prisma generate
npx tsx prisma/seed.ts
```

### 5. Run the Development Server

```bash
npm run dev
```

Open `http://localhost:3000/settings` to connect a test bank account and `http://localhost:3000/orders/new` to generate your first spec-locked order link.

---

## Build Roadmap

- [x] **Phase 0:** Project scaffolding, TypeScript strict mode, Tailwind/Shadcn UI, Husky pre-commit hooks
- [x] **Phase 1:** PostgreSQL schema, double-entry kobo ledger, tranche calculator & state machine guards
- [x] **Phase 2:** Paystack bank resolution, transfer recipient registration & spec-locked order link generator
- [ ] **Phase 3:** Zero-app `/o/[orderSlug]` buyer checkout UI & idempotent Paystack webhook handler
- [ ] **Phase 4:** Cloudflare R2 proof-of-work uploads, 24h/48h auto-release timers & dispute freeze flow
- [ ] **Phase 5:** WhatsApp/Email notifications, public `/v/[handle]` Fulfillment Score profile & production hardening

---

## License

> > > > > > > 8ba0af092d634d1ec002344addd02654e74506b7
> > > > > > > MIT
