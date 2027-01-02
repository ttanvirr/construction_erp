# SDDL — Persistent Memory & Architecture Decision Log

This file preserves settled decisions, lessons learned from the legacy codebase, and handoff notes across separate agent conversations.

---

## Active Architecture Decision Records (ADRs)

### ADR-001: Full-Stack Next.js App Router + Decoupled `src/server/` Layer
- **Date:** 2026-12-31
- **Status:** Accepted by User
- **Decision:** Build SDDL as a single Next.js Full-Stack TypeScript repository (App Router + Drizzle ORM + Neon PostgreSQL + Better Auth) with pure domain logic isolated inside `src/server/services/` and DB queries in `src/server/repositories/`.
- **Rationale:** Gives 100% free-tier development hosting (Vercel Hobby + Neon Free) with zero sleeping-container cold starts (unlike separate Render Django/Node free tiers), end-to-end TypeScript/Zod safety, SSR/ISR for the public construction site, and clean future extraction if a separate mobile API is ever needed.

### ADR-002: Brand Identity ("Sahil Design & Development Limited — SDDL") & Refined Visual System
- **Date:** 2026-12-31 (Updated after reference crawl & user review)
- **Status:** Accepted by User
- **Decision:** Full business name is **Sahil Design & Development Limited (SDDL)**. Adopt the dark/light architectural surfaces from the legacy live site (`#0A1F1B` deep forest, `#05120F` near-black emerald, `#F7F5EF` warm alabaster, `#FFFFFF` gallery white) with **ZERO golden gradients**, paired with `Bricolage Grotesque` + `Manrope` (and `IBM Plex Mono` strictly for ERP figures). Strictly ban AI-template tells including numbered monospace section kickers (`01 · ...`), fake telemetry plates, and decorative code stamps. Use **narrow outer margins**, **big kinetic typography & card parallax**, **butter-smooth scrolling**, and **continuous scroll-interpolated dark ↔ light background color transitions** between sections. Carry over Bangladesh-specific scope (`katha / decimal / sft` & `Tk lakh / Crore` estimator + 5 turnkey design-build services) learned from `bornahomesolution.com` while rejecting its cluttered aesthetic.
- **Rationale:** Directly aligned with user feedback and real-world benchmark crawls of `construction-erp-ohg9.onrender.com`, `bornahomesolution.com`, `olsonkundig.com`, `snohetta.com`, and `fosterandpartners.com`.

### ADR-003: Zero Floating-Point Financial & Payroll Math
- **Date:** 2026-12-31
- **Status:** Adopted
- **Decision:** All monetary (`NUMERIC(14,2)`) and stock quantity (`NUMERIC(12,3)`) computations in TypeScript MUST use `decimal.js`, backed by comprehensive Vitest unit tests.
- **Rationale:** Replaces Python's native `Decimal` from the legacy Django repo while preventing IEEE-754 floating-point drift in BDT accounting and daily payroll proration.

### ADR-004: Legacy Technical Debt Explicitly Resolved in Rebuild
- **Date:** 2026-12-31
- **Source:** Audit of `NinadAshfaque/construction_erp` (`main` branch, 17 commits).
- **Key Fixes Locked In:**
  1. Integrate `Customers`, `Sales`, and `SaleCategories` into ERP nav, Setup, and Company Cashflow KPIs (previously unlinked and excluded from `core/services.py`).
  2. Enforce `SaleCategory.tracks_stock` and purchase `delete_blocker` atomically in DB transactions.
  3. Replace flat `@login_required` with 6-role RBAC + `audit_logs` + `created_by`/`updated_by`.
  4. Replace N+1 loops (`project_overview` and `Employee.balance`) with SQL aggregations and `payroll_monthly_snapshots`.
  5. Persist company letterhead margins/logo in `company_settings` (replacing `localStorage`).
  6. Remove Tailwind CDN in production; enforce strict `.gitignore` and automated tests.

### ADR-005: HTML Design Preview Before Next.js Scaffolding
- **Date:** 2026-12-31
- **Status:** Accepted by User
- **Decision:** Build standalone interactive HTML/CSS/JS previews (`design-preview/public-site.html` and `design-preview/erp-dashboard.html`) first so visual direction, parallax 3D feel, and lightweight dashboard density are approved before Phase 2 scaffolding.

### ADR-006: Mandatory SEO, GEO, Accessibility & Performance Guardrails
- **Date:** 2026-12-31
- **Status:** Accepted by User
- **Decision:** Codified SEO (`generateMetadata`, `sitemap.xml`, `robots.txt` blocking `/erp/*` & `/cms/*`), GEO (JSON-LD `HomeAndConstructionBusiness`/`CreativeWork`/`Article`, factual citation-ready copy, `/llms.txt`), WCAG 2.2 AA+ accessibility, and Core Web Vitals targets (Lighthouse Perf ≥ 90, A11y/SEO/BP ≥ 95) directly in `AGENTS.md`. Also locked the calmer public-site tonal cadence: Dark opening (`#0A1F1B` → `#05120F`) → Light editorial core (`#F7F5EF` → `#FFFFFF` [Services + Estimator] → `#F7F5EF`) → Dark closing (`#05120F`), with dedicated `/projects`, `/journal`, and `/contact` pages alongside homepage sections.

### ADR-007: Client Handwritten Domain Alignment, ERP Navigation Standard & Fuzzy Search
- **Date:** 2026-12-31
- **Status:** Accepted
- **Decision:**
  1. Seed SDDL's real branches (`Shariatpur Office`, `Madaripur Office`, `Warehouse`) and 4 verticals (**Building Construction** with 8 work heads & 9 civil material types + labor/mistri, **Design** with 7 deliverables, **Piling** with Transport/Machine/Labor margin tracking, **Interior**).
  2. Do NOT place Public Website Preview in the primary ERP accounting sidebar (non-standard); expose a discreet `Live Site ↗` utility button in the top bar / account menu and keep Website CMS as a separate role-gated workspace (`/cms`).
  3. Standardize payment methods (`Cash`, `Bank (BEFTN/RTGS)`, `Cheque`, `bKash`, `Nagad`), expose HR `Absences` and `Deductions & Bonuses` cleanly, and require **misspelling-tolerant fuzzy search** across all ERP tables and `Ctrl+K` (backed by Postgres `pg_trgm` trigram similarity in Phase 2+ and Damerau-Levenshtein + BD construction aliases in Phase 1 preview).

### ADR-008: Custom Roles/Permissions, ERP Settings Console & Self-Service Profile Policy
- **Date:** 2026-12-31
- **Status:** Accepted
- **Decision:** Support Admin-driven User creation, built-in + custom Roles with granular `module × action` permissions, a full Settings Console (Company/BIN-TIN, Receipt Letterhead & Prefixes, Financial/Stock Controls, Security Policies), and a My Profile page for every authenticated user. Follow ERP security standards: users self-manage avatar, display name, password, sessions, preferences, and phone (with audit trail), while login email, role, and account status remain Admin-controlled (with a "Request Email Change" flow for non-admins).

### ADR-009: Dedicated Website CMS & SEO/GEO Console + Whole-Project Security Posture
- **Date:** 2026-12-31
- **Status:** Accepted
- **Decision:** Keep Website Management (`/cms`) as a clean, role-gated (`super_admin` / `website_editor`) console separate from Accounting ERP (`/erp`), featuring Overview & Analytics (Core Web Vitals + traffic/inquiry trends), Portfolio Projects + CAD drawings, Field Journal, Services & Bangladesh Estimator Rates, Client Inquiries inbox, full SEO/GEO manager (per-page title/meta/canonical + live SERP preview, JSON-LD, `/llms.txt`, `robots.txt`), and Site Security controls. Codified whole-project security standards (Zod validation, XSS sanitization, RBAC guards, magic-byte upload checks, rate limiting, CSP/HSTS headers, `noindex` isolation) in Section 6 of `AGENTS.md`. Do NOT expose ERP login links on the public website (`public-site.html`); staff access `/erp` and `/cms` via direct bookmarked URLs.

### ADR-010: Full CRUD Parity, Safe Delete Guards, Filtering, Sorting & Pagination Across ERP and CMS
- **Date:** 2026-12-31
- **Status:** Accepted
- **Decision:** Every operational table in both ERP and CMS must provide full Create/Edit/Delete parity (where domain rules permit), safe native `<dialog closedby="any">` delete confirmations with `autofocus` on Cancel, relational/stock/HR-sync protection guards (blocking unsafe deletes with actionable reasons rather than corrupting ledgers), live RBAC button + handler enforcement, multi-faceted filtering, column sorting, and consistent pagination (`5 / 10 / 25` rows per page).

### ADR-011: Normalized Project Client (`client_id`) & Bi-Directional Name/Phone Autocomplete + Hybrid Authorized In-Charge
- **Date:** 2027-01-02
- **Status:** Accepted
- **Decision:**
  1. **Project Clients (`projects.client_id → customers.id`):** Eliminate free-text duplicate client data. Every project links to the unified Clients & Customers directory via a searchable Name/Phone combobox with auto-filled phone, reverse phone lookup, inline auto-create for brand-new clients, and duplicate-phone blocking.
  2. **Authorized In-Charge (`projects.authorized_employee_id → employees.id` nullable + snapshot fields):** Search SDDL HR `employees` (plus previously recorded external representatives) by Name or Phone and auto-fill the phone number. Never silently accept an unmatched typo as an external rep — require explicit opt-in (`+ Use as External Representative`) so accidental typos like `engr arigg` are caught while genuine outside representatives can still be recorded without polluting HR payroll.

### ADR-012: First-Class `Clients` & `Suppliers` Navigation Split + Optional Material Sales Feature Toggle
- **Date:** 2027-01-02
- **Status:** Accepted (Preview Implemented — Awaiting Final Hard-Remove vs Toggle Confirmation)
- **Decision:** Elevate `Clients` (with dedicated `Client Detail` 360° ledger view) directly under **Core** alongside `Projects` and `Client Payments`, and place `Suppliers` under **Procurement & Stock**. Gate `Material Sales` behind a Company Settings feature toggle (`enableMaterialSales`, defaulted **OFF** for pure Developer/Construction mode) so SDDL sees zero retail-sales clutter unless explicitly enabled later for surplus/trading sales.

### ADR-013: Per-Line Material Expense Category Mapping on Site Purchases (Eliminating Header Category Mismatch)
- **Date:** 2027-01-02
- **Status:** Accepted
- **Decision:** Move `expense_category_id` from the `purchases` invoice header down to `purchase_items`, with each `material` carrying a `default_expense_category_id` (e.g., `Cement (Shah 50kg)` → `Civil Work → Cement`, `Rod (BSRM 16mm)` → `Civil Work → Rod`). When purchasing for **Central Warehouse Stock** (`project_id IS NULL`), hide expense categories completely (inventory asset). When purchasing directly for a **Project**, each line item auto-selects its material's Work Head → Sub-Category so multi-material challans split accurately in the Project Expenditure Ledger.

---

## Session Handoff Log

### Session 1 (2026-12-31)
- Audited private legacy repository `NinadAshfaque/construction_erp` ("Site Ledger").
- Confirmed stack (Next.js Full-Stack + PostgreSQL + Free Tier), brand (**SDDL**), anti-AI visual directive, and initialized fresh Git repository on `main` inside `c:\Users\Backspace\Desktop\Tanvir-Workspace\construction_erp`.
- Completed **Phase 0**: created `.gitignore`, `AGENTS.md`, and `docs/{PLAN,ARCHITECTURE,DOMAIN_SPEC,DESIGN_SYSTEM,MEMORY,TASKS}.md`.
- Completed **Phase 1**: generated 5 ArchDaily-style architectural photos & CAD elevation drawing under `design-preview/assets/` and built `design-preview/{tokens.css,index.html,public-site.html,erp-dashboard.html}`.
- Crawled `construction-erp-ohg9.onrender.com`, `bornahomesolution.com`, `olsonkundig.com`, `snohetta.com`, and `fosterandpartners.com`, then rebuilt `design-preview/public-site.html` for **Sahil Design & Development Limited (SDDL)** using `#0A1F1B` / `#05120F` / `#F7F5EF` / `#FFFFFF` (zero golden gradients, zero `01 ·` AI kickers), narrow side margins, big masked typography reveals, butter-smooth scroll, continuous scroll-interpolated dark ↔ light color morphing, asymmetric parallax cards, 5 turnkey services, and a `Katha / Decimal / Sq Ft` Bangladesh estimator.
- Decoded client's two handwritten SDDL ledger sheets (`Shariatpur Office`, `Madaripur Office`, `Warehouse`; 4 revenue verticals: Building Construction with 8 Work Heads + 9 Civil Materials & Labor/Mistri, Design with 7 scopes, Piling with Transport/Machine/Labor net margin, Interior) and audited the live draft ERP at `construction-erp-ohg9.onrender.com/erp/`.
- Rebuilt `design-preview/erp-dashboard.html` + `design-preview/erp-app.js` and `design-preview/cms-dashboard.html` + `design-preview/cms-app.js` with full CRUD parity (Edit + Safe Delete + Relational/Stock/1:1 HR Sync Guards), live RBAC permission enforcement, multi-filters + date ranges, column sorting, `5 / 10 / 25` pagination across every table and audit log, CSV exports, and misspelling-tolerant fuzzy search (15/15 passing). Removed the `ERP Login` header/footer links from `design-preview/public-site.html`.
- Verified all JS files (`node --check`), all 6 HTML previews (`verify_preview.js`), and all 15 fuzzy search cases (`test_fuzzy.js`) with zero errors.
- **Next Recommended Action:** Wait for user sign-off on all 3 previews (`index.html` → Public Site, ERP Workspace, Website CMS); once approved, commit Phase 0 & 1 and start **Phase 2** (scaffold Next.js App Router + Tailwind v4 + Drizzle ORM + Neon PostgreSQL + Better Auth RBAC + Security Headers + Vitest).
