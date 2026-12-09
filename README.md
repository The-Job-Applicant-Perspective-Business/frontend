# The Job Applicant Perspective (TJAP) - Frontend Platform

Candidate-first hiring transparency platform built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**. This repository serves three isolated web portals (`www`, `hr`, and `admin`) from a single codebase and pairs with the [TJAP Backend Repository](https://github.com/The-Job-Applicant-Perspective-Business/backend).

## So You Just Cloned This Repo: What Now?

Start with the operational runbooks in `docs/`:

- **[docs/GETTING_STARTED.md](docs/GETTING_STARTED.md):** Step-by-step Day-One setup ("So You Just Cloned the Frontend: What Now?"), offline fixture mode, full-stack local sandbox wiring (`localhost:3000`, `hr.localhost:3000`, `admin.localhost:3000`), test accounts, and Windows/CORS troubleshooting.
- **[docs/ECOSYSTEM_AND_DEPLOYMENTS.md](docs/ECOSYSTEM_AND_DEPLOYMENTS.md):** How the frontend, backend API, MongoDB database, headless Storyblok CMS, and AWS Amplify/CloudFront/EC2 infrastructure fit together across local and production environments.

## 60-Second Quick Start (Offline Frontend Mode)

You can boot and test the frontend immediately without a Storyblok token or running backend:

```bash
npm install
npm run build:offline
npm run dev
```

Open `http://localhost:3000` in your browser. To test employer (`/hr`) or administrator (`/admin`) login and data workflows locally, follow **Path B** in [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md) and the companion setup guide in the `backend` repository.

## Multi-Portal Subdomain Map

- **Candidate Portal (`[www.thejobapplicantperspective.com](https://www.thejobapplicantperspective.com)` / `http://localhost:3000`):** Public job board, company review insights, career fair directory, financial support resources, and Storyblok editorial articles.
- **Employer Portal (`hr.thejobapplicantperspective.com` / `[http://hr.localhost:3000/login](http://hr.localhost:3000/login)`):** Employer authentication, three-step organization onboarding, and job posting workspace.
- **Admin Portal (`admin.thejobapplicantperspective.com` / `[http://admin.localhost:3000/login](http://admin.localhost:3000/login)`):** Platform analytics, job listing moderation, HR directory management, and applicant review governance.

Direct apex requests to `/hr/*` or `/admin/*` on `www` or `localhost:3000` intentionally return `404` via `src/proxy.ts` to enforce subdomain isolation.

## Verification Gates

- `npm run verify` : Runs ESLint (`eslint src`) and strict TypeScript type-checking (`tsc --noEmit`).
- `npm run build:offline` : Builds the production Next.js bundle using local Storyblok JSON fixtures.
- `npm run test:smoke` : Runs Playwright smoke tests across core routes.
- `npm run test:a11y` : Runs WCAG 2.2 AA and Section 508 `@axe-core/playwright` audits.
- `npm run test:security` : Verifies external link `noopener noreferrer` hygiene, XSS parameter sanitization, and subdomain `404` airlocks.
- `npm run test:gate` : Executes `verify`, `test:smoke`, `test:a11y`, and `test:security` in sequence.
