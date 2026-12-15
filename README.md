<div align="center">

<img src="https://img.shields.io/badge/UYOTA-MILESTONE_ESCROW-EA580C?style=for-the-badge&labelColor=09090B" alt="Uyota Milestone Escrow" />

# UYOTA

### Protected orders for made-to-order social commerce

_Lock the details. Release funds by milestone. Protect every side._

[![Next.js](https://img.shields.io/badge/Next.js-16-09090B?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon_or_Supabase-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](#license)

[Overview](#overview) · [How It Works](#how-it-works) · [Features](#features) · [Getting Started](#getting-started) · [Architecture](#architecture)

</div>

---

## Overview

**Uyota** is milestone-based escrow infrastructure for independent brands and artisans selling custom, pre-order, and made-to-order products through WhatsApp, Instagram, TikTok, and other social channels.

It replaces a simple "pay now, wait, hope" transaction with a locked specification, programmable payments, proof of work, and staged settlement.

> A vendor can fund production without freezing the buyer's money for the entire order, while the buyer has a clear dispute baseline and production visibility.

---

## How It Works

```mermaid
flowchart LR
    A["Vendor creates order"] --> B["Specifications are locked"]
    B --> C["Buyer pays securely"]
    C --> D["Stage 1 · Material deposit"]
    D --> E["Vendor adds proof of work"]
    E --> F["Stage 2 · Production release"]
    F --> G["Vendor dispatches order"]
    G --> H["Stage 3 · Delivery settlement"]

    E -. buyer approval or 24h timer .-> F
    G -. delivery confirmation or 48h timer .-> H

    D --> X["Dispute"]
    E --> X
    G --> X
    X --> Y["Evidence review"]
    Y --> Z["Admin resolution"]
```

| Stage                  | Order state                      | What happens                                                                                 |
| :--------------------- | :------------------------------- | :------------------------------------------------------------------------------------------- |
| **Specification lock** | `PENDING_PAYMENT`                | Size, color, material, custom notes, deadline, fee bearer, and tranches are recorded.        |
| **Material deposit**   | `FUNDED_STAGE_1`                 | Buyer checkout succeeds and the Stage 1 payout is released to the vendor.                    |
| **Proof of work**      | `STAGE_2_REVIEW`                 | Production media is uploaded; buyer approval or the timer can trigger Stage 2.               |
| **Delivery**           | `DISPATCHED` → `DELIVERY_WINDOW` | Courier and waybill details are recorded, with an inspection window before final settlement. |
| **Completion**         | `COMPLETED`                      | The final tranche settles and fulfillment metrics are updated.                               |
| **Exception**          | `DISPUTED` → `RESOLVED`          | Unreleased funds freeze while evidence is reviewed against the locked specifications.        |

---

## Features

<table>
  <tr>
    <td width="50%">
      <h3>Buyer Protection</h3>
      <ul>
        <li>Locked specifications as the dispute baseline</li>
        <li>Mobile-first zero-app checkout link</li>
        <li>24-hour proof review and 48-hour delivery inspection</li>
        <li>Public vendor trust and fulfillment profile</li>
      </ul>
    </td>
    <td width="50%">
      <h3>Vendor Enablement</h3>
      <ul>
        <li>Staged material, production, and delivery payouts</li>
        <li>Paystack bank resolution and transfer recipients</li>
        <li>Proof upload and dispatch management</li>
        <li>Protected order dashboard and settlement visibility</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td>
      <h3>Financial Integrity</h3>
      <ul>
        <li>Integer kobo calculations with exact remainder handling</li>
        <li>Immutable state and ledger audit trails</li>
        <li>Idempotency keys for collections and milestone payouts</li>
        <li>Verified Paystack webhook signatures</li>
      </ul>
    </td>
    <td>
      <h3>Trust & Safety</h3>
      <ul>
        <li>40% default Stage 1 cap for unverified vendors</li>
        <li>60% cap unlocked through verification and delivery history</li>
        <li>Minimum ₦10,000 order threshold</li>
        <li>Admin arbitration and unreleased-funds freeze flow</li>
      </ul>
    </td>
  </tr>
</table>

---

## Tech Stack

| Area              | Technology                                                            |
| :---------------- | :-------------------------------------------------------------------- |
| Application       | Next.js 16 App Router, React 19, Server Actions, Route Handlers       |
| Language          | TypeScript 5                                                          |
| Styling           | Tailwind CSS 4, shadcn/ui, Lucide React                               |
| Database          | PostgreSQL, Prisma 7, `@prisma/adapter-pg`                            |
| Payments          | Paystack checkout, bank resolution, transfer recipients, and webhooks |
| Automation        | Upstash QStash and Redis                                              |
| Storage           | Cloudflare R2                                                         |
| Notifications     | Resend and WhatsApp Business Cloud API                                |
| Validation & Auth | Zod, signed HTTP-only vendor sessions                                 |

---

## Architecture

```text
Buyer / Vendor browser
          │
          ▼
Next.js App Router
 ├── Public /o/[orderSlug] checkout
 ├── Vendor dashboard and order controls
 ├── Public /v/[vendorHandle] trust profile
 ├── /admin dispute console
 ├── Paystack webhook handler
 └── Auto-release job endpoint
          │
          ▼
Prisma 7 + PostgreSQL
 ├── Vendor and order state
 ├── Locked specifications
 ├── Milestone proof records
 ├── Kobo ledger transactions
 └── Immutable order state logs
          │
          ├──── Paystack collections and transfers
          ├──── Cloudflare R2 media storage
          ├──── Upstash timers and rate limiting
          └──── Resend / WhatsApp notifications
```

<details>
<summary><strong>Project structure</strong></summary>

```text
src/
├── app/
│   ├── (auth)/login/             # Vendor authentication
│   ├── (dashboard)/              # Orders, payouts, and settings
│   ├── o/[orderSlug]/            # Buyer checkout and lifecycle
│   ├── v/[vendorHandle]/         # Public fulfillment profile
│   ├── admin/                    # Dispute arbitration
│   └── api/
│       ├── webhooks/paystack/    # Signed payment and transfer events
│       ├── jobs/auto-release/    # QStash timer callback
│       └── uploads/presign/      # R2 upload support
├── components/ui/                # shadcn/ui components
└── lib/
    ├── auth/                     # Signed vendor sessions
    ├── escrow/                   # Calculations, milestones, types, state machine
    ├── notifications/            # Resend and WhatsApp dispatcher
    ├── paystack/                 # Paystack API client
    ├── security/                 # Rate limiting
    └── storage/r2.ts             # Cloudflare R2 client

prisma/
├── schema.prisma                 # Models, enums, and audit data
├── seed.ts                       # Development seed
└── migrations/                   # Database migrations
```

</details>

---

## Getting Started

### Prerequisites

- [Node.js 20+](https://nodejs.org/)
- PostgreSQL 15+ or a hosted PostgreSQL database
- [Paystack test account](https://paystack.com/)
- Optional Upstash, Cloudflare R2, Resend, and WhatsApp credentials

### 1. Clone and install

```bash
git clone https://github.com/noeljr2306/uyota.git
cd uyota
npm install
```

### 2. Configure the environment

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Start with these required values:

| Variable                          | Purpose                                                |
| :-------------------------------- | :----------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`             | Public app origin, for example `http://localhost:3000` |
| `DATABASE_URL`                    | PostgreSQL connection string                           |
| `PAYSTACK_SECRET_KEY`             | Paystack server key                                    |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Paystack public key                                    |
| `SESSION_SECRET`                  | Optional in development; strongly set in production    |

Optional integrations are already mapped in `.env.example` for:

- Upstash QStash and Redis
- Cloudflare R2
- Resend
- WhatsApp Business Cloud API

> Replace every example credential before running the app. Never commit real secrets.

### 3. Prepare the database

```bash
npm run db:generate
npm run db:push
npm run db:migrate
```

The repository also includes:

```bash
npm run db:studio
```

### 4. Run Uyota

```bash
npm run dev
```

Open [http://localhost:3000/login](http://localhost:3000/login) to enter the vendor flow.

Useful routes:

| Route               | Purpose                            |
| :------------------ | :--------------------------------- |
| `/login`            | Vendor sign-in and onboarding      |
| `/orders`           | Protected order dashboard          |
| `/orders/new`       | Create a spec-locked checkout link |
| `/settings`         | Register payout bank details       |
| `/v/[vendorHandle]` | Public fulfillment trust profile   |
| `/admin`            | Dispute arbitration console        |

---

## Scripts

| Command               | Description                                        |
| :-------------------- | :------------------------------------------------- |
| `npm run dev`         | Start the Next.js development server               |
| `npm run build`       | Create a production build                          |
| `npm run start`       | Run the production build                           |
| `npm run lint`        | Run ESLint                                         |
| `npm run typecheck`   | Run the TypeScript compiler without emitting files |
| `npm run db:generate` | Generate the Prisma client                         |
| `npm run db:push`     | Push the schema to the configured database         |
| `npm run db:migrate`  | Create and apply development migrations            |
| `npm run db:studio`   | Open Prisma Studio                                 |

---

## Production Integration Notes

- Configure Paystack webhooks to point to `/api/webhooks/paystack`.
- The webhook validates `x-paystack-signature` using `PAYSTACK_SECRET_KEY`.
- Configure QStash callbacks for `/api/jobs/auto-release` and provide the two QStash signing keys.
- Set the public application URL explicitly in deployed environments.
- Configure R2 CORS and public or signed delivery behavior before enabling proof media in production.
- Use a persistent PostgreSQL database and a securely generated `SESSION_SECRET`.

---

## Contributing

Contributions are welcome.

1. Fork the repository.
2. Create a focused feature branch.
3. Make your change and add or update tests where relevant.
4. Run `npm run typecheck` and `npm run lint`.
5. Open a pull request describing the behavior and verification.

Please keep financial logic deterministic and preserve kobo-safe integer arithmetic.

---

## License

Uyota is released under the MIT License.
