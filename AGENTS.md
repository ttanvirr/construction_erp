# SDDL — Agent Operating Manual (`AGENTS.md`)

This repository is the clean-slate rebuild and redesign of **Sahil Design & Development Limited (SDDL)** — Bangladesh Construction Site ERP + Public Architectural Portfolio & Website CMS, replacing the legacy Django monolith (`NinadAshfaque/construction_erp`).

---

## 1. Mandatory Session Protocol (Multi-Conversation Continuity)

Every agent working in this repository—especially in a fresh conversation—MUST follow this workflow:

### On Session Start
1. Read `AGENTS.md` (this file).
2. Read `docs/TASKS.md` to see what is `Done`, `In Progress`, and `Next Up`.
3. Read `docs/MEMORY.md` for active Architecture Decision Records (ADRs), open questions, and recent handoff notes.
4. Load only the spec files relevant to your task:
   - `docs/PLAN.md` — phased roadmap and phase gates.
   - `docs/ARCHITECTURE.md` — directory layout, DB schema, RBAC matrix, infra.
   - `docs/DOMAIN_SPEC.md` — accounting, stock, payroll, and Bangladesh receipt formulas.
   - `docs/DESIGN_SYSTEM.md` — SDDL brand tokens, anti-AI-slop rules, parallax vs. dashboard specs.

### On Session End (Before Final Reply)
1. Update `docs/TASKS.md` with completed items, newly discovered subtasks, and the exact next recommended task.
2. Append significant decisions, schema/API changes, or gotchas to `docs/MEMORY.md`.
3. Run verification checks (`typecheck`, `lint`, `test`, or browser preview checks during Phase 1) and report honest results.

---

## 2. Locked Technology Stack (100% Free-Tier Development)

- **Framework:** Next.js (App Router, React 19, TypeScript `strict: true`) — full-stack monolith with cleanly decoupled backend services under `src/server/`.
- **Database & ORM:** PostgreSQL (Neon free tier) + Drizzle ORM + Zod validation.
- **Auth & RBAC:** Better Auth (self-hosted in PostgreSQL; roles: `super_admin`, `accountant`, `project_manager`, `hr_manager`, `website_editor`, `viewer`).
- **Styling & UI:** Tailwind CSS v4 + shadcn/ui (customized to SDDL tokens) + Phosphor/Lucide SVG icons.
- **Media Storage:** Cloudinary (private signed URLs for ERP receipts/attachments; public CDN for portfolio) or Cloudflare R2 (for lightweight looping hero MP4/WebM video).
- **Testing & CI:** Vitest (unit + service tests), Playwright (E2E critical paths), GitHub Actions.
- **Hosting:** Vercel Hobby (Free).

---

## 3. Non-Negotiable Engineering & Domain Invariants

1. **Zero Floating-Point Financial Math:**
   - NEVER use JavaScript `number` for BDT currency, stock quantities, or payroll proration.
   - Store currency as PostgreSQL `NUMERIC(14,2)` and quantities as `NUMERIC(12,3)`.
   - Perform all server calculations with **`decimal.js`** inside `src/server/services/`.
2. **Clean Server Separation:**
   - Keep pure business logic in `src/server/services/` (accounting, payroll, stock, receipts) and DB access in `src/server/repositories/`.
   - UI components must NEVER embed accounting/payroll math or direct DB queries.
3. **Critical Business Invariants (see `docs/DOMAIN_SPEC.md`):**
   - **No Salary Double-Counting:** Every `salary_payments` row maintains a 1:1 synchronized `office_expenses` row (category `"Salary"`) inside the same DB transaction; linked office expenses cannot be edited/deleted directly.
   - **Integrated Sales & Customers:** Unlike the legacy repo, `customers`, `sales`, and `sale_payments` are first-class citizens in navigation, Setup, and cashflow reporting (separating Contract Receipts vs. Material/Direct Sales).
   - **Atomic Stock Integrity:** Enforce `sale_categories.tracks_stock` on sale save and enforce purchase `delete_blocker` on purchase delete/edit inside a DB transaction so stock can never silently go negative.
   - **Strict Employee XOR:** Every employee belongs to EITHER an `office` OR a `project` (enforced by Zod + Postgres `CHECK` constraint).
   - **2-Level Expense Hierarchy:** `expense_categories` has max depth 2; `category.kind` must match `project.kind`; for `project` kind, parent categories with children cannot be selected directly (leaf-only).
4. **Timezone & Locale:** Default timezone `Asia/Dhaka` (UTC+6). Currency is **BDT (`৳`)** formatted with South Asian grouping (Lakh/Crore) and Bangladesh Taka-in-words on printable A4 Money Receipts.
5. **Security & Audit Trail:**
   - Every ERP mutation MUST check RBAC permission via centralized guard helpers (`requirePermission(...)`).
   - Record `created_by`, `updated_by`, and append to `audit_logs` for financial/payroll mutations.
   - ERP attachments MUST NEVER be served via public unauthenticated URLs.
6. **Zero Legacy Tech Debt:** Never load Tailwind via CDN in production, never commit build/cache/bytecode artifacts, and write Vitest tests for every accounting, payroll, stock, and Taka-in-words rule.

---

## 4. Visual Identity & Anti-AI-Slop Rules (`docs/DESIGN_SYSTEM.md`)

- **Brand:** **Sahil Design & Development Limited (SDDL)** — calm architectural editorial aesthetic using deep forest emerald (`#0A1F1B`), near-black emerald (`#05120F`), warm alabaster (`#F7F5EF`), and crisp gallery white (`#FFFFFF`), paired with `Bricolage Grotesque` + `Manrope` (and `IBM Plex Mono` strictly for financial/tabular figures in ERP, never for decorative section kickers).
- **Zero "AI Look" Allowed:**
  - Strictly NO numbered uppercase monospace kickers (`01 · DRAWING TO EXECUTION`, `A — 100`), NO fake telemetry/datum cards over photography, NO golden gradients or animated sheen buttons, NO purple/indigo/cyan glowing gradients, NO neon glassmorphic blobs, NO sparkle/robot/emoji icons in UI chrome, and NO generic AI marketing copy.
- **Dual-Mode Experience:**
  - **Public Website:** Narrow side margins (`clamp(16px, 2.8vw, 44px)`), big kinetic display typography with masked line reveals, butter-smooth scroll, **continuous scroll-interpolated dark ↔ light background color transitions** between sections, and parallax photo/card depth (GPU-composited `transform`/`opacity` only, with complete `prefers-reduced-motion` support).
  - **ERP Dashboards & CMS:** Ultra-lightweight, clutter-free, Swiss-ledger clarity. Zero gratuitous motion, strict `tabular-nums` alignment on all BDT figures, high contrast (≥ 4.5:1) in both light and dark themes, keyboard-first workflows (`Ctrl+K`).
- **Browser Support Policy:** Target Baseline Widely Available web features by default. Progressive Newly Available CSS features (e.g., scroll-driven animations, `@starting-style`, `light-dark()`) are encouraged with lightweight graceful JS/CSS fallbacks (≤ 30 lines, zero heavy polyfills).

---

## 5. SEO, GEO, Accessibility & Performance Standards (Mandatory)

Every public page, component, and ERP screen MUST be engineered with these four pillars from day one (never treated as an afterthought):

1. **SEO (Search Engine Optimization):**
   - Implement route-specific `generateMetadata()` (unique `<title>`, meta `description`, canonical URL, Open Graph & Twitter cards) on all public routes (`/`, `/projects`, `/projects/[slug]`, `/journal`, `/journal/[slug]`, `/estimate`, `/contact`).
   - Enforce a single semantic `<h1>` per page and strict heading hierarchy (`h1` → `h2` → `h3`), clean human-readable slugs, and Next.js SSR/ISR rendering for public pages.
   - Maintain dynamic `sitemap.xml` and `robots.txt` that explicitly **disallow** `/erp/*`, `/cms/*`, `/login`, and `/api/*` so private ERP routes are never indexed.
2. **GEO (Generative Engine Optimization — AI Search Readiness):**
   - Embed valid `JSON-LD` structured data on public pages: `Organization` / `HomeAndConstructionBusiness` (Sahil Design & Development Limited / SDDL, Dhaka & Bangladesh service regions, contact details), `CreativeWork` for completed projects, `Article` for Field Notes, `BreadcrumbList`, and `FAQPage` where relevant.
   - Write clear, concrete, citation-ready copy (explicit Bangladesh service scopes, katha/decimal/sft & BDT benchmark units, office location, structural specs) rather than vague marketing fluff.
   - Publish a concise public `/llms.txt` index summarizing SDDL's core services, service regions, and canonical public URLs for AI search crawlers.
3. **Accessibility (WCAG 2.2 AA+):**
   - Use semantic HTML5 landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`) and native interactive elements (`<button>`, `<a>`, `<dialog>`, `<label>`).
   - Maintain ≥ 4.5:1 contrast for body text and ≥ 3:1 for large text, borders, and meaningful icons in both light and dark modes.
   - Ensure full keyboard operability (including sliders, dialogs, filters, and `Ctrl+K`), visible `:focus-visible` outlines, `aria-live` announcements for live estimator/form feedback, `aria-hidden="true"` on decorative icons, descriptive `alt` text on photography, and full `prefers-reduced-motion: reduce` fallbacks.
4. **Performance (Core Web Vitals):**
   - Targets: Lighthouse **Performance ≥ 90**, **Accessibility ≥ 95**, **Best Practices ≥ 95**, **SEO ≥ 95**; **LCP ≤ 2.5s**, **CLS ≤ 0.1**, **INP ≤ 200ms**.
   - Optimize hero media (`fetchpriority="high"`, `next/image` AVIF/WebP, compressed looping MP4/WebM), reserve explicit `aspect-ratio`/dimensions on every image to prevent layout shift, animate only GPU-composited properties (`transform`, `opacity`), avoid heavy WebGL/chart bloat, and use indexed SQL aggregations/snapshots in ERP dashboards.

---

## 6. Whole-Project Security Standards (Public Site, CMS & ERP — Mandatory)

Security is a first-class architectural constraint across every route, form, upload, and database query:

1. **Zero-Trust Validation & Injection Defense:**
   - Validate 100% of Server Actions, Route Handlers, CMS forms, and public inquiries server-side with strict **Zod** schemas (client validation is UX only).
   - Use parameterized **Drizzle ORM** queries exclusively — never interpolate untrusted input into raw SQL.
   - Never render untrusted CMS HTML via raw `dangerouslySetInnerHTML`; sanitize rich text with a strict allowlist (`rehype-sanitize` / DOMPurify) or structured JSON blocks to prevent Stored XSS.
2. **Authentication, RBAC & Session Hardening:**
   - Enforce `requirePermission(module, action)` on EVERY private API route and Server Action (both `/erp/*` and `/cms/*`) — never rely on hiding UI buttons.
   - Use `HttpOnly`, `Secure`, `SameSite=Lax` session cookies, Argon2id/scrypt password hashing, login brute-force throttling, and idle session expiry.
   - Keep `audit_logs` strictly append-only across financial, payroll, IAM, and CMS publish/SEO mutations.
3. **Abuse Prevention & Rate Limiting:**
   - Apply sliding-window rate limiting + honeypot anti-spam (and optional Turnstile if spam spikes) on `/api/inquiries`, `/api/auth/*`, and upload endpoints.
   - Enforce strict upload validation: MIME + magic-byte verification (`image/jpeg`, `image/png`, `image/webp`, `image/avif`, `application/pdf` — block active SVG/HTML/executable uploads), size limits (`≤ 2 MB` avatars, `≤ 5 MB` CMS photos, `≤ 10 MB` ERP receipts), randomized UUID keys, and short-lived signed URLs (`60s` TTL) for private ERP files.
4. **HTTP Security Headers & Indexing Isolation:**
   - Enforce `Content-Security-Policy` (CSP), `Strict-Transport-Security` (HSTS), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `X-Frame-Options: DENY`.
   - Serve `X-Robots-Tag: noindex, nofollow` and `robots.txt` `Disallow` rules on `/erp/*`, `/cms/*`, `/login`, and `/api/*`.
