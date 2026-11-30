# 💼 The Job Applicant Perspective (TJAP) — Frontend Platform

A candidate-first, accessible web platform engineered to bring transparency, accountability, and verified insights to the modern hiring process. Built on **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**, this application serves job seekers, verified employers, and platform administrators across isolated subdomain architectures.

---

## 🎯 Platform Overview & Core Principles

- **♿ Accessibility as Infrastructure:** Engineered to meet **WCAG 2.2 Level AA** and **Section 508** standards across all public, employer, and administrative routes—enforcing semantic landmarks, keyboard navigation, high-contrast color tokens, and automated `@axe-core/playwright` regression gates.
- **🧭 Multi-Portal Subdomain Isolation:** Separates candidate discovery, employer job management, and administrative moderation into distinct route groups beneath a minimal root layout:
  - **Candidate Apex (`thejobapplicantperspective.com`):** Public job-search tools, company review insights, career fair directories, financial support resources, and editorial articles managed via headless Storyblok CMS.
  - **Employer Portal (`hr.thejobapplicantperspective.com`):** Isolated authentication, three-step employer onboarding, and job posting management.
  - **Admin Portal (`admin.thejobapplicantperspective.com`):** Restricted moderation workspace for platform analytics, job post approvals, employer directory governance, and applicant review management.
- **🔒 Zero-Trust Privacy & Security:** Enforces candidate anonymity, strips third-party resume collection (`NO_RESUME_COLLECTION`), sanitizes route and query parameters, and locks external links with `rel="noopener noreferrer"`.

---

## 🛠️ Technology Stack

- **Framework & Runtime:** Next.js 16.3.3 (App Router), React 19.2.8, TypeScript 5
- **Styling & Typography:** Tailwind CSS v4 (CSS-first `@theme` tokens) with self-hosted `next/font/google` **Jost** (headings) and **Manrope** (body copy)
- **UI Primitives & Validation:** Radix UI (Dialog, Tabs, ScrollArea, Slot, VisuallyHidden), Lucide Icons, and Zod 4 schema validation
- **Content & API Routing:** Headless `@storyblok/react` (candidate routes only) and a Next.js `beforeFiles` same-origin proxy (`/api/v1/:path*`) routing REST requests to the TJAP backend API
- **Testing & Quality Gates:** Playwright (`smoke`, `responsive`, `accessibility` via Axe-Core, and `security` suites) plus ESLint and strict TypeScript type-checking
- **Hosting & CI/CD:** AWS Amplify (`us-east-1`) with offline fixture pre-rendering (`USE_STORYBLOK_FIXTURES=true`) for deterministic builds

---

## 🚀 Local Development Setup

### 1. Prerequisites

- **Node.js:** v20.17+ (v24+ supported)
- **Package Manager:** `npm`
- **Local Backend & Database:** Running TJAP Express API on `http://127.0.0.1:5000` backed by local MongoDB (`127.0.0.1:27017`)

### 2. Environment Configuration

Copy `.env.example` to `.env.local` (encoded in **UTF-8 without BOM** on Windows) and configure local isolation variables:

```env
STORYBLOK_TOKEN=your_read_only_storyblok_token
USE_STORYBLOK_FIXTURES=false
TJAP_UPSTREAM_API_ORIGIN=[http://127.0.0.1:5000](http://127.0.0.1:5000)
NEXT_PUBLIC_TJAP_API_URL=
NEXT_PUBLIC_TJAP_HR_ORIGIN=[http://hr.localhost:3000](http://hr.localhost:3000)
NEXT_PUBLIC_TJAP_ADMIN_ORIGIN=[http://admin.localhost:3000](http://admin.localhost:3000)
```

### 3. Install & Launch

```bash
npm install
npm run dev
```

Open your browser to inspect each isolated portal locally (Chromium browsers resolve `*.localhost` automatically per RFC 6761):

- **Candidate Portal:** `http://localhost:3000`
- **Employer (HR) Portal:** `http://hr.localhost:3000/login`
- **Admin Portal:** `http://admin.localhost:3000/login`

_(Note: Direct apex requests to `http://localhost:3000/hr` or `http://localhost:3000/admin` intentionally return `404` to enforce subdomain airlock isolation.)_

---

## 🧪 Verification & Quality Gates

Run the full verification suite before pushing changes or deploying to production:

- `npm run verify` — Runs ESLint and `tsc --noEmit` across the entire TypeScript codebase.
- `npm run build:offline` — Compiles the production Next.js bundle against deterministic local Storyblok fixtures.
- `npm run test:smoke` — Verifies canonical route rendering and zero console error leakage.
- `npm run test:a11y` — Executes automated WCAG 2.2 AA and Section 508 Axe-Core audits across candidate and HR routes.
- `npm run test:security` — Validates external anchor hygiene, XSS parameter sanitization, and subdomain 404 airlocks.
- `npm run test:gate` — Executes `verify`, `test:smoke`, `test:a11y`, and `test:security` sequentially.

---

## 📂 Repository Architecture

- `src/proxy.ts` — Subdomain hostname router (`hr.*` to `/hr/*`, `admin.*` to `/admin/*`) and apex airlock guard.
- `src/app/(candidate)/` — Public candidate routes, Storyblok catch-all resolver, and global header/footer layout.
- `src/app/hr/` & `src/components/hr/` — Employer authentication, onboarding wizard, and job posting workspace.
- `src/app/admin/` & `src/components/admin/` — Administrative dashboard, job moderation, HR directory, and review governance.
- `src/lib/dto/` — Zod Data Transfer Objects and payload sanitization contracts.
- `e2e/` — Deterministic Playwright test suites (`smoke-test`, `responsive`, `accessibility`, `security`).
