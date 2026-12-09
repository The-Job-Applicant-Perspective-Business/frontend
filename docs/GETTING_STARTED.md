# So You Just Cloned the Frontend: What Now?

This runbook takes you from a fresh `git clone` of `The-Job-Applicant-Perspective-Business/frontend` to a working local environment without hitting silent Windows encoding traps, CORS preflight errors, or missing backend dependencies.

## 1. Prerequisites

- **Node.js:** v20.17+ (v24+ verified) and `npm`
- **Git:** Feature branch workflow (`main` is protected for production releases; always branch off `main` using `git checkout -b <your-name>/<feature-slug>`)
- **Modern Chromium Browser:** Chrome, Edge, or Brave (resolves `*.localhost` subdomains automatically per RFC 6761 without editing your `hosts` file)
- **For Full-Stack Testing Only:** Docker Desktop and the companion `backend` repository cloned alongside `frontend`

## 2. Choose Your Execution Mode

### Path A: Frontend-Only Mode (Zero Backend or Storyblok Token Needed)

Use this path when working on candidate UI components, Tailwind CSS v4 styles, accessibility, or Playwright tests.

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env.local` from `.env.example` (encoded in **UTF-8 without BOM**):
   - **macOS / Linux / Git Bash:**
     ```bash
     cp .env.example .env.local
     ```
   - **Windows PowerShell 5.1 (Mandatory BOM-Free Command):**
     ```powershell
     $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
     [System.IO.File]::WriteAllText("$PWD\.env.local", (Get-Content .env.example -Raw), $utf8NoBom)
     ```
3. Keep `USE_STORYBLOK_FIXTURES=true` in `.env.local` so candidate pages hydrate from `src/tests/fixtures/storyblok-fixture.json`.
4. Start the development server (`next dev` + live `tsc --noEmit --watch`):
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`.

### Path B: Full-Stack Local Sandbox (Candidate + HR + Admin + API + Database)

Use this path when testing authentication, job listings, HR onboarding, or Admin moderation workflows end-to-end.

1. **Boot the Backend First:** Open the companion `backend` repository and follow its `docs/GETTING_STARTED.md` ("So You Just Cloned the Backend: What Now?") to start:
   - Local MongoDB container (`tjap-mongo` on `127.0.0.1:27017`, database `tjap-local`)
   - Local Express API server on `[http://127.0.0.1:5000](http://127.0.0.1:5000)`
2. **Verify `.env.local` Isolation:** Confirm your `frontend/.env.local` contains these exact values so local testing never touches live AWS production:
   ```env
   STORYBLOK_TOKEN=your_read_only_storyblok_token_here
   USE_STORYBLOK_FIXTURES=true
   TJAP_UPSTREAM_API_ORIGIN=http://127.0.0.1:5000
   NEXT_PUBLIC_TJAP_API_URL=
   NEXT_PUBLIC_TJAP_HR_ORIGIN=http://hr.localhost:3000
   NEXT_PUBLIC_TJAP_ADMIN_ORIGIN=http://admin.localhost:3000
   ```
   - If you have the read-only Storyblok public delivery token and want live CMS content locally, set `USE_STORYBLOK_FIXTURES=false` and paste the unquoted token into `STORYBLOK_TOKEN`.
3. **Launch Frontend:**
   ```bash
   npm run dev
   ```
4. **Access All Three Local Portals:**
   - **Candidate Portal:** `http://localhost:3000`
   - **HR Portal Login:** `[http://hr.localhost:3000/login](http://hr.localhost:3000/login)`
   - **Admin Portal Login:** `[http://admin.localhost:3000/login](http://admin.localhost:3000/login)`

### Local Sandbox Test Credentials

Once you run the backend seed script (`src/scripts/seedDb.ts` in the `backend` repo), log in with:

- **Admin Account:** `admin-local@saiphhouse.com` / `LocalTest123!`
- **HR Account:** `hr-local@saiphhouse.com` / `LocalTest123!`

_(Note: Backend Joi validation enforces valid IANA top-level domains on email addresses. Never use `.local` email addresses when creating test users.)_

## 3. Running Verification Gates Before Opening a PR

Before pushing any branch, run the full verification suite:

```bash
npm run verify
npm run build:offline
npm run test:gate
```

- `npm run test:gate` automatically starts an isolated offline Next.js server (`USE_STORYBLOK_FIXTURES=true`) and runs ESLint, TypeScript type-checking, smoke tests, WCAG 2.2 AA Axe-Core accessibility scans, and security airlock tests.

## 4. Common Traps & Troubleshooting

- **Windows UTF-8 BOM Corruption:** PowerShell's `Set-Content -Encoding UTF8` prepends a 3-byte BOM (`EF BB BF`) that corrupts the first environment variable key read by Node. Always write `.env.local` using `[System.IO.File]::WriteAllText` with `New-Object System.Text.UTF8Encoding($false)`.
- **Browser CORS Errors on `/api/v1/*`:** Never set `NEXT_PUBLIC_TJAP_API_URL` to `[http://127.0.0.1:5000](http://127.0.0.1:5000)` or `[https://api.thejobapplicantperspective.com](https://api.thejobapplicantperspective.com)`. Leave `NEXT_PUBLIC_TJAP_API_URL=` empty so browser requests hit `/api/v1/*` on the same origin and Next.js proxies them server-side via `next.config.ts` to `TJAP_UPSTREAM_API_ORIGIN`.
- **404 on `http://localhost:3000/hr` or `http://localhost:3000/admin`:** This is expected behavior. `src/proxy.ts` blocks direct `/hr/*` and `/admin/*` paths on the apex host and routes them exclusively via `hr.localhost:3000` and `admin.localhost:3000`.
- **PowerShell `Invoke-WebRequest` on `*.localhost`:** Windows PowerShell 5.1's WinHTTP stack does not resolve `*.localhost` subdomains automatically like Chromium browsers do. When testing via `Invoke-WebRequest`, target `[http://127.0.0.1:3000/login](http://127.0.0.1:3000/login)` and pass `-Headers @{ Host = "hr.localhost:3000" }` or `-Headers @{ Host = "admin.localhost:3000" }`.
