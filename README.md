# Ganaka — Indian Personal Finance, Tax & NRI Compliance Calculators

**Ganaka** is a high-performance, SEO-first, zero-backend static web application built with **Astro Islands Architecture** (`output: 'static'`), **React 19**, **TypeScript**, and **Tailwind CSS**. All six calculation engines are aligned with **FY 2026-27 Indian regulations** (Income-tax Act, 2025 as amended by Finance Act 2026, GST 2.0, RBI KFS & LRS, FEMA 1999, and SEBI norms).

---

## Core Architecture

- **Zero-JS Static Shell + Selective Hydration:** Layouts, navigation, SEO guides, FAQ accordions (`<details>`), and showcase slots compile to **0 KB static HTML/CSS**. Only the primary calculator widget hydrates (`client:load`), and the footer Local Data Vault hydrates on visibility (`client:visible`).
- **Zero Backend & Zero Vendor Lock-In:** Builds into pure static files in `dist/`. Deployable on Nginx, Apache, Caddy, Cloudflare Pages, or the included multi-stage Docker container.
- **Privacy-First Local Storage (`ganaka_v1_*`):** All inputs, scenarios, theme preferences, and NRI travel logs remain strictly inside your browser's `localStorage` with one-click **Export JSON**, **Import JSON**, and **Clear All Local Data** controls.
- **Strict Indian Localization & Typography Floor:** `en-IN` number formatting (`₹12,34,567`, Lakhs & Crores) with `tabular-nums`, strict `14px` minimum for body/inputs/tables, and `12px` hard floor for badges and disclaimers.

---

## Included Calculators (FY 2026-27 Compliant)

| # | Route | Calculator | Regulatory Alignment |
| :-: | :--- | :--- | :--- |
| 1 | `/emi-calculator` | **EMI Calculator** | RBI Fair Practices & KFS APR (processing fee + 18% GST IRR), Prepayment & Floating Rate Reset, CSV Amortization |
| 2 | `/gst-calculator` | **GST Calculator** | GST 2.0 slabs (`0%`, `0.25%`, `3%`, `5%`, `18%`, `40%`, custom), 28 States & 8 UTs (`CGST+SGST` / `CGST+UTGST` / `IGST`), RCM |
| 3 | `/sip-calculator` | **SIP Calculator** | Monthly/Quarterly SIP, Annual Step-Up (`%` or `₹`), Lumpsum hybrid, Inflation-Adjusted Real Value, 12.5% Equity LTCG (>₹1.25L) |
| 4 | `/income-tax-calculator` | **Income Tax Calculator** | FY 2026-27 New Regime (Sec 157 ₹12L rebate, ₹75k std ded, marginal relief) vs Old Regime (HRA, 80C/80D/80CCD(1B)/24b), NRI Toggle & NRO TDS |
| 5 | `/nri-status-tracker` | **NRI Status & Day Tracker** | Section 6 (ITA 2025) & FEMA, inclusive arrival+departure counts, 120/182-day rules, 4-FY (365d) & 7-FY (729d) rollups, Sec 6(7) Deemed Residency |
| 6 | `/inr-remittance-calculator` | **INR Currency & Remittance** | Bidirectional INR ⇄ 7 currencies, Bank FX Spread Analyzer, Rule 32(2)(b) slabbed forex GST, RBI `$250k/PAN` LRS cap, Sec 394(1) TCS (w.e.f. 1 Apr 2026) |

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Run Vitest unit tests (verifies all 6 calculation engines & 2026 edge cases)
npm test

# 3. Start local development server
npm run dev

# 4. Type-check and build static production bundle into dist/
npm run build

# 5. Preview production build locally
npm run preview
```

---

## Docker & Nginx Production Deployment

Build and run the zero-Node-runtime static Nginx container:

```bash
docker build -t ganaka-web:latest .
docker run -d -p 8080:80 --name ganaka ganaka-web:latest
```

`nginx.conf` includes gzip compression, immutable 1-year caching for `/_astro/` hashed bundles, security headers (CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`), and clean extensionless URL routing.

---

## Customizing Showcase Slots (Ad-Blocker Resilient)

Edit `src/config/showcaseConfig.ts` to configure creatives for:
- `top-strip` (Desktop `970×90` / `728×90`, Mobile `320×50` / `320×100`)
- `rail-panel` (Desktop sticky sidebar `300×600` / `160×600`)
- `footer-strip` (Desktop `970×90` / `728×90`, Mobile `300×250` / `320×100`)

Supports `image` (`WebP`/`AVIF`/`SVG`), muted looping `video`, `html`, and `widget` creatives with weighted rotation and per-route visibility (`routes` / `excludeRoutes`). Store first-party assets under `public/media/showcase/` using neutral filenames.

---

## Project Structure

```text
ganaka-astro-project/
├── astro.config.mjs
├── Dockerfile
├── nginx.conf
├── package.json
├── tailwind.config.mjs
├── tsconfig.json
├── vitest.config.ts
├── public/
│   ├── favicon.svg
│   ├── robots.txt
│   └── media/showcase/
└── src/
    ├── components/
    │   ├── calculators/      # 6 interactive React Islands
    │   ├── common/           # SvgCharts.tsx & DataVaultModal.tsx
    │   ├── seo/              # SeoHead.astro, FaqSection.astro, RelatedTools.astro
    │   └── showcase/         # ShowcaseSlot.astro (0-JS, 0-CLS)
    ├── config/
    │   ├── showcaseConfig.ts
    │   └── toolsConfig.ts
    ├── engines/
    │   ├── __tests__/        # Vitest unit tests for all 6 engines
    │   ├── emi.ts
    │   ├── gst.ts
    │   ├── incomeTax.ts
    │   ├── nriTracker.ts
    │   ├── remittance.ts
    │   └── sip.ts
    ├── hooks/
    │   └── useLocalStore.ts
    ├── layouts/
    │   └── BaseLayout.astro
    ├── pages/                # 7 static pre-rendered Astro routes
    ├── styles/
    │   └── global.css
    └── utils/
        └── formatters.ts
```
