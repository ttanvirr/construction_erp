# SDDL — Domain Specification & Business Invariants

This document codifies every domain formula preserved from the legacy `NinadAshfaque/construction_erp` repository alongside the explicit bug fixes introduced in the rebuild.

---

## 1. Accounting & Cashflow Formulas

All currency calculations use `decimal.js` (ROUND_HALF_UP to 2 decimal places) backed by PostgreSQL `NUMERIC(14,2)`.

### Project-Level Metrics
- **`projectCost(project, range?)`** =
  `SUM(project_expenses.amount)`
  `+ SUM(purchase_items.amount WHERE purchase.project_id = project.id)`
  `+ SUM(salary_payments.amount WHERE salary_payment.project_id = project.id)`
- **`projectReceived(project, range?)`** = `SUM(project_payments.amount)`
- **`projectDue(project)`** (all-time) = `MAX(0, project.budget - projectReceived(project, allTime))`
- **`profitSoFar(project)`** = `projectReceived(project) - projectCost(project)`
- **`profitWhenFullyPaid(project)`** = `project.budget - projectCost(project)`

### Company-Level Cashflow Summary (Range & Optional Project Filter)
- **`receivedFromClients`** = `SUM(project_payments.amount)`
- **`receivedFromSales`** *(New Fix — integrated from legacy Sales module)* = `SUM(sale_payments.amount)`
- **`totalInflow`** = `receivedFromClients + receivedFromSales`
- **`projectExpenses`** = `SUM(project_expenses.amount)`
- **`supplierPayments`** = `SUM(supplier_payments.amount)`
- **`officeExpensesAndSalaries`** = `SUM(office_expenses.amount)`
- **`totalPaidOut`** = `projectExpenses + supplierPayments + officeExpensesAndSalaries`
- **`netCash`** = `totalInflow - totalPaidOut`

> **Anti-Double-Counting Invariant:** Every `salary_payments` entry atomically creates/updates a 1:1 `office_expenses` row under category `"Salary"` (and `employee.office_id` if office-assigned). Therefore, company-wide `office_expenses` already accounts for ALL salaries (both office and project staff). Project-level cost pulls `salary_payments` snapshotted to that project without ever double-counting at company level. Direct editing or deleting of a salary-linked `office_expenses` row is strictly forbidden.

---

## 2. Project Kinds & 2-Level Expense Category Rules

- Every `project` has `kind`:
  - `direct` — Direct / lump-sum or turnkey work.
  - `project` — Project-wise detailed construction site.
- `expense_categories` supports up to **2 levels** (`parent_id` nullable; a child cannot have children).
- A child category ALWAYS inherits `kind` from its parent.
- Validation rule (`validateExpenseCategory(project, category)`):
  1. `category.kind` MUST equal `project.kind`.
  2. If `project.kind === "project"` and `category` has child categories, it CANNOT be selected directly — the user must pick a leaf sub-category.
  3. **Rebuild Fix:** UI dropdowns dynamically filter eligible categories when a project is chosen, AND server-side Zod/service validation enforces the same rule.

---

## 3. Purchases, Sales & Weighted-Average Stock

- **Auto Invoice Number:** `PUR-YYYY-MM-XXXXXX` (derived from date + monotonic sequence).
- **Project vs. General Stock:** A `purchase` with `project_id = NULL` goes into general company stock; a `purchase` with `project_id` charges that project's cost while still adding purchased quantity to material ledger history.
- **Weighted-Average Stock Ledger (per Material):**
  - `purchasedQty = SUM(purchase_items.qty)`
  - `soldQty = SUM(sale_items.qty)`
  - `onHandQty = purchasedQty - soldQty`
  - `weightedAvgRate = SUM(purchase_items.amount) / purchasedQty` (0 if `purchasedQty == 0`)
  - `stockValue = onHandQty * weightedAvgRate`
- **Legacy Bugs Fixed in Rebuild:**
  1. **Enforce `SaleCategory.tracks_stock`:** When a `sale` uses a category with `tracks_stock = true`, every `sale_item` must select an existing `material` and `qty <= availableOnHandQty` inside a serializable/locked transaction (blocking negative stock instead of only flashing a warning).
  2. **Enforce Purchase `delete_blocker`:** Before deleting or reducing item quantities on a `purchase`, verify that `newPurchasedQty >= soldQty` for every affected material inside the transaction; block with a clear explanation if violated.
  3. **Expose Customers & Sales:** Add both to ERP sidebar, Setup (`Sale Categories`), and Company Cashflow KPIs.

---

## 4. HR & Daily-Prorated Payroll Engine

- **Assignment XOR:** Every employee MUST belong to EITHER an `office` OR a `project` (never both, never neither).
- **Effective Daily Salary Rate:**
  - For any calendar date `d` between `joining_date` and `min(leaving_date ?? asOf, asOf)`:
  - `monthlySalary(d)` = most recent `salary_revisions.monthly_salary` where `effective_from <= d`, falling back to `employee.monthly_salary`.
  - `dailyRate(d) = monthlySalary(d) / daysInMonth(d.year, d.month)`.
- **Monthly Accrual Breakdown:**
  - **Earned:** Sum of `dailyRate(d)` across active employed days in the month (handles mid-month joining, mid-month leaving, and mid-month salary revisions cleanly).
  - **Unpaid Absence Deduction:** For each `absence` with `is_unpaid = true`, split multi-day spans across month boundaries; deduct `0.5 * dailyRate(d)` for `half_day` or `dailyRate(d)` per absent day. Overlapping absences for the same employee are rejected.
  - **Adjustments:**
    - `kind = "amount"`: fixed BDT `amount`.
    - `kind = "days"`: `days * dailyRate(adjustment.date)`.
    - Applied as deduction if `adjustment_type.is_deduction = true`, else bonus.
  - **Payments:** Regular salary (`is_advance = false`) and advances (`is_advance = true`).
  - **Running Payable / Net Balance:**
    `netBalance = (totalEarned - totalUnpaidAbsence - totalDeductions + totalBonuses) - (totalSalaryPaid + totalAdvances)`
    - Positive = **Payable to Employee**
    - Negative = **Advance Held by Employee**
- **Performance Fix:** Persist monthly snapshots in `payroll_monthly_snapshots` and recompute only from the earliest mutated month onward whenever a revision, absence, adjustment, or payment changes.

---

## 5. Bangladesh Money Receipt & Public Cost Estimator

### Printable A4 Money Receipt
- Triggered from any `project_payments` record.
- Displays: SDDL company letterhead (with DB-persisted top/bottom margin in mm for pre-printed stationery OR full digital letterhead toggle), Receipt No., Date, Project Code & Name, Payment Type (`Advance`, `Running`, `Final`, `Other`), Payment Method, Current Payment Amount (`৳`), **Amount in Bangladesh Taka Words** (using South Asian **Thousand / Lakh / Crore** grouping, e.g., *"Taka Twelve Lakh Fifty Thousand Only"*), **Cumulative Received up to This Payment** (matching payments with `date < this.date` or `(date == this.date && id <= this.id)`), Remaining Balance against Budget, and Signatory Name + Designation.

### Public BDT Construction Cost Estimator
- Interactive calculation: `estimatedTotalBDT = areaSqFt × floors × selectedTierRatePerSqFt`.
- Displays transparent itemized range breakdown (Foundation/Structure, Brick & Finishes, MEP/Sanitary) plus direct CTA to submit an inquiry pre-filled with the estimate parameters.
