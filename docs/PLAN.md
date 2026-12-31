# SDDL — Master Rebuild Plan

## Goal
Rebuild and redesign **SDDL** (Bangladesh Construction Site ERP + Public Architectural Portfolio & CMS) from the ground up in a new repository using **Next.js Full-Stack + PostgreSQL** on **100% free-tier development infrastructure**, preserving every validated domain workflow while fixing all legacy architectural, accounting, security, and UI gaps.

---

## Phases & Milestones

### Phase 0 — Repository Foundation & Agent Memory System
- Initialize clean Git repository with strict `.gitignore`.
- Author `AGENTS.md` and `docs/` memory suite (`PLAN.md`, `ARCHITECTURE.md`, `DOMAIN_SPEC.md`, `DESIGN_SYSTEM.md`, `MEMORY.md`, `TASKS.md`).
- **Gate:** Any fresh agent session can bootstrap full context solely from `AGENTS.md` + `docs/`.

### Phase 1 — Interactive HTML Design Preview (Visual & UX Sign-Off)
- Build standalone, zero-build-step HTML/CSS/JS prototypes in `design-preview/`:
  - `design-preview/public-site.html` — SDDL architectural public site with lightweight 3D video/parallax hero, blueprint-to-building interactive slider, district project filter with subtle perspective cards, live BDT sq-ft cost estimator, services, journal, and inquiry form.
  - `design-preview/erp-dashboard.html` — Ultra-lightweight SDDL ERP workspace covering Company Overview, Project Detail + Printable A4 BDT Money Receipt modal, Purchases/Stock & integrated Sales/Customers, HR Daily-Prorated Payroll Ledger, Light/Dark mode, and `Ctrl+K` command palette.
- Generate bespoke ArchDaily-style architectural photography & blueprint elevation assets under `design-preview/assets/`.
- **Gate:** User reviews and approves visual aesthetic, typography, color system, parallax feel, and dashboard ergonomics before Next.js scaffolding begins.

### Phase 2 — Next.js Full-Stack, PostgreSQL & RBAC Scaffold
- Initialize Next.js (App Router, TypeScript strict, Tailwind CSS v4, shadcn/ui, `decimal.js`, Zod, Vitest).
- Configure Drizzle ORM with Neon PostgreSQL (`DATABASE_URL`), full normalized schema migrations, and seed scripts (categories, sample offices/signatories, demo data).
- Implement Better Auth (PostgreSQL adapter) + 6-role RBAC guard middleware + `audit_logs` writer.
- Configure GitHub Actions CI (`typecheck`, `lint`, `vitest`).
- **Gate:** Auth, RBAC, DB migrations, and CI green on Vercel preview + Neon branch.

### Phase 3 — Core ERP: Projects, Setup Master Data & Parties
- Implement unified Setup console (Project Categories, 2-level Expense Categories, Office Expense Categories, Sale Categories, Materials & Units, Party Categories, Deduction/Bonus Types, Offices, Signatories, Company Letterhead Settings).
- Build Projects module (`direct` vs. `project` kind, auto `PR-0000001` codes, dynamic category filtering).
- Build Suppliers AND Customers directories (fixing legacy missing navigation).
- **Gate:** Full CRUD + `ProtectedError`-equivalent relational guards + RBAC enforcement.

### Phase 4 — Operations: Purchases, Weighted-Avg Stock, Sales & Payments
- Build master-detail Purchases (`PUR-YYYY-MM-XXXXXX`) + Supplier Payments + private signed receipt uploads (Cloudinary/R2).
- Implement transactional Stock Engine (`SUM(PurchaseItem) - SUM(SaleItem)`, weighted-avg valuation) with **enforced purchase `delete_blocker`**.
- Build integrated Sales (`Sale`, `SaleItem`, `SalePayment`) with **enforced `SaleCategory.tracks_stock`** validation and inline payments.
- **Gate:** Vitest suite verifies zero negative-stock edge cases and accurate stock valuation.

### Phase 5 — Costs & HR Payroll Engine
- Build Project Expenses (dynamic leaf-category filter matching `project.kind`) and Office Expenses (protecting salary-linked records).
- Build HR module: Employees (strict Office XOR Project), Salary Revisions, Absences (multi-day/half-day + overlap checks), Adjustments (fixed amount / days-of-salary), and Salary Payments (atomic 1:1 `OfficeExpense` sync + project snapshot).
- Implement `decimal.js` Daily-Prorated Payroll Engine + monthly summary rollups to eliminate N+1 computation.
- **Gate:** Vitest suite validates mid-month raises, cross-month unpaid absences, half-days, advances, and anti-double-counting.

### Phase 6 — Financial Dashboards, Printable A4 Receipt & Reporting
- Build Company Overview Dashboard with SQL-aggregated KPIs (Contract Receipts, Sales Receipts, Project Expenses, Supplier Payments, Office Expenses & Salaries, Total Paid Out, Net Cash), Project-wise P&L table, and Office-wise breakdown.
- Build Project Detail Dashboard + Printable A4 Money Receipt with Bangladesh Lakh/Crore Taka-in-words, historical cumulative paid calculation, signatory block, and DB-persisted letterhead margins.
- Add CSV/Excel exports and global `Ctrl+K` quick jump.
- **Gate:** Financial reconciliation tests match legacy accounting formulas (plus newly integrated Sales).

### Phase 7 — Public SDDL Website (3D Video/Parallax) & Website CMS
- Port approved `public-site.html` design into SSR/ISR Next.js routes (`/`, `/projects`, `/projects/[slug]`, `/journal`, `/estimate`, `/contact`) with optimized video/images and smooth scroll-driven parallax.
- Build `/cms/*` Website Management workspace (gated to `super_admin` / `website_editor`) for Site Settings, Services, Portfolio Projects (photo + elevation drawing upload), Journal Posts, Estimate Rates, and Client Inquiries.
- **Gate:** Lighthouse Performance ≥ 90, Accessibility ≥ 95, SEO ≥ 95; zero layout shift.

### Phase 8 — Hardening, Migration Tooling & Launch
- Optional one-time data migration script from legacy Django PostgreSQL dump to new Drizzle schema.
- Playwright E2E suite for critical ERP financial flows and public inquiry flow.
- Security audit (RBAC matrix tests, signed attachment URL expiry, CSRF/XSS checks, rate-limiting on public inquiry form).
- Production deploy on Vercel + Neon + Cloudinary/R2.
