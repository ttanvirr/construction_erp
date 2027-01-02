# SDDL — System Architecture Blueprint

## 1. High-Level Topology (100% Free-Tier Dev Stack)

```
Browser (Public Visitors & ERP Staff)
   │
   ▼
Vercel Hobby (Next.js App Router — SSR/ISR + Server Actions + Route Handlers)
   ├── src/app/(public)/*       → SDDL Architectural Website (Parallax + Video 3D Vibe)
   ├── src/app/(erp)/erp/*      → Lightweight ERP Dashboards & Ledgers
   ├── src/app/(cms)/cms/*      → Website CMS (Site Settings, Projects, Journal, Inquiries)
   └── src/server/*             → Decoupled Domain Services, Repositories & Auth Guards
         ├── PostgreSQL (Neon Free Tier — Pooled via Drizzle ORM)
         ├── Better Auth (Session + RBAC tables inside PostgreSQL)
         ├── Cloudinary Free / Cloudflare R2 (Signed ERP Receipts + Public Portfolio Media)
         └── Resend Free (Transactional Emails for Inquiries / User Invites)
```

---

## 2. Target Repository Structure (Phase 2+)

```text
construction_erp/
├── AGENTS.md
├── docs/
│   ├── PLAN.md
│   ├── ARCHITECTURE.md
│   ├── DOMAIN_SPEC.md
│   ├── DESIGN_SYSTEM.md
│   ├── MEMORY.md
│   └── TASKS.md
├── design-preview/                 # Phase 1 standalone HTML/CSS/JS preview
│   ├── assets/                     # Bespoke architectural photography & elevation drawings
│   ├── public-site.html
│   └── erp-dashboard.html
├── src/
│   ├── app/
│   │   ├── (public)/               # /, /projects, /projects/[slug], /journal, /estimate, /contact
│   │   ├── (auth)/                 # /login, /forgot-password
│   │   ├── (erp)/erp/              # /erp, /projects, /client-payments, /purchases, /stock, /sales, /customers, /suppliers, /expenses, /office, /hr, /setup
│   │   ├── (cms)/cms/              # /cms overview, site-settings, services, projects, posts, rates, inquiries
│   │   └── api/                    # Better Auth handler, signed upload/download routes, PDF/CSV export routes
│   ├── components/
│   │   ├── ui/                     # Customized shadcn/ui primitives (SDDL tokens)
│   │   ├── public/                 # Parallax hero, blueprint slider, 3D tilt cards, BDT estimator
│   │   └── erp/                    # Lightweight tables, KPI cards, receipt modal, command palette
│   ├── lib/
│   │   ├── money.ts                # decimal.js wrappers + BDT South Asian formatter
│   │   ├── taka-words.ts           # Bangladesh Lakh/Crore words converter
│   │   ├── dates.ts                # Asia/Dhaka date utilities
│   │   └── validators/             # Shared Zod schemas (client + server)
│   └── server/
│       ├── auth/                   # Better Auth config + RBAC permissions + requirePermission()
│       ├── db/                     # Drizzle client + modular schema files + migrations + seeds
│       ├── repositories/           # Typed SQL / Drizzle query modules (no N+1)
│       ├── services/               # Pure business logic: accounting, stock, payroll, receipts, audit
│       ├── storage/                # Signed Cloudinary / R2 adapter (private ERP vs. public media)
│       └── actions/                # Thin Next.js Server Actions calling auth → Zod → service
└── tests/
    ├── unit/                       # Vitest: accounting, payroll proration, stock, taka-words
    ├── integration/                # Service + Postgres transaction tests
    └── e2e/                        # Playwright critical path tests
```

---

## 3. PostgreSQL Schema Overview (Drizzle ORM)

All tables use `uuid` (or `bigint` identity where sequential display codes are derived, e.g., `PR-0000001`, `PUR-YYYY-MM-XXXXXX`), `timestamptz` (`created_at`, `updated_at`), and user attribution (`created_by`, `updated_by`). Financial amounts are strictly `NUMERIC(14,2)`; material quantities are `NUMERIC(12,3)`.

### Auth, RBAC, Settings & Audit
- `users`, `sessions`, `accounts`, `verifications` (Better Auth managed + `role_id` FK, `phone`, `avatar_url`, `assigned_office_id`, `assigned_project_id`, `is_active`, `preferences_json`)
- `roles` (`id`, `slug` unique, `name`, `description`, `is_system` boolean — supports built-in 6 roles plus Admin-created custom roles)
- `role_permissions` (`role_id`, `module`, `can_view`, `can_create`, `can_edit`, `can_delete`, `can_approve`, `can_export`)
- `audit_logs` (`id`, `actor_id`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json`, `created_at`)
- `company_settings` (`company_name`, `short_name`, `bin_tin`, `trade_license`, `address`, `phone`, `email`, `logo_url`, `fiscal_year_start_month`, `receipt_margin_top_mm`, `receipt_margin_bottom_mm`, `receipt_prefix`, `invoice_prefix`, `project_prefix`, `show_letterhead_on_print`, `low_stock_threshold`, `allow_self_phone_edit`, `allow_self_avatar`, `require_admin_email_change`, `session_timeout_hours`, `currency_code`)

### Core & Parties
- `project_categories`, `party_categories`, `signatories`
- `suppliers`, `customers` (unified Clients & Material Customers directory with `party_category_id`, unique normalized `phone`, email, address — single source of truth preventing duplicate client entries)
- `projects` (`code` unique `PR-0000001`, `name`, `client_id` FK → `customers.id` NOT NULL, `kind` enum `direct | project`, `category_id`, `authorized_employee_id` nullable FK → `employees.id`, `authorized_person`, `authorized_phone`, `location`, `start_date`, `end_date`, `budget`, `is_active`, `notes`)
- `project_payments` (`project_id`, `date`, `amount`, `payment_type` enum `advance | running | final | other`, `signatory_id`, `method`, `note`, `attachment_key`)

### Purchases, Inventory & Sales
- `materials` (`name` unique, `unit`, `default_expense_category_id` nullable FK → `expense_categories.id`, `is_active`)
- `purchases` (`invoice_no` unique `PUR-YYYY-MM-XXXXXX`, `project_id` nullable, `supplier_id`, `date`, `notes`, `attachment_key`)
- `purchase_items` (`purchase_id`, `material_id`, `expense_category_id` nullable FK → `expense_categories.id` auto-populated from `material.default_expense_category_id` when `project_id IS NOT NULL`, `description`, `qty`, `rate`, `amount`)
- `supplier_payments` (`supplier_id`, `purchase_id` nullable, `date`, `amount`, `method`, `notes`, `attachment_key`)
- `sale_categories` (`name` unique, `tracks_stock` boolean, `is_active`)
- `sales` (`customer_id`, `project_id` nullable, `category_id` nullable, `date`, `reference`, `discount`, `notes`)
- `sale_items` (`sale_id`, `material_id` nullable, `description`, `qty`, `rate`, `amount`)
- `sale_payments` (`sale_id`, `date`, `amount`, `method`, `notes`)

### Expenses & HR Payroll
- `expense_categories` (`name`, `parent_id` self-FK max depth 2, `kind` enum `direct | project`, `is_active`, unique `(parent_id, name)`)
- `project_expenses` (`project_id`, `category_id`, `date`, `description`, `amount`, `paid_to`, `notes`, `attachment_key`)
- `offices` (`name` unique, `is_active`)
- `office_expense_categories` (`name` unique, `is_active`)
- `office_expenses` (`category_id`, `office_id`, `date`, `description`, `amount`, `notes`, `attachment_key`)
- `employees` (`name`, `office_id` nullable, `project_id` nullable, `designation`, `phone`, `joining_date`, `leaving_date`, `monthly_salary`, `is_active`, `notes`, `CHECK ((office_id IS NOT NULL) <> (project_id IS NOT NULL))`)
- `salary_revisions` (`employee_id`, `effective_from`, `revision_type`, `prev_designation`, `new_designation`, `prev_salary`, `monthly_salary`, `reason`, unique `(employee_id, effective_from)`)
- `adjustment_types` (`name` unique, `is_deduction` boolean, `is_active`)
- `absences` (`employee_id`, `date`, `end_date` nullable, `half_day` boolean, `days` `NUMERIC(4,1)`, `is_unpaid` boolean, `reason`)
- `adjustments` (`employee_id`, `adjustment_type_id`, `date`, `kind` enum `amount | percent | days`, `basis_value` `NUMERIC(14,2)`, `computed_amount` `NUMERIC(14,2)` snapshotted at save time, `note`)
- `salary_payments` (`employee_id`, `date`, `amount`, `is_advance` boolean, `method`, `note`, `attachment_key`, `project_id` snapshotted, `office_expense_id` unique FK `ON DELETE RESTRICT`)
- `payroll_monthly_snapshots` (cached/materialized monthly rollups per employee to eliminate O(days) list recomputation; invalidated automatically on revision/absence/adjustment/payment mutation)

### Website CMS
- `site_settings`, `services`, `portfolio_projects` (with `cover_url` + `drawing_url` + district/area/floors/scope), `journal_posts`, `estimate_rates`, `inquiries`.

---

## 4. RBAC Permissions Matrix & Self-Service Profile Policy

Built-in system roles below can be supplemented by Admin-created custom roles with granular module × action permissions (`view`, `create`, `edit`, `delete`, `approve/print`, `export`). `super_admin` permissions are immutable to prevent accidental lockout.

| Role | Overview & Reports | Projects & Expenses | Purchases, Stock & Sales | HR & Payroll | Users, Roles & Settings | Website CMS |
| --- | --- | --- | --- | --- | --- | --- |
| `super_admin` | Full | Full + Delete | Full + Delete | Full + Delete | Full (Create Users & Custom Roles) | Full |
| `accountant` | Full | Read + Payments/Expenses | Full (no hard delete closed) | Payroll Payments + Read | Categories Read | None |
| `project_manager` | Assigned / All Projects | Projects + Project Expenses | Purchases + Stock Read | Site Staff Absences | None | None |
| `hr_manager` | HR Summary | Projects Read | None | Full HR & Payroll | Offices/Adj Types | None |
| `website_editor` | None | None | None | None | None | Full |
| `viewer` | Read-Only | Read-Only | Read-Only | Read-Only | Read-Only | Read-Only |

### User Self-Service Profile Standard
- **User can edit directly:** Display name, avatar photo (validated image upload ≤ 2 MB, private/CDN), password (requires current password), active session revocation, and personal UI preferences (theme, density, landing view).
- **Phone number:** Editable by the user by default (configurable in Admin Security Settings) with every old → new change logged in `audit_logs`.
- **Login email:** Read-only for non-admin users by default (prevents unauthorized identity swaps / broken audit trails). Non-admins submit an in-app **Request Email Change** ticket or Admin updates it directly.
- **Role, branch/project scope, and account status:** Strictly Admin-only; displayed read-only on the user's profile.

---

## 5. Attachment & Media Security
- **Public Website Media** (portfolio photos, elevation drawings, hero video): served via public CDN with long-term immutable caching.
- **ERP Private Attachments** (vouchers, supplier bills, payment slips, receipts; max 10 MB; `pdf, jpg, jpeg, png, webp, doc, docx, xls, xlsx`): stored as private/authenticated objects; served exclusively through an RBAC-checked Next.js route (`/api/attachments/[id]`) that issues a short-lived signed URL (60s TTL).
