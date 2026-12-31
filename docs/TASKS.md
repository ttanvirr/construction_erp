# SDDL — Live Task Tracker

> Agents: Always read this file at the start of a conversation and update it before finishing.

## Current Phase
**Phase 1 Complete — Awaiting User Visual Sign-Off** (Next Up: **Phase 2 — Next.js Full-Stack, PostgreSQL & RBAC Scaffold**)

---

## Phase 0 — Repository Foundation & Agent Memory
- [x] Audit legacy repository `NinadAshfaque/construction_erp`
- [x] Lock stack (Next.js Full-Stack, Drizzle, PostgreSQL, Better Auth, `decimal.js`) & brand (**SDDL**)
- [x] Initialize new Git repository on `main` + strict `.gitignore`
- [x] Create `AGENTS.md`
- [x] Create `docs/PLAN.md`, `docs/ARCHITECTURE.md`, `docs/DOMAIN_SPEC.md`, `docs/DESIGN_SYSTEM.md`, `docs/MEMORY.md`, `docs/TASKS.md`

## Phase 1 — Interactive HTML Design Preview (Ready for Review)
- [x] Generate authentic ArchDaily-style architectural photography & elevation blueprint assets in `design-preview/assets/`
- [x] Create shared design token stylesheet (`design-preview/tokens.css`) and preview launcher (`design-preview/index.html`)
- [x] Build `design-preview/public-site.html` (plus archive previews `projects.html` and `journal.html`) for **Sahil Design & Development Limited (SDDL)** — calmer dark/light transition rhythm (white `#FFFFFF` Estimator), cleaned nav without Elevation item, All Works & All Journal CTAs, curtain-wipe + rolling-text button hover animations, modern multi-column SEO footer with understated full-width wordmark, social links & discreet `<dialog popover>` chat desk, narrow margins, big masked typography, butter-smooth scroll, parallax cards, 5 turnkey services, Bangladesh `Katha/Decimal/Sq Ft` estimator, and `HomeAndConstructionBusiness` JSON-LD
- [x] Add mandatory SEO, GEO, WCAG 2.2 AA+ accessibility, and Core Web Vitals performance rules to `AGENTS.md`
- [x] Build complete interactive `design-preview/erp-dashboard.html` + `design-preview/erp-app.js` aligned with client's handwritten notes & BD construction ERP standards: grouped sidebar (without public website clutter; discreet `Live Site ↗` top-bar utility), all 4 verticals (Building Construction 8 Work Heads, Design 7 scopes, Piling Transport/Machine/Labor, Interior), Shariatpur/Madaripur/Warehouse branches, 12 views, 11 working preview CRUD forms (master-detail Purchases/Sales, cascading 2-level categories, strict Office XOR Project, 1:1 Salary↔OfficeExpense sync, atomic stock guards), column sorting, multi-filters, CSV export, Printable A4 BDT Money Receipt, Light/Dark mode, and misspelling-tolerant fuzzy search (`Ctrl+K` + all list filters)
- [x] Build dedicated Website CMS & SEO/GEO preview (`design-preview/cms-dashboard.html` + `cms-app.js`): Overview & Analytics (CWV + inline SVG trend), Portfolio Projects & Journal CRUD with live per-item SEO/SERP preview, Services & BDT Estimator Rates, Client Inquiries inbox, SEO/GEO/Canonical/`llms.txt`/`robots.txt` manager, and Site Security Settings
- [x] Add whole-project security standards (Section 6) to `AGENTS.md`
- [x] Validate preview scripts, asset links, and modern web guidance compliance (native `<dialog>`, scroll-driven parallax + fallback, system-aware color-scheme toggle)
- [ ] User visual sign-off on SDDL design preview (adjust tokens/layout if requested before Phase 2)

## Phase 2 — Next.js Full-Stack, PostgreSQL & RBAC Scaffold (Next Up)
- [ ] Initialize Next.js App Router + TypeScript strict + Tailwind v4 + shadcn/ui + `decimal.js` + Zod + Vitest
- [ ] Set up Drizzle ORM + Neon PostgreSQL schema & initial migration
- [ ] Set up Better Auth + dynamic Roles & Permissions (`roles`, `role_permissions`), Admin User Management, Self-Service Profile (avatar, phone, password, sessions), Settings Console, and `audit_logs`
- [ ] Configure `.env.example`, seed scripts, and GitHub Actions CI

## Phase 3 — Core ERP: Projects, Setup & Parties
- [ ] Build Setup Hub (all 9 master data lists + Company Letterhead Settings)
- [ ] Build Projects CRUD (`direct` vs. `project`, auto `PR-0000001` codes)
- [ ] Build Suppliers & Customers directories

## Phase 4 — Purchases, Weighted-Avg Stock & Integrated Sales
- [ ] Build Purchases master-detail (`PUR-YYYY-MM-XXXXXX`) + Supplier Payments + signed private attachments
- [ ] Implement transactional Weighted-Average Stock engine + purchase `delete_blocker`
- [ ] Build Sales master-detail + inline Sale Payments + `tracks_stock` enforcement

## Phase 5 — Project/Office Expenses & HR Daily-Prorated Payroll
- [ ] Build Project Expenses (dynamic 2-level leaf-category enforcement) & Office Expenses (salary-lock protection)
- [ ] Build HR Employees (Office XOR Project), Salary Revisions, Absences, Adjustments, Salary Payments (1:1 `OfficeExpense` sync)
- [ ] Build `decimal.js` Daily-Prorated Payroll Engine + `payroll_monthly_snapshots` + Vitest suite

## Phase 6 — Financial Dashboards & Printable A4 Receipt
- [ ] Build SQL-aggregated Company Overview Dashboard & Project Detail P&L Dashboard
- [ ] Build Printable A4 Money Receipt with Bangladesh Lakh/Crore Taka-in-words & persisted letterhead margins

## Phase 7 — Public SDDL Website & CMS
- [ ] Port approved `public-site.html` into Next.js SSR/ISR routes with optimized media/video
- [ ] Build `/cms/*` Website Management console (`website_editor` / `super_admin`)

## Phase 8 — QA, Security Hardening & Free-Tier Launch
- [ ] Playwright E2E tests + RBAC security tests + Lighthouse audit
- [ ] Production deployment on Vercel Hobby + Neon + Cloudinary/R2
