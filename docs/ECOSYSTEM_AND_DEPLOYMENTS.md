# TJAP Ecosystem Architecture & Production Deployments

This document maps how the `frontend` repository connects to the `backend` API, MongoDB database, Storyblok CMS, and AWS production hosting so developers understand system boundaries before making changes.

## 1. End-to-End Request Topology

1. **Browser Client -> Next.js Frontend (AWS Amplify `WEB_COMPUTE`):**
   - `[www.thejobapplicantperspective.com](https://www.thejobapplicantperspective.com)` (and bare apex `thejobapplicantperspective.com` via canonical redirect) serves candidate routes from `src/app/(candidate)/`.
   - `hr.thejobapplicantperspective.com` is rewritten internally by `src/proxy.ts` to `src/app/hr/*`.
   - `admin.thejobapplicantperspective.com` is rewritten internally by `src/proxy.ts` to `src/app/admin/*`.
2. **CMS Content (Candidate Routes Only):**
   - Server Components fetch typed JSON bloks from **Storyblok** (Space ID `535087131`) via `src/lib/storyblok.ts`.
   - Storyblok owns zero HTML or CSS; all layout, Tailwind CSS v4 tokens, and WCAG 2.2 AA accessibility semantics live in this repository.
   - HR and Admin portals have zero Storyblok dependencies.
3. **Application Data -> Same-Origin Proxy -> Express API:**
   - All client-side REST calls target relative `/api/v1/*` paths (`NEXT_PUBLIC_TJAP_API_URL=""`).
   - Next.js `beforeFiles` rewrites in `next.config.ts` proxy `/api/v1/:path*` server-side to `TJAP_UPSTREAM_API_ORIGIN` (`[https://api.thejobapplicantperspective.com](https://api.thejobapplicantperspective.com)` in production, `[http://127.0.0.1:5000](http://127.0.0.1:5000)` locally).
   - In production, `api.thejobapplicantperspective.com` routes through **CloudFront (`E2UHGLH5EAXCI5`)** to the Express/Node.js backend on **EC2 (`i-0463540c51a529c86`, `us-east-2`)**, which persists data in **MongoDB Atlas (`tjap-production`)**.

## 2. Production AWS Amplify Mapping (Account `339712895738`)

All three production portals build from the `main` branch of `The-Job-Applicant-Perspective-Business/frontend`:

- **Candidate Portal (`[www.thejobapplicantperspective.com](https://www.thejobapplicantperspective.com)`):**
  - Amplify App ID: `d9s893j4vo7ul` (`us-east-1`, `user-App`)
  - CloudFront Edge: `d2pwm1u9tx2995.cloudfront.net`
- **Employer (HR) Portal (`hr.thejobapplicantperspective.com`):**
  - Amplify App ID: `d2ufyyy2ez3gwq` (`us-east-2`, `tjap-hr-frontend-v1`)
  - CloudFront Edge: `d3mtoc891jmw6v.cloudfront.net`
- **Admin Portal (`admin.thejobapplicantperspective.com`):**
  - Amplify App ID: `d3rkovhyzh5xw8` (`us-east-2`, `tjap-admin-frontend-v1`)
  - CloudFront Edge: `d3hyz0zuifd6vg.cloudfront.net`

### Amplify SSR Environment Note

AWS Amplify `WEB_COMPUTE` does not automatically inject app-level environment variables into Next.js SSR Lambda functions at runtime unless exported during `preBuild`. All three Amplify apps run a `buildSpec` that writes `STORYBLOK_TOKEN` and `TJAP_UPSTREAM_API_ORIGIN` into `.env.production` before `npm run build`.

## 3. Product & Security Invariants

- **No Candidate Resume Collection (`NO_RESUME_COLLECTION`):** TJAP does not collect, upload, or store candidate resumes. Legacy S3 resume buckets (`tjap-testing`, `tjap-production`) and CloudFront distribution `E3MARK9PMA9QXS` were permanently decommissioned. Do not re-introduce S3 file upload endpoints or `NEXT_PUBLIC_S3_URL` references.
- **Role-Based Account Creation:** Public self-registration (`/hr/create-account`) creates `hr` role accounts only. The backend blocks `role="admin"` via REST endpoints; administrator accounts must be provisioned directly in MongoDB.
- **Coding & Accessibility Standards:**
  - Use ES6 arrow function syntax (`const ComponentName = () => { ... }`) for React components.
  - Maintain WCAG 2.2 Level AA and Section 508 compliance across every route (semantic landmarks, explicit label bindings, visible focus rings, and `rel="noopener noreferrer"` on external links).
