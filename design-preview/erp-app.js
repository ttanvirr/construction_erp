/* ============================================================================
   Sahil Design & Development Limited (SDDL) — Interactive ERP Preview Engine
   Features:
   - Client handwritten verticals: Construction (8 Work Heads), Design (7 Scopes),
     Piling (Transport/Machine/Labor), Interior + Shariatpur/Madaripur/Warehouse
   - Typo-tolerant Fuzzy Search (Damerau-Levenshtein + BD construction aliases)
   - Live Sorting, Multi-Filters, CSV Export, Working CRUD Forms, Atomic Guards,
     1:1 SalaryPayment <-> OfficeExpense Sync, Printable A4 BDT Money Receipt
   ============================================================================ */

(() => {
  'use strict';

  // ==================== 1. TYPO-TOLERANT FUZZY SEARCH ENGINE ====================
  const BD_ALIASES = {
    sylht: 'sylhet', sylet: 'sylhet', silhet: 'sylhet',
    bhiti: 'vite', vitay: 'vite', viti: 'vite', vhite: 'vite',
    pilling: 'piling', pyling: 'piling',
    shariyatpur: 'shariatpur', sariatpur: 'shariatpur', shariatpor: 'shariatpur',
    madaripor: 'madaripur', madripur: 'madaripur',
    mestion: 'labor', mistri: 'labor', mistiri: 'labor', labr: 'labor', labour: 'labor', lobor: 'labor',
    semnt: 'cement', ciment: 'cement', cment: 'cement',
    rebar: 'rod', sariya: 'rod', steel: 'rod',
    khoa: 'brick chips', koha: 'brick chips', chips: 'brick chips',
    guna: '22 no. guna', wire: '22 no. guna',
    inetrior: 'interior', interier: 'interior', interir: 'interior',
    electrcal: 'electrical', electrikal: 'electrical',
    pluming: 'plumbing', plambing: 'plumbing',
    carpnter: 'carpenter', carpentar: 'carpenter',
    miscellinious: 'miscellaneous', misc: 'miscellaneous',
    godown: 'warehouse', store: 'warehouse',
    bks: 'bkash', bikash: 'bkash', nogod: 'nagad',
    cheq: 'cheque', check: 'cheque',
    salry: 'salary', slary: 'salary', advnce: 'advance',
    suplier: 'supplier', custmer: 'customer'
  };

  function normalizeText(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9.\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Optimal String Alignment (Damerau-Levenshtein) handles transpositions (e.g. "inetrior", "salry")
  function damerauLevenshtein(a, b) {
    const la = a.length, lb = b.length;
    if (la === 0) return lb;
    if (lb === 0) return la;
    if (Math.abs(la - lb) > 3) return 4;
    const d = Array.from({ length: la + 1 }, () => new Array(lb + 1).fill(0));
    for (let i = 0; i <= la; i++) d[i][0] = i;
    for (let j = 0; j <= lb; j++) d[0][j] = j;
    for (let i = 1; i <= la; i++) {
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
      }
    }
    return d[la][lb];
  }

  function fuzzyScore(query, haystack) {
    const qNorm = normalizeText(query);
    if (!qNorm) return { matched: true, exact: true, score: 1 };
    const hNorm = normalizeText(haystack);
    if (hNorm.includes(qNorm)) return { matched: true, exact: true, score: 100 };

    // Apply Bangladesh construction spelling alias expansion
    const rawTokens = qNorm.split(' ');
    const expandedTokens = rawTokens.flatMap((tok) => (BD_ALIASES[tok] ? BD_ALIASES[tok].split(' ') : [tok]));
    const hayWords = hNorm.split(' ');

    let totalScore = 0;
    let usedFuzzy = false;

    for (const token of expandedTokens) {
      if (token.length === 0) continue;
      if (hNorm.includes(token)) {
        totalScore += 50;
        if (!rawTokens.includes(token)) usedFuzzy = true;
        continue;
      }
      // Best word edit distance (prefix-aware so typos like "arigg" match "arif")
      const maxDist = token.length <= 3 ? 0 : token.length <= 5 ? 1 : 2;
      let bestDist = 99;
      let effectiveMax = maxDist;
      for (const w of hayWords) {
        if (w.startsWith(token.slice(0, Math.max(2, token.length - 1))) && token.length >= 4) {
          bestDist = Math.min(bestDist, damerauLevenshtein(token, w.slice(0, Math.min(w.length, token.length + 1))));
        }
        const dist = damerauLevenshtein(token, w);
        if (token.length >= 5 && w.length >= 4 && token.slice(0, 3) === w.slice(0, 3) && dist <= 2) {
          bestDist = Math.min(bestDist, dist);
          effectiveMax = Math.max(effectiveMax, 2);
        } else {
          bestDist = Math.min(bestDist, dist);
        }
        if (bestDist === 0) break;
      }
      if (bestDist <= effectiveMax) {
        usedFuzzy = true;
        totalScore += (30 - bestDist * 10);
      } else {
        return { matched: false, exact: false, score: 0 };
      }
    }
    return { matched: true, exact: !usedFuzzy, score: totalScore };
  }

  // ==================== 2. FORMATTERS & BANGLADESH TAKA-IN-WORDS ====================
  const fmtBDT = (n) => {
    const sign = n < 0 ? '− ' : '';
    return `${sign}৳ ${Math.round(Math.abs(n)).toLocaleString('en-IN')}`;
  };

  const fmtQty = (n) => Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 });

  function takaInWords(amount) {
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
      'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const two = (n) => (n === 0 ? '' : n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? '-' + ones[n % 10] : ''));
    const n = Math.floor(Math.abs(amount || 0));
    if (n === 0) return 'Taka Zero Only';
    const parts = [];
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const hundred = Math.floor((n % 1000) / 100);
    const rem = n % 100;
    if (crore) parts.push(`${crore < 100 ? two(crore) : crore} Crore`);
    if (lakh) parts.push(`${two(lakh)} Lakh`);
    if (thousand) parts.push(`${two(thousand)} Thousand`);
    if (hundred) parts.push(`${ones[hundred]} Hundred`);
    if (rem) parts.push(two(rem));
    return `Taka ${parts.join(' ')} Only`;
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function downloadCSV(filename, headers, rows) {
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast(`Exported ${filename} (${rows.length} rows)`);
  }

  function showToast(msg, type = 'ok') {
    const host = document.getElementById('toastHost');
    const el = document.createElement('div');
    el.className = `toast ${type === 'err' ? 'err' : type === 'warn' ? 'warn' : ''}`;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  // ==================== 3. SDDL REAL-WORLD DATA STORE (FROM CLIENT HANDWRITTEN NOTES) ====================
  const PAYMENT_METHODS = ['Cash', 'Bank Transfer (BEFTN/RTGS)', 'Cheque', 'bKash', 'Nagad'];
  const OFFICES = ['Shariatpur Office', 'Madaripur Office', 'Warehouse'];
  const SIGNATORIES = [
    { name: 'Md. Sahil Rahman', designation: 'Managing Director, SDDL' },
    { name: 'Engr. Arif Hossain', designation: 'Director (Operations), SDDL' },
    { name: 'Farhana Yasmin', designation: 'Senior Accountant, SDDL' }
  ];

  // 2-Level Expense Categories strictly matching client's handwritten sheets
  const EXPENSE_TREE = {
    project: {
      'Civil Work': ['Rod', 'Cement', 'Stone', 'Brick Chips', 'Bricks', 'Sylhet Sand', 'Local Sand', 'Vite Sand', 'Miscellaneous (22 No. Guna)', 'Labor Payment'],
      'Electrical Work': ['Materials', 'Labor Payment'],
      'Plumbing Work': ['Materials', 'Labor Payment'],
      'Tiles Work': ['Materials', 'Labor Payment'],
      'Paint Work': ['Materials', 'Labor Payment'],
      'Carpenter': ['Wood & Hardware', 'Labor Payment'],
      'Thai + S.S.': ['Aluminum & Glass', 'S.S. Railing', 'Labor Payment'],
      'Grill Work': ['MS Angle & Rod', 'Labor Payment']
    },
    direct: {
      'Design Services': ['Structural Design', 'Architectural', 'Electrical', 'Plumbing', 'Approval Sheet Design', 'Cost Estimation', 'Approval Fee'],
      'Piling Work': ['Transportation', 'Machine', 'Labor Cost (Mistri)'],
      'Interior Work': ['Materials & Board', 'Lighting & Fixtures', 'Labor Payment']
    }
  };

  const OFFICE_EXP_CATEGORIES = ['Staff Salary', 'Office Rent', 'Food', 'Stationery', 'Utilities', 'Miscellaneous'];
  const SALE_CATEGORIES = [
    { id: 'sc1', name: 'Warehouse Material Sale', tracksStock: true },
    { id: 'sc2', name: 'Scrap / Salvage Sale', tracksStock: false }
  ];

  const state = {
    activeView: 'overview',
    selectedProjectId: 'PR-0000001',
    selectedClientId: 'CUS-04',
    selectedEmpId: 'EMP-01',
    currentUserId: 'USR-01',
    hrTab: 'employees',
    usersTab: 'users',
    selectedRoleId: 'role_accountant',
    setupTab: 'general',
    sort: {},
    page: {},
    pageSize: 5,
    filters: {
      overview: { period: 'all', vertical: 'all' },
      clients: { q: '', category: 'all' },
      suppliers: { q: '', category: 'all' },
      projects: { q: '', vertical: 'all', status: 'active' },
      pdRev: { q: '', type: 'all', method: 'all', from: '', to: '' },
      pdExp: { q: '', head: 'all', source: 'all', from: '', to: '', mode: 'itemized' },
      clientPayments: { q: '', clientId: 'all', projectId: 'all', type: 'all', method: 'all', from: '', to: '' },
      purchases: { q: '', projectId: 'all', supplierId: 'all', from: '', to: '' },
      stock: { q: '', showZero: false, lowOnly: false },
      supplierPayments: { q: '', supplierId: 'all', method: 'all', from: '', to: '' },
      sales: { q: '', customerId: 'all', status: 'all', from: '', to: '' },
      projectExpenses: { q: '', projectId: 'all', workHead: 'all', method: 'all', from: '', to: '' },
      officeExpenses: { q: '', office: 'all', category: 'all', from: '', to: '' },
      hr: { q: '', assign: 'all', payQ: '', payType: 'all', absQ: '', absUnpaid: 'all', adjQ: '', adjDir: 'all', revQ: '', revType: 'all' },
      users: { q: '', roleId: 'all', status: 'all' },
      audit: { q: '', action: 'all' }
    },

    settings: {
      companyName: 'Sahil Design & Development Limited',
      shortName: 'SDDL',
      binTin: 'BIN 004829104-0201 · TIN 481920411824',
      tradeLicense: 'TRAD/DSCC/041928/2026',
      address: 'Shariatpur Office · Madaripur Office · Dhaka, Bangladesh',
      phone: '+880 1711-004820',
      email: 'accounts@sddl.com.bd',
      timezone: 'Asia/Dhaka (UTC+6)',
      fiscalYearStart: 'July (Bangladesh FY)',
      defaultOffice: 'Shariatpur Office',
      receiptTopMm: 16,
      receiptBottomMm: 16,
      receiptPrefix: 'MR-2026-',
      invoicePrefix: 'PUR-2026-',
      projectPrefix: 'PR-',
      defaultSignatory: 'Md. Sahil Rahman',
      showDigitalLetterhead: true,
      enableMaterialSales: false,
      enforceTracksStock: true,
      enforceDeleteBlocker: true,
      lowStockThreshold: 200,
      allowSelfPhoneEdit: true,
      allowSelfAvatar: true,
      requireAdminEmailChange: true,
      sessionTimeoutHours: 8,
      density: 'comfortable'
    },

    permissionModules: [
      { key: 'overview', label: 'Overview & Financial Reports' },
      { key: 'projects', label: 'Projects & Client Receipts' },
      { key: 'procurement', label: 'Purchases, Stock & Suppliers' },
      { key: 'sales', label: 'Material Sales & Customers' },
      { key: 'expenses', label: 'Project, Labor & Office Expenses' },
      { key: 'hr', label: 'HR, Absences & Payroll' },
      { key: 'users', label: 'Users, Roles & Settings' },
      { key: 'cms', label: 'Public Website CMS' }
    ],

    roles: [
      {
        id: 'role_super_admin', name: 'Super Admin', slug: 'super_admin', system: true,
        desc: 'Full unrestricted access across accounting, HR, IAM, settings, and CMS.',
        perms: {
          overview: ['view', 'export'], projects: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
          procurement: ['view', 'create', 'edit', 'delete', 'export'], sales: ['view', 'create', 'edit', 'delete', 'export'],
          expenses: ['view', 'create', 'edit', 'delete', 'export'], hr: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
          users: ['view', 'create', 'edit', 'delete'], cms: ['view', 'create', 'edit', 'delete']
        }
      },
      {
        id: 'role_accountant', name: 'Accountant', slug: 'accountant', system: true,
        desc: 'Daily ledger operations: receipts, purchases, sales, expenses, and salary disbursements.',
        perms: {
          overview: ['view', 'export'], projects: ['view', 'create', 'edit', 'approve', 'export'],
          procurement: ['view', 'create', 'edit', 'export'], sales: ['view', 'create', 'edit', 'export'],
          expenses: ['view', 'create', 'edit', 'export'], hr: ['view', 'create', 'export'],
          users: [], cms: []
        }
      },
      {
        id: 'role_pm', name: 'Project Manager', slug: 'project_manager', system: true,
        desc: 'Site execution: project expenses, mistri labor, site purchases, and staff absences.',
        perms: {
          overview: ['view'], projects: ['view', 'create', 'edit'],
          procurement: ['view', 'create'], sales: ['view'],
          expenses: ['view', 'create', 'edit'], hr: ['view', 'create'],
          users: [], cms: []
        }
      },
      {
        id: 'role_hr', name: 'HR Manager', slug: 'hr_manager', system: true,
        desc: 'Staff records, salary revisions, absences, bonuses/deductions, and payroll.',
        perms: {
          overview: ['view'], projects: ['view'],
          procurement: [], sales: [],
          expenses: ['view'], hr: ['view', 'create', 'edit', 'approve', 'export'],
          users: [], cms: []
        }
      },
      {
        id: 'role_web', name: 'Website Editor', slug: 'website_editor', system: true,
        desc: 'Scoped exclusively to the public SDDL portfolio, journal, estimator rates, and inquiries.',
        perms: {
          overview: [], projects: [], procurement: [], sales: [], expenses: [], hr: [], users: [],
          cms: ['view', 'create', 'edit', 'delete']
        }
      },
      {
        id: 'role_viewer', name: 'Viewer (Read-Only)', slug: 'viewer', system: true,
        desc: 'Read-only auditor/partner visibility with zero write mutations.',
        perms: {
          overview: ['view', 'export'], projects: ['view'], procurement: ['view'], sales: ['view'],
          expenses: ['view'], hr: ['view'], users: [], cms: ['view']
        }
      }
    ],

    users: [
      { id: 'USR-01', name: 'Rony / Admin', email: 'rony@sddl.com.bd', phone: '+880 1711-004820', roleId: 'role_super_admin', scope: 'All Branches & Projects', avatarColor: '#0A1F1B', avatarData: '', active: true, lastSeen: 'Online now', landing: 'overview', sessions: ['Chrome on Windows · Dhaka, BD (Current)', 'Safari on iPhone · Shariatpur, BD'] },
      { id: 'USR-02', name: 'Farhana Yasmin', email: 'farhana@sddl.com.bd', phone: '+880 1715-612290', roleId: 'role_accountant', scope: 'Madaripur Office', avatarColor: '#176B47', avatarData: '', active: true, lastSeen: '12 mins ago', landing: 'client-payments', sessions: ['Edge on Windows · Madaripur, BD (Current)'] },
      { id: 'USR-03', name: 'Engr. Mahmudul Hasan', email: 'mahmudul@sddl.com.bd', phone: '+880 1712-442190', roleId: 'role_pm', scope: 'PR-0000001 · Shariatpur', avatarColor: '#244A5E', avatarData: '', active: true, lastSeen: '1 hr ago', landing: 'project-expenses', sessions: ['Chrome on Android · Shariatpur, BD (Current)'] },
      { id: 'USR-04', name: 'Ar. Nabila Karim', email: 'nabila@sddl.com.bd', phone: '+880 1714-552110', roleId: 'role_web', scope: 'Website CMS', avatarColor: '#6E4B2A', avatarData: '', active: true, lastSeen: 'Yesterday', landing: 'overview', sessions: ['Chrome on macOS · Dhaka, BD (Current)'] }
    ],

    projects: [
      { id: 'PR-0000001', name: 'Mr. X — 6-Story Residential Building', clientId: 'CUS-03', client: 'Mr. X', clientPhone: '+880 1711-223344', vertical: 'Building Construction', kind: 'project', location: 'Shariatpur Sadar', budget: 18500000, start: '2026-06-01', end: '2027-12-31', authorizedEmployeeId: 'EMP-02', authPerson: 'Engr. Mahmudul Hasan', authPhone: '+880 1712-442190', active: true },
      { id: 'PR-0000002', name: 'Rony — Architectural & Approval Design', clientId: 'CUS-04', client: 'Mr. Rony', clientPhone: '+880 1712-991044', vertical: 'Design', kind: 'direct', location: 'Madaripur Sadar', budget: 150000, start: '2026-11-01', end: '2027-01-15', authorizedEmployeeId: 'EMP-05', authPerson: 'Ar. Nabila Karim', authPhone: '+880 1714-552110', active: true },
      { id: 'PR-0000003', name: 'Rony — Cast-in-Situ Piling Contract', clientId: 'CUS-04', client: 'Mr. Rony', clientPhone: '+880 1712-991044', vertical: 'Piling', kind: 'direct', location: 'Shariatpur', budget: 600000, start: '2026-11-18', end: '2026-12-28', authorizedEmployeeId: 'EMP-02', authPerson: 'Engr. Mahmudul Hasan', authPhone: '+880 1712-442190', active: true },
      { id: 'PR-0000004', name: 'Haque Residence Turnkey Interior', clientId: 'CUS-05', client: 'Mr. Haque', clientPhone: '+880 1817-662011', vertical: 'Interior', kind: 'direct', location: 'Madaripur', budget: 1000000, start: '2026-10-10', end: '2027-02-20', authorizedEmployeeId: 'EMP-05', authPerson: 'Ar. Nabila Karim', authPhone: '+880 1714-552110', active: true },
      { id: 'PR-0000005', name: 'Dhanmondi 27 Terracotta Block', clientId: 'CUS-06', client: 'SDDL Joint Venture', clientPhone: '+880 1711-004820', vertical: 'Building Construction', kind: 'project', location: 'Dhanmondi, Dhaka', budget: 24000000, start: '2026-03-01', end: '2028-02-28', authorizedEmployeeId: 'EMP-01', authPerson: 'Engr. Arif Hossain', authPhone: '+880 1711-004820', active: true }
    ],

    clientPayments: [
      { id: 'MR-2026-001', projectId: 'PR-0000001', date: '2026-12-14', amount: 500000, type: 'Running', method: 'Bank Transfer (BEFTN/RTGS)', signatory: 'Md. Sahil Rahman', note: 'Civil work 2nd slab installment' },
      { id: 'MR-2026-002', projectId: 'PR-0000001', date: '2026-09-20', amount: 1500000, type: 'Advance', method: 'Cheque', signatory: 'Md. Sahil Rahman', note: 'Mobilization & foundation advance' },
      { id: 'MR-2026-003', projectId: 'PR-0000002', date: '2026-12-10', amount: 50000, type: 'Advance', method: 'bKash', signatory: 'Engr. Arif Hossain', note: 'Structural, architectural, electrical, plumbing & approval sheet' },
      { id: 'MR-2026-004', projectId: 'PR-0000003', date: '2026-12-18', amount: 600000, type: 'Final', method: 'Bank Transfer (BEFTN/RTGS)', signatory: 'Md. Sahil Rahman', note: 'Full piling work contract' },
      { id: 'MR-2026-005', projectId: 'PR-0000004', date: '2026-12-05', amount: 650000, type: 'Running', method: 'Cheque', signatory: 'Engr. Arif Hossain', note: 'Interior joinery & lighting stage' },
      { id: 'MR-2026-006', projectId: 'PR-0000005', date: '2026-12-22', amount: 4500000, type: 'Running', method: 'Bank Transfer (BEFTN/RTGS)', signatory: 'Md. Sahil Rahman', note: '5th floor casting bill' },
      { id: 'MR-2026-007', projectId: 'PR-0000005', date: '2026-08-12', amount: 6500000, type: 'Advance', method: 'Bank Transfer (BEFTN/RTGS)', signatory: 'Md. Sahil Rahman', note: 'Initial mobilization bill' }
    ],

    materials: [
      { id: 'M1', name: 'Rod (BSRM 16mm)', unit: 'kg', workHead: 'Civil Work', defaultCategory: 'Civil Work → Rod' },
      { id: 'M2', name: 'Cement (Shah 50kg)', unit: 'bag', workHead: 'Civil Work', defaultCategory: 'Civil Work → Cement' },
      { id: 'M3', name: 'Stone Chips (3/4")', unit: 'cft', workHead: 'Civil Work', defaultCategory: 'Civil Work → Stone' },
      { id: 'M4', name: 'Brick Chips (Khoa)', unit: 'cft', workHead: 'Civil Work', defaultCategory: 'Civil Work → Brick Chips' },
      { id: 'M5', name: 'Bricks (1st Class)', unit: 'pcs', workHead: 'Civil Work', defaultCategory: 'Civil Work → Bricks' },
      { id: 'M6', name: 'Sylhet Sand (FM 2.5)', unit: 'cft', workHead: 'Civil Work', defaultCategory: 'Civil Work → Sylhet Sand' },
      { id: 'M7', name: 'Local Sand', unit: 'cft', workHead: 'Civil Work', defaultCategory: 'Civil Work → Local Sand' },
      { id: 'M8', name: 'Vite Sand (Filling)', unit: 'cft', workHead: 'Civil Work', defaultCategory: 'Civil Work → Vite Sand' },
      { id: 'M9', name: '22 No. Guna (Binding Wire)', unit: 'kg', workHead: 'Civil Work', defaultCategory: 'Civil Work → Miscellaneous (22 No. Guna)' }
    ],

    suppliers: [
      { id: 'SUP-01', name: 'Apex Steel Traders', category: 'Steel & Rod', phone: '+880 1711-334910', email: 'sales@apexsteel.bd', address: 'Nawabpur, Dhaka' },
      { id: 'SUP-02', name: 'Padma Brick & Sand Depot', category: 'Bricks & Sand', phone: '+880 1715-882311', email: 'padmadepot@gmail.com', address: 'Shariatpur Launch Ghat' },
      { id: 'SUP-03', name: 'Madaripur Cement House', category: 'Cement & Hardware', phone: '+880 1719-402188', email: 'mch.cement@gmail.com', address: 'Puran Bazar, Madaripur' }
    ],

    customers: [
      { id: 'CUS-01', name: 'Meghna Builders Ltd.', category: 'Material Buyer', phone: '+880 1819-550120', email: 'procure@meghna.bd', address: 'Shariatpur' },
      { id: 'CUS-02', name: 'Karim Associates', category: 'Sub-Contractor', phone: '+880 1712-903411', email: 'karim.assoc@gmail.com', address: 'Madaripur' },
      { id: 'CUS-03', name: 'Mr. X', category: 'Project Client', phone: '+880 1711-223344', email: 'mrx.client@gmail.com', address: 'Shariatpur Sadar' },
      { id: 'CUS-04', name: 'Mr. Rony', category: 'Project Client', phone: '+880 1712-991044', email: 'rony.shariatpur@gmail.com', address: 'Shariatpur & Madaripur' },
      { id: 'CUS-05', name: 'Mr. Haque', category: 'Project Client', phone: '+880 1817-662011', email: 'haque.home@gmail.com', address: 'Madaripur' },
      { id: 'CUS-06', name: 'SDDL Joint Venture', category: 'Developer JV', phone: '+880 1711-004820', email: 'jv@sddl.com.bd', address: 'Dhanmondi, Dhaka' }
    ],

    purchases: [
      {
        id: 'PUR-2026-12-000001', date: '2026-12-08', supplierId: 'SUP-01', projectId: '', category: '', notes: 'Bulk warehouse stock',
        items: [{ materialId: 'M1', qty: 18000, rate: 94 }, { materialId: 'M9', qty: 150, rate: 120 }]
      },
      {
        id: 'PUR-2026-12-000002', date: '2026-12-12', supplierId: 'SUP-03', projectId: 'PR-0000001', category: 'Civil Work → Cement', notes: 'Mr. X slab casting',
        items: [{ materialId: 'M2', qty: 600, rate: 545 }]
      },
      {
        id: 'PUR-2026-12-000003', date: '2026-12-15', supplierId: 'SUP-02', projectId: 'PR-0000001', category: 'Civil Work → Sylhet Sand', notes: 'Sand & chips delivery',
        items: [
          { materialId: 'M6', qty: 2400, rate: 68 },
          { materialId: 'M7', qty: 3000, rate: 28 },
          { materialId: 'M8', qty: 4500, rate: 18 },
          { materialId: 'M3', qty: 1800, rate: 215 },
          { materialId: 'M4', qty: 1200, rate: 128 },
          { materialId: 'M5', qty: 28000, rate: 14.5 }
        ]
      },
      {
        id: 'PUR-2026-12-000004', date: '2026-12-19', supplierId: 'SUP-01', projectId: 'PR-0000005', category: 'Civil Work → Rod', notes: 'Dhanmondi 27 5th floor rebar',
        items: [{ materialId: 'M1', qty: 24000, rate: 95 }]
      },
      {
        id: 'PUR-2026-12-000005', date: '2026-12-22', supplierId: 'SUP-03', projectId: '', category: '', notes: 'Warehouse cement restock',
        items: [{ materialId: 'M2', qty: 1500, rate: 540 }]
      }
    ],

    supplierPayments: [
      { id: 'SP-01', supplierId: 'SUP-01', purchaseId: 'PUR-2026-12-000001', date: '2026-12-10', amount: 1400000, method: 'Bank Transfer (BEFTN/RTGS)', note: 'Partial rod settlement' },
      { id: 'SP-02', supplierId: 'SUP-02', purchaseId: 'PUR-2026-12-000003', date: '2026-12-17', amount: 950000, method: 'Cheque', note: 'Sand & bricks bill' },
      { id: 'SP-03', supplierId: 'SUP-03', purchaseId: 'PUR-2026-12-000005', date: '2026-12-23', amount: 750000, method: 'Cash', note: 'Warehouse cement payment' }
    ],

    sales: [
      {
        id: 'SAL-2026-001', date: '2026-12-16', customerId: 'CUS-01', categoryId: 'sc1', discount: 10000, notes: 'Surplus rod from Warehouse',
        items: [{ materialId: 'M1', qty: 5000, rate: 102 }],
        payments: [{ date: '2026-12-16', amount: 500000, method: 'Bank Transfer (BEFTN/RTGS)' }]
      },
      {
        id: 'SAL-2026-002', date: '2026-12-21', customerId: 'CUS-02', categoryId: 'sc1', discount: 0, notes: 'Cement + binding wire',
        items: [{ materialId: 'M2', qty: 400, rate: 580 }, { materialId: 'M9', qty: 25, rate: 145 }],
        payments: [{ date: '2026-12-21', amount: 150000, method: 'bKash' }]
      },
      {
        id: 'SAL-2026-003', date: '2026-12-26', customerId: 'CUS-01', categoryId: 'sc1', discount: 5000, notes: 'Sylhet sand batch',
        items: [{ materialId: 'M6', qty: 800, rate: 76 }],
        payments: [{ date: '2026-12-26', amount: 55800, method: 'Cash' }]
      }
    ],

    projectExpenses: [
      { id: 'PE-01', projectId: 'PR-0000001', date: '2026-12-18', parent: 'Civil Work', child: 'Labor Payment', desc: 'Civil Work — Labor Payment (1st running)', paidTo: 'Mizan Mistri Gang', method: 'Cash', amount: 30000 },
      { id: 'PE-02', projectId: 'PR-0000001', date: '2026-12-25', parent: 'Civil Work', child: 'Labor Payment', desc: 'Civil Work — Labor Payment (2nd running)', paidTo: 'Mizan Mistri Gang', method: 'bKash', amount: 40000 },
      { id: 'PE-03', projectId: 'PR-0000001', date: '2026-12-22', parent: 'Civil Work', child: 'Miscellaneous (22 No. Guna)', desc: '22 No. Guna — 5 kg × 120 tk', paidTo: 'Local Hardware', method: 'Cash', amount: 600 },
      { id: 'PE-04', projectId: 'PR-0000001', date: '2026-12-24', parent: 'Electrical Work', child: 'Labor Payment', desc: 'Ground floor conduit piping labor', paidTo: 'Alam Electrician', method: 'bKash', amount: 22000 },
      { id: 'PE-05', projectId: 'PR-0000001', date: '2026-12-26', parent: 'Plumbing Work', child: 'Materials', desc: 'uPVC pipes & sanitary bends', paidTo: 'RFL Sanitary Mart', method: 'Cash', amount: 38500 },
      { id: 'PE-06', projectId: 'PR-0000003', date: '2026-12-19', parent: 'Piling Work', child: 'Transportation', desc: 'Rig & tripod transportation to site', paidTo: 'Padma Transport', method: 'Cash', amount: 10000 },
      { id: 'PE-07', projectId: 'PR-0000003', date: '2026-12-20', parent: 'Piling Work', child: 'Machine', desc: 'Rotary rig & bentonite pump hire', paidTo: 'Dhaka Piling Equip.', method: 'Bank Transfer (BEFTN/RTGS)', amount: 50000 },
      { id: 'PE-08', projectId: 'PR-0000003', date: '2026-12-24', parent: 'Piling Work', child: 'Labor Cost (Mistri)', desc: 'Piling crew (Mistri) full job contract', paidTo: 'Sattar Piling Team', method: 'Bank Transfer (BEFTN/RTGS)', amount: 400000 },
      { id: 'PE-09', projectId: 'PR-0000002', date: '2026-12-12', parent: 'Design Services', child: 'Approval Fee', desc: 'Pourashava approval sheet submission fee', paidTo: 'Madaripur Pourashava', method: 'Cash', amount: 12000 },
      { id: 'PE-10', projectId: 'PR-0000004', date: '2026-12-21', parent: 'Interior Work', child: 'Materials & Board', desc: 'Burmese teak veneer & marine ply', paidTo: 'Partex Board House', method: 'Cheque', amount: 320000 },
      { id: 'PE-11', projectId: 'PR-0000005', date: '2026-12-23', parent: 'Thai + S.S.', child: 'Aluminum & Glass', desc: 'Tempered glass & Thai sliding tracks', paidTo: 'KAI Aluminum', method: 'Bank Transfer (BEFTN/RTGS)', amount: 460000 }
    ],

    officeExpenses: [
      { id: 'OE-01', office: 'Shariatpur Office', category: 'Office Rent', date: '2026-12-03', desc: 'December office rent', amount: 35000, method: 'Bank Transfer (BEFTN/RTGS)', salaryPaymentId: null },
      { id: 'OE-02', office: 'Shariatpur Office', category: 'Food', date: '2026-12-15', desc: 'Staff snacks & client entertainment', amount: 14500, method: 'Cash', salaryPaymentId: null },
      { id: 'OE-03', office: 'Madaripur Office', category: 'Office Rent', date: '2026-12-04', desc: 'Madaripur branch rent', amount: 24000, method: 'Cash', salaryPaymentId: null },
      { id: 'OE-04', office: 'Madaripur Office', category: 'Stationery', date: '2026-12-11', desc: 'A1 blueprint plotter paper & toner', amount: 9200, method: 'bKash', salaryPaymentId: null },
      { id: 'OE-05', office: 'Warehouse', category: 'Office Rent', date: '2026-12-02', desc: 'Central material godown rent', amount: 28000, method: 'Bank Transfer (BEFTN/RTGS)', salaryPaymentId: null },
      { id: 'OE-06', office: 'Shariatpur Office', category: 'Staff Salary', date: '2026-12-28', desc: 'Salary — Engr. Arif Hossain (Synced)', amount: 100000, method: 'Bank Transfer (BEFTN/RTGS)', salaryPaymentId: 'SALP-01' },
      { id: 'OE-07', office: 'Shariatpur Office', category: 'Staff Salary', date: '2026-12-29', desc: 'Salary — Engr. Mahmudul Hasan (Project: PR-0000001)', amount: 45000, method: 'bKash', salaryPaymentId: 'SALP-02' },
      { id: 'OE-08', office: 'Madaripur Office', category: 'Staff Salary', date: '2026-12-29', desc: 'Salary — Farhana Yasmin (Synced)', amount: 52000, method: 'Bank Transfer (BEFTN/RTGS)', salaryPaymentId: 'SALP-03' },
      { id: 'OE-09', office: 'Warehouse', category: 'Staff Salary', date: '2026-12-28', desc: 'Advance — Kamrul Mia (Synced)', amount: 8000, method: 'Cash', salaryPaymentId: 'SALP-04' }
    ],

    employees: [
      { id: 'EMP-01', name: 'Engr. Arif Hossain', designation: 'Director', phone: '+880 1711-004820', assignType: 'office', office: 'Shariatpur Office', projectId: '', joining: '2026-07-01', salary: 100000, active: true, earned: 600000, absenceDed: 0, adjDed: 0, bonus: 0 },
      { id: 'EMP-02', name: 'Engr. Mahmudul Hasan', designation: 'Site Engineer', phone: '+880 1712-442190', assignType: 'project', office: '', projectId: 'PR-0000001', joining: '2026-09-01', salary: 55000, active: true, earned: 223387, absenceDed: 2839, adjDed: 3000, bonus: 8000 },
      { id: 'EMP-03', name: 'Farhana Yasmin', designation: 'Senior Accountant', phone: '+880 1715-612290', assignType: 'office', office: 'Madaripur Office', projectId: '', joining: '2026-09-01', salary: 52000, active: true, earned: 208000, absenceDed: 839, adjDed: 0, bonus: 5000 },
      { id: 'EMP-04', name: 'Kamrul Mia', designation: 'Warehouse Storekeeper', phone: '+880 1718-994021', assignType: 'office', office: 'Warehouse', projectId: '', joining: '2026-10-01', salary: 22000, active: true, earned: 66000, absenceDed: 0, adjDed: 0, bonus: 0 },
      { id: 'EMP-05', name: 'Ar. Nabila Karim', designation: 'Lead Architect', phone: '+880 1714-552110', assignType: 'office', office: 'Shariatpur Office', projectId: '', joining: '2026-08-01', salary: 65000, active: true, earned: 325000, absenceDed: 0, adjDed: 0, bonus: 0 }
    ],

    salaryPayments: [
      { id: 'SALP-01', empId: 'EMP-01', date: '2026-12-28', amount: 100000, isAdvance: false, method: 'Bank Transfer (BEFTN/RTGS)', projectId: '', officeExpenseId: 'OE-06', note: 'Dec salary' },
      { id: 'SALP-02', empId: 'EMP-02', date: '2026-12-29', amount: 45000, isAdvance: false, method: 'bKash', projectId: 'PR-0000001', officeExpenseId: 'OE-07', note: 'Site engineer Dec salary' },
      { id: 'SALP-03', empId: 'EMP-03', date: '2026-12-29', amount: 52000, isAdvance: false, method: 'Bank Transfer (BEFTN/RTGS)', projectId: '', officeExpenseId: 'OE-08', note: 'Dec salary' },
      { id: 'SALP-04', empId: 'EMP-04', date: '2026-12-28', amount: 8000, isAdvance: true, method: 'Cash', projectId: '', officeExpenseId: 'OE-09', note: 'Emergency advance' }
    ],

    absences: [
      { id: 'ABS-01', empId: 'EMP-02', start: '2026-12-10', end: '2026-12-11', halfDay: false, days: 1.5, unpaid: true, reason: 'Personal travel' },
      { id: 'ABS-02', empId: 'EMP-03', start: '2026-12-19', end: '2026-12-19', halfDay: true, days: 0.5, unpaid: true, reason: 'Half-day medical leave' }
    ],

    adjustments: [
      { id: 'ADJ-01', empId: 'EMP-02', date: '2026-12-20', type: 'Site Milestone Bonus', isDeduction: false, kind: 'amount', amount: 8000, note: 'Slab casting completed on schedule' },
      { id: 'ADJ-02', empId: 'EMP-02', date: '2026-11-26', type: 'Challan Penalty', isDeduction: true, kind: 'amount', amount: 3000, note: 'Unverified sand challan discrepancy' },
      { id: 'ADJ-03', empId: 'EMP-03', date: '2026-12-22', type: 'Year-End Audit Bonus', isDeduction: false, kind: 'amount', amount: 5000, note: 'Zero reconciliation variance' }
    ],

    salaryRevisions: [
      { id: 'REV-01', empId: 'EMP-02', effectiveFrom: '2026-11-01', type: 'Promotion & Increment', prevDesignation: 'Junior Site Engineer', newDesignation: 'Site Engineer', prevSalary: 48000, newSalary: 55000, reason: 'Promoted to lead Shariatpur residential tower execution' },
      { id: 'REV-02', empId: 'EMP-03', effectiveFrom: '2026-11-01', type: 'Annual Increment', prevDesignation: 'Accountant', newDesignation: 'Senior Accountant', prevSalary: 46000, newSalary: 52000, reason: 'Promoted after Madaripur office ledger consolidation' }
    ],

    auditLogs: [
      { ts: '2026-12-31 12:04', actor: 'Farhana Yasmin', role: 'accountant', action: 'CREATE', entity: 'MR-2026-006', summary: 'Recorded ৳ 45,00,000 running receipt for Dhanmondi 27' },
      { ts: '2026-12-29 17:30', actor: 'Rony / Admin', role: 'super_admin', action: 'SYNC', entity: 'SALP-02 → OE-07', summary: 'Paid ৳ 45,000 to Engr. Mahmudul → auto-synced OfficeExpense & PR-0000001 cost' },
      { ts: '2026-12-25 16:12', actor: 'Engr. Mahmudul', role: 'project_manager', action: 'CREATE', entity: 'PE-02', summary: 'Logged Civil Work → Labor Payment ৳ 40,000 (Mizan Mistri Gang)' }
    ]
  };

  // ==================== 4. DERIVED FINANCIAL & STOCK CALCULATORS ====================
  const getProject = (id) => state.projects.find((p) => p.id === id);
  const getSupplier = (id) => state.suppliers.find((s) => s.id === id);
  const getCustomer = (id) => state.customers.find((c) => c.id === id);
  const getMaterial = (id) => state.materials.find((m) => m.id === id);
  const getEmp = (id) => state.employees.find((e) => e.id === id);
  const normPhone = (s) => String(s || '').replace(/\D/g, '').replace(/^880/, '0');
  const phoneMatches = (query, phone) => {
    const qd = normPhone(query);
    if (qd.length < 3) return false;
    const pd = normPhone(phone);
    return pd.includes(qd) || String(phone || '').replace(/\D/g, '').includes(String(query || '').replace(/\D/g, ''));
  };
  const projectClientInfo = (p) => {
    const c = p.clientId ? getCustomer(p.clientId) : null;
    return { id: c?.id || '', name: c?.name || p.client || '—', phone: c?.phone || p.clientPhone || '—' };
  };
  const projectAuthInfo = (p) => {
    const emp = p.authorizedEmployeeId ? getEmp(p.authorizedEmployeeId) : null;
    return { id: emp?.id || '', name: emp?.name || p.authPerson || '—', phone: emp?.phone || p.authPhone || '—', isStaff: !!emp };
  };
  const getRole = (id) => state.roles.find((r) => r.id === id);
  const getCurrentUser = () => state.users.find((u) => u.id === state.currentUserId) || state.users[0];
  const isCurrentAdmin = () => getCurrentUser().roleId === 'role_super_admin';
  const can = (mod, act) => {
    const role = getRole(getCurrentUser().roleId);
    if (!role) return false;
    if (role.slug === 'super_admin') return true;
    return (role.perms[mod] || []).includes(act);
  };
  const guardPerm = (mod, act, label) => {
    if (can(mod, act)) return true;
    logAudit('BLOCKED', `${mod}:${act}`, `RBAC guard blocked "${label}" for ${getRole(getCurrentUser().roleId)?.name}`);
    showToast(`RBAC Guard Blocked: Your role (${getRole(getCurrentUser().roleId)?.name}) cannot ${act} in ${mod}.`, 'err');
    return false;
  };
  const initialsOf = (name) => String(name || 'U').split(/\s+/).filter((w) => /[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'U';
  const renderAvatarHTML = (user, lg = false) => user.avatarData
    ? `<span class="avatar${lg ? ' avatar-lg' : ''}"><img src="${user.avatarData}" alt="${esc(user.name)}"></span>`
    : `<span class="avatar${lg ? ' avatar-lg' : ''}" style="background:${user.avatarColor || '#0A1F1B'};color:#F7F5EF;">${esc(initialsOf(user.name))}</span>`;

  const purchaseTotal = (p) => p.items.reduce((s, it) => s + it.qty * it.rate, 0);
  const saleGross = (s) => s.items.reduce((sum, it) => sum + it.qty * it.rate, 0);
  const saleNet = (s) => Math.max(0, saleGross(s) - (s.discount || 0));
  const saleReceived = (s) => s.payments.reduce((sum, p) => sum + p.amount, 0);
  const saleDue = (s) => Math.max(0, saleNet(s) - saleReceived(s));

  function computeStockRows() {
    return state.materials.map((m) => {
      let boughtQty = 0, boughtAmt = 0, soldQty = 0;
      for (const p of state.purchases) {
        for (const it of p.items) {
          if (it.materialId === m.id) { boughtQty += it.qty; boughtAmt += it.qty * it.rate; }
        }
      }
      if (state.settings.enableMaterialSales) {
        for (const s of state.sales) {
          for (const it of s.items) {
            if (it.materialId === m.id) soldQty += it.qty;
          }
        }
      }
      const inStock = boughtQty - soldQty;
      const avgRate = boughtQty > 0 ? boughtAmt / boughtQty : 0;
      return { ...m, boughtQty, soldQty, inStock, avgRate, value: inStock * avgRate };
    });
  }

  function projectStats(proj) {
    const received = state.clientPayments.filter((c) => c.projectId === proj.id).reduce((s, c) => s + c.amount, 0);
    const directExp = state.projectExpenses.filter((e) => e.projectId === proj.id).reduce((s, e) => s + e.amount, 0);
    const purCost = state.purchases.filter((p) => p.projectId === proj.id).reduce((s, p) => s + purchaseTotal(p), 0);
    const siteSal = state.salaryPayments.filter((sp) => sp.projectId === proj.id).reduce((s, sp) => s + sp.amount, 0);
    const totalCost = directExp + purCost + siteSal;
    const due = Math.max(0, proj.budget - received);
    return {
      received, directExp, purCost, siteSal, totalCost, due,
      profitSoFar: received - totalCost,
      profitFull: proj.budget - totalCost,
      budgetPct: proj.budget > 0 ? Math.min(130, Math.round((totalCost / proj.budget) * 100)) : 0
    };
  }

  function empStats(emp) {
    const paid = state.salaryPayments.filter((sp) => sp.empId === emp.id && !sp.isAdvance).reduce((s, p) => s + p.amount, 0);
    const adv = state.salaryPayments.filter((sp) => sp.empId === emp.id && sp.isAdvance).reduce((s, p) => s + p.amount, 0);
    const payable = emp.earned - emp.absenceDed - emp.adjDed + emp.bonus;
    return { paid, adv, payable, netBalance: payable - (paid + adv) };
  }

  function logAudit(action, entity, summary) {
    const u = getCurrentUser();
    const role = getRole(u.roleId);
    const now = new Date();
    const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    state.auditLogs.unshift({ ts, actor: u.name, role: role?.slug || 'user', action, entity, summary });
  }

  // Generic sortable table helper
  function sortRows(viewKey, rows, getters) {
    const cfg = state.sort[viewKey];
    if (!cfg || !getters[cfg.col]) return rows;
    const get = getters[cfg.col];
    return [...rows].sort((a, b) => {
      const va = get(a), vb = get(b);
      const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return cfg.dir === 'asc' ? cmp : -cmp;
    });
  }

  function thSort(viewKey, col, label, isNum = false) {
    const cfg = state.sort[viewKey];
    const cls = cfg && cfg.col === col ? (cfg.dir === 'asc' ? 'sortable sort-asc' : 'sortable sort-desc') : 'sortable';
    return `<th class="${cls}${isNum ? ' num' : ''}" data-sort-view="${viewKey}" data-sort-col="${col}">${label}</th>`;
  }

  // Reusable Pagination Helper
  function paginate(key, rows) {
    const size = state.pageSize;
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / size));
    const cur = Math.min(totalPages, Math.max(1, state.page[key] || 1));
    state.page[key] = cur;
    const start = (cur - 1) * size;
    return {
      items: rows.slice(start, start + size),
      cur, totalPages, total,
      from: total === 0 ? 0 : start + 1,
      to: Math.min(total, start + size)
    };
  }

  function pagerHTML(key, pg) {
    if (pg.total === 0) return '';
    const pages = [];
    for (let i = 1; i <= pg.totalPages; i++) {
      pages.push(`<button class="pager-btn" type="button" data-page-key="${key}" data-page-num="${i}" ${i === pg.cur ? 'aria-current="page"' : ''}>${i}</button>`);
    }
    return `
      <div class="pager">
        <span>Showing <strong>${pg.from}–${pg.to}</strong> of <strong>${pg.total}</strong> records</span>
        <div class="pager-controls">
          <label style="display:inline-flex;align-items:center;gap:5px;margin-right:8px;">
            Rows:
            <select class="erp-select" data-page-size-select style="height:28px;padding:0 6px;font-size:11.5px;">
              ${[5, 10, 25].map((n) => `<option value="${n}" ${state.pageSize === n ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </label>
          <button class="pager-btn" type="button" data-page-key="${key}" data-page-num="${pg.cur - 1}" ${pg.cur <= 1 ? 'disabled' : ''}>Prev</button>
          ${pages.join('')}
          <button class="pager-btn" type="button" data-page-key="${key}" data-page-num="${pg.cur + 1}" ${pg.cur >= pg.totalPages ? 'disabled' : ''}>Next</button>
        </div>
      </div>
    `;
  }

  // Native Safe Delete Confirmation Dialog (Cancel autofocused)
  const confirmDialog = document.getElementById('confirmDialog');
  let pendingConfirmFn = null;
  function confirmDelete({ title, message, confirmLabel = 'Delete', onConfirm }) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMsg').textContent = message;
    document.getElementById('confirmOkBtn').textContent = confirmLabel;
    pendingConfirmFn = onConfirm;
    confirmDialog.showModal();
    document.getElementById('confirmCancelBtn').focus();
  }
  document.getElementById('confirmCancelBtn').addEventListener('click', () => { pendingConfirmFn = null; confirmDialog.close(); });
  document.getElementById('confirmOkBtn').addEventListener('click', () => {
    const fn = pendingConfirmFn;
    pendingConfirmFn = null;
    confirmDialog.close();
    if (fn) fn();
  });

  // ==================== 5. VIEW RENDERERS ====================
  function updateSidebarCounts() {
    const salesOn = !!state.settings.enableMaterialSales;
    const visibleClients = salesOn ? state.customers : state.customers.filter((c) => c.category !== 'Material Buyer' || state.projects.some((p) => p.clientId === c.id));
    document.getElementById('navCountClients').textContent = visibleClients.length;
    document.getElementById('navCountProjects').textContent = state.projects.filter((p) => p.active).length;
    document.getElementById('navCountClientPay').textContent = state.clientPayments.length;
    document.getElementById('navCountPurchases').textContent = state.purchases.length;
    document.getElementById('navCountStock').textContent = computeStockRows().filter((r) => r.inStock > 0).length;
    document.getElementById('navCountSuppliers').textContent = state.suppliers.length;
    document.getElementById('navCountSales').textContent = state.sales.length;
    document.getElementById('navCountEmp').textContent = state.employees.filter((e) => e.active).length;
    document.getElementById('navCountUsers').textContent = state.users.filter((u) => u.active).length;
    const navSalesItem = document.getElementById('navSalesItem');
    if (navSalesItem) navSalesItem.style.display = salesOn ? '' : 'none';

    const u = getCurrentUser();
    const role = getRole(u.roleId);
    const avEl = document.getElementById('sideAvatar');
    if (u.avatarData) {
      avEl.innerHTML = `<img src="${u.avatarData}" alt="${esc(u.name)}">`;
      avEl.style.background = 'transparent';
    } else {
      avEl.textContent = initialsOf(u.name);
      avEl.style.background = u.avatarColor || '#0A1F1B';
      avEl.style.color = '#F7F5EF';
    }
    document.getElementById('sideUserName').textContent = u.name;
    document.getElementById('sideUserRole').textContent = `${role?.name || 'Staff'} · My Profile`;
    document.body.classList.toggle('density-compact', state.settings.density === 'compact');
  }

  function renderOverview() {
    const f = state.filters.overview;
    const inPeriod = (dateStr) => {
      if (f.period === 'dec') return String(dateStr || '').startsWith('2026-12');
      if (f.period === 'q4') return String(dateStr || '') >= '2026-10-01';
      return true;
    };
    const projs = state.projects.filter((p) => f.vertical === 'all' || p.vertical === f.vertical);
    const projIds = new Set(projs.map((p) => p.id));

    const salesOn = !!state.settings.enableMaterialSales;
    const clientIn = state.clientPayments.filter((c) => projIds.has(c.projectId) && inPeriod(c.date)).reduce((s, c) => s + c.amount, 0);
    const salesIn = (salesOn && f.vertical === 'all') ? state.sales.reduce((s, x) => s + x.payments.filter((p) => inPeriod(p.date)).reduce((a, b) => a + b.amount, 0), 0) : 0;
    const projExp = state.projectExpenses.filter((e) => projIds.has(e.projectId) && inPeriod(e.date)).reduce((s, e) => s + e.amount, 0);
    const supPay = f.vertical === 'all' ? state.supplierPayments.filter((x) => inPeriod(x.date)).reduce((s, x) => s + x.amount, 0) : 0;
    const offExp = f.vertical === 'all' ? state.officeExpenses.filter((x) => inPeriod(x.date)).reduce((s, x) => s + x.amount, 0) : 0;
    const paidOut = projExp + supPay + offExp;
    const netCash = clientIn + salesIn - paidOut;

    const totalStockVal = computeStockRows().reduce((s, r) => s + r.value, 0);
    const pendingSalary = state.employees.reduce((s, e) => s + Math.max(0, empStats(e).netBalance), 0);
    const supplierBilled = state.purchases.reduce((s, p) => s + purchaseTotal(p), 0);
    const supplierPaid = state.supplierPayments.reduce((s, p) => s + p.amount, 0);
    const supplierPayable = Math.max(0, supplierBilled - supplierPaid);

    // Revenue by 4 SDDL verticals
    const verticals = ['Building Construction', 'Design', 'Piling', 'Interior'].map((v) => {
      const vp = state.projects.filter((p) => p.vertical === v);
      const rev = vp.reduce((s, p) => s + projectStats(p).received, 0);
      const cost = vp.reduce((s, p) => s + projectStats(p).totalCost, 0);
      return { name: v, count: vp.length, rev, cost, net: rev - cost };
    });

    // Branch-wise expenses (Shariatpur, Madaripur, Warehouse)
    const branchRows = OFFICES.map((o) => {
      const rows = state.officeExpenses.filter((x) => x.office === o);
      const sal = rows.filter((x) => x.salaryPaymentId).reduce((s, x) => s + x.amount, 0);
      const ovh = rows.filter((x) => !x.salaryPaymentId).reduce((s, x) => s + x.amount, 0);
      return { office: o, ovh, sal, total: ovh + sal };
    });

    const projRows = sortRows('overview', projs.map((p) => ({ ...p, st: projectStats(p) })), {
      id: (r) => r.id, name: (r) => r.name, vertical: (r) => r.vertical,
      budget: (r) => r.budget, received: (r) => r.st.received, cost: (r) => r.st.totalCost,
      profit: (r) => r.st.profitSoFar, due: (r) => r.st.due
    });

    document.getElementById('view-overview').innerHTML = `
      <div class="view-head">
        <div>
          <h1>Company Cashflow Overview</h1>
          <p class="view-sub">Live SDDL financial position across Building Construction, Design, Piling, Interior, and Warehouse operations.</p>
        </div>
        <div class="head-actions">
          <select class="erp-select" id="ovPeriod">
            <option value="all" ${f.period === 'all' ? 'selected' : ''}>All Time</option>
            <option value="dec" ${f.period === 'dec' ? 'selected' : ''}>Dec 2026 (Current Month)</option>
            <option value="q4" ${f.period === 'q4' ? 'selected' : ''}>Q4 2026 (Oct–Dec)</option>
          </select>
          <select class="erp-select" id="ovVertical">
            <option value="all" ${f.vertical === 'all' ? 'selected' : ''}>All 4 Verticals</option>
            <option value="Building Construction" ${f.vertical === 'Building Construction' ? 'selected' : ''}>Building Construction</option>
            <option value="Design" ${f.vertical === 'Design' ? 'selected' : ''}>Design Services</option>
            <option value="Piling" ${f.vertical === 'Piling' ? 'selected' : ''}>Piling Contracts</option>
            <option value="Interior" ${f.vertical === 'Interior' ? 'selected' : ''}>Interior Works</option>
          </select>
          <button class="util-btn" type="button" data-action="export-overview">Export CSV</button>
          <button class="btn-primary" type="button" data-open-form="clientPayment">+ Client Payment</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label"><span>Client Receipts</span><span>INFLOW</span></div><div class="kpi-val pos">${fmtBDT(clientIn)}</div><div class="kpi-note">Across ${projs.length} projects</div></div>
        ${salesOn ? `<div class="kpi-card"><div class="kpi-label"><span>Material Sales</span><span class="badge pos">OPTIONAL</span></div><div class="kpi-val pos">${fmtBDT(salesIn)}</div><div class="kpi-note">Warehouse sales received</div></div>` : ''}
        <div class="kpi-card"><div class="kpi-label"><span>Total Paid Out</span><span>OUTFLOW</span></div><div class="kpi-val">${fmtBDT(paidOut)}</div><div class="kpi-note">Site ${fmtBDT(projExp)} · Sup ${fmtBDT(supPay)} · Off ${fmtBDT(offExp)}</div></div>
        <div class="kpi-card accent-pos"><div class="kpi-label"><span>Net Cash Position</span><span>BDT</span></div><div class="kpi-val ${netCash >= 0 ? 'pos' : 'neg'}">${fmtBDT(netCash)}</div><div class="kpi-note">Salaries counted once (1:1 synced)</div></div>
        <div class="kpi-card accent-brand"><div class="kpi-label"><span>Warehouse Stock</span><span>ASSET</span></div><div class="kpi-val">${fmtBDT(totalStockVal)}</div><div class="kpi-note">Weighted-average valuation</div></div>
        <div class="kpi-card accent-warn"><div class="kpi-label"><span>Pending Payables</span><span>ALERT</span></div><div class="kpi-val warn">${fmtBDT(supplierPayable + pendingSalary)}</div><div class="kpi-note">Suppliers ${fmtBDT(supplierPayable)} · Staff ${fmtBDT(pendingSalary)}</div></div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-head">
            <h2>Revenue &amp; Margin by SDDL Vertical</h2>
            <span class="panel-meta">CONSTRUCTION · DESIGN · PILING · INTERIOR</span>
          </div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr><th>Vertical</th><th class="num">Projects</th><th class="num">Received</th><th class="num">Direct Cost</th><th class="num">Net Margin</th></tr></thead>
              <tbody>
                ${verticals.map((v) => `
                  <tr>
                    <td><strong>${esc(v.name)}</strong></td>
                    <td class="num">${v.count}</td>
                    <td class="num pos">${fmtBDT(v.rev)}</td>
                    <td class="num">${fmtBDT(v.cost)}</td>
                    <td class="num ${v.net >= 0 ? 'pos' : 'neg'}"><strong>${fmtBDT(v.net)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h2>Branch Expense Breakdown</h2>
            <span class="panel-meta">SHARIATPUR · MADARIPUR · WAREHOUSE</span>
          </div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr><th>Branch / Location</th><th class="num">Overhead</th><th class="num">Synced Salary</th><th class="num">Total</th></tr></thead>
              <tbody>
                ${branchRows.map((b) => `
                  <tr>
                    <td><strong>${esc(b.office)}</strong></td>
                    <td class="num">${fmtBDT(b.ovh)}</td>
                    <td class="num">${fmtBDT(b.sal)}</td>
                    <td class="num"><strong>${fmtBDT(b.total)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
              <tfoot>
                <tr>
                  <td>Company Total</td>
                  <td class="num">${fmtBDT(branchRows.reduce((s, b) => s + b.ovh, 0))}</td>
                  <td class="num">${fmtBDT(branchRows.reduce((s, b) => s + b.sal, 0))}</td>
                  <td class="num">${fmtBDT(branchRows.reduce((s, b) => s + b.total, 0))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>Project-Wise Ledger (Click Any Row for Work-Head Breakdown &amp; Receipts)</h2>
          <span class="panel-meta">CLICK COLUMN HEADERS TO SORT</span>
        </div>
        <div class="table-scroll">
          <table class="ledger">
            <thead>
              <tr>
                ${thSort('overview', 'id', 'Code')}
                ${thSort('overview', 'name', 'Project')}
                ${thSort('overview', 'vertical', 'Vertical')}
                ${thSort('overview', 'budget', 'Budget', true)}
                ${thSort('overview', 'received', 'Received', true)}
                ${thSort('overview', 'cost', 'Cost', true)}
                ${thSort('overview', 'profit', 'Profit So Far', true)}
                ${thSort('overview', 'due', 'Due', true)}
              </tr>
            </thead>
            <tbody>
              ${projRows.map((p) => `
                <tr class="clickable" data-open-proj="${p.id}">
                  <td class="mono">${p.id}</td>
                  <td><strong>${esc(p.name)}</strong><div style="font-size:11.5px;color:var(--ink-muted);">${esc(p.location)}</div></td>
                  <td><span class="badge ${p.kind === 'project' ? 'accent' : ''}">${esc(p.vertical)}</span></td>
                  <td class="num">${fmtBDT(p.budget)}</td>
                  <td class="num pos">${fmtBDT(p.st.received)}</td>
                  <td class="num">
                    <span class="prog-track" title="${p.st.budgetPct}% of budget"><span class="prog-fill ${p.st.budgetPct > 100 ? 'over' : ''}" style="width:${Math.min(100, p.st.budgetPct)}%"></span></span>
                    ${fmtBDT(p.st.totalCost)}
                  </td>
                  <td class="num ${p.st.profitSoFar >= 0 ? 'pos' : 'neg'}"><strong>${fmtBDT(p.st.profitSoFar)}</strong></td>
                  <td class="num">${fmtBDT(p.st.due)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('ovPeriod').addEventListener('change', (e) => {
      state.filters.overview.period = e.target.value;
      renderOverview();
    });
    document.getElementById('ovVertical').addEventListener('change', (e) => {
      state.filters.overview.vertical = e.target.value;
      renderOverview();
    });
  }

  function renderProjects() {
    const f = state.filters.projects;
    let usedFuzzy = false;
    const filtered = state.projects.filter((p) => {
      if (f.vertical !== 'all' && p.vertical !== f.vertical) return false;
      if (f.status === 'active' && !p.active) return false;
      if (f.status === 'closed' && p.active) return false;
      if (f.q) {
        const ci = projectClientInfo(p), ai = projectAuthInfo(p);
        const res = fuzzyScore(f.q, `${p.id} ${p.name} ${ci.name} ${ci.phone} ${p.vertical} ${p.location} ${ai.name} ${ai.phone}`);
        if (!res.matched && !phoneMatches(f.q, ci.phone) && !phoneMatches(f.q, ai.phone)) return false;
        if (!res.exact) usedFuzzy = true;
      }
      return true;
    }).map((p) => ({ ...p, st: projectStats(p) }));

    const rows = sortRows('projects', filtered, {
      id: (r) => r.id, name: (r) => r.name, vertical: (r) => r.vertical,
      location: (r) => r.location, budget: (r) => r.budget, cost: (r) => r.st.totalCost
    });
    const pg = paginate('projects', rows);

    document.getElementById('view-projects').innerHTML = `
      <div class="view-head">
        <div>
          <h1>Projects &amp; Service Contracts</h1>
          <p class="view-sub">Manage Building Construction (8 Work Heads), Design, Piling, and Interior contracts.</p>
        </div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-action="export-projects">Export CSV</button>
          <button class="btn-primary" type="button" data-open-form="project">+ New Project</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="projSearch" value="${esc(f.q)}" placeholder="Search project, client, location (typos ok: 'pilling', 'shariyatpur', 'inetrior')…">
        </div>
        <select class="erp-select" id="projVertical">
          <option value="all" ${f.vertical === 'all' ? 'selected' : ''}>All Verticals</option>
          <option value="Building Construction" ${f.vertical === 'Building Construction' ? 'selected' : ''}>Building Construction</option>
          <option value="Design" ${f.vertical === 'Design' ? 'selected' : ''}>Design</option>
          <option value="Piling" ${f.vertical === 'Piling' ? 'selected' : ''}>Piling</option>
          <option value="Interior" ${f.vertical === 'Interior' ? 'selected' : ''}>Interior</option>
        </select>
        <select class="erp-select" id="projStatus">
          <option value="active" ${f.status === 'active' ? 'selected' : ''}>Active Only</option>
          <option value="closed" ${f.status === 'closed' ? 'selected' : ''}>Closed Only</option>
          <option value="all" ${f.status === 'all' ? 'selected' : ''}>All (Active + Closed)</option>
        </select>
        <button class="util-btn" type="button" id="projReset">Reset</button>
        <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
      </div>

      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead>
              <tr>
                ${thSort('projects', 'id', 'Code')}
                ${thSort('projects', 'name', 'Project & Client')}
                ${thSort('projects', 'vertical', 'Vertical')}
                ${thSort('projects', 'location', 'Location')}
                ${thSort('projects', 'budget', 'Contract Value', true)}
                ${thSort('projects', 'cost', 'Spent', true)}
                <th class="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${pg.items.length ? pg.items.map((p) => {
                const ci = projectClientInfo(p), ai = projectAuthInfo(p);
                return `
                <tr>
                  <td class="mono">${p.id}</td>
                  <td class="clickable" data-open-proj="${p.id}"><strong>${esc(p.name)}</strong> ${!p.active ? '<span class="badge warn">Closed</span>' : ''}<div style="font-size:11.5px;color:var(--ink-muted);">Client: <strong>${esc(ci.name)}</strong> (${esc(ci.phone)}) · In-charge: ${esc(ai.name)} (${esc(ai.phone)})</div></td>
                  <td><span class="badge ${p.kind === 'project' ? 'accent' : ''}">${esc(p.vertical)}</span></td>
                  <td>${esc(p.location)}</td>
                  <td class="num">${fmtBDT(p.budget)}</td>
                  <td class="num">${fmtBDT(p.st.totalCost)}</td>
                  <td class="num">
                    <div class="action-group">
                      <button class="row-btn" type="button" data-open-proj="${p.id}">Ledger</button>
                      <button class="row-btn" type="button" data-edit-rec="project:${p.id}" ${!can('projects', 'edit') ? 'disabled' : ''}>Edit</button>
                      <button class="row-btn danger" type="button" data-del-rec="project:${p.id}" ${!can('projects', 'delete') ? 'disabled' : ''}>Delete</button>
                    </div>
                  </td>
                </tr>
              `;
              }).join('') : `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--ink-muted);">No matching projects found.</td></tr>`}
            </tbody>
          </table>
        </div>
        ${pagerHTML('projects', pg)}
      </div>
    `;

    bindSearchInput('projSearch', (v) => { state.filters.projects.q = v; renderProjects(); });
    document.getElementById('projVertical').addEventListener('change', (e) => { state.filters.projects.vertical = e.target.value; renderProjects(); });
    document.getElementById('projStatus').addEventListener('change', (e) => { state.filters.projects.status = e.target.value; renderProjects(); });
    document.getElementById('projReset').addEventListener('click', () => { state.filters.projects = { q: '', vertical: 'all', status: 'active' }; renderProjects(); });
  }

  function renderProjectDetail() {
    const p = getProject(state.selectedProjectId) || state.projects[0];
    const st = projectStats(p);
    const rf = state.filters.pdRev;
    const ef = state.filters.pdExp;

    // 1. Revenue installments (filterable, sortable, paginated)
    const allPays = state.clientPayments.filter((c) => c.projectId === p.id);
    const filtPays = allPays.filter((c) => {
      if (rf.type !== 'all' && c.type !== rf.type) return false;
      if (rf.method !== 'all' && c.method !== rf.method) return false;
      if (rf.from && c.date < rf.from) return false;
      if (rf.to && c.date > rf.to) return false;
      if (rf.q && !fuzzyScore(rf.q, `${c.id} ${c.type} ${c.method} ${c.signatory} ${c.note}`).matched) return false;
      return true;
    });
    const revRows = sortRows('pdRev', filtPays, {
      date: (r) => r.date, type: (r) => r.type, method: (r) => r.method, amount: (r) => r.amount
    });
    const revPg = paginate('pdRev', revRows);

    // 2. Unified Dated Expenditure Ledger (Site Expenses + Site Purchases + Site Staff Salaries)
    const rawExpRows = [
      ...state.projectExpenses.filter((e) => e.projectId === p.id).map((e) => ({
        date: e.date, head: e.parent, label: `${e.parent} → ${e.child}`, source: 'Site Expense',
        desc: `${e.desc}${e.paidTo ? ` · ${e.paidTo}` : ''}`, amount: e.amount
      })),
      ...state.purchases.filter((x) => x.projectId === p.id).flatMap((pr) =>
        pr.items.map((it) => {
          const mat = getMaterial(it.materialId);
          const cat = it.category || mat?.defaultCategory || pr.category || 'Civil Work → Materials';
          const head = cat.split('→')[0].trim();
          return {
            date: pr.date, head, label: cat, source: 'Site Purchase',
            desc: `${pr.id} · ${mat?.name || 'Material'} (${fmtQty(it.qty)} ${mat?.unit || ''}) · ${getSupplier(pr.supplierId)?.name || 'Supplier'}`,
            amount: it.qty * it.rate
          };
        })
      ),
      ...state.salaryPayments.filter((sp) => sp.projectId === p.id).map((sp) => ({
        date: sp.date, head: 'HR Site Staff', label: 'HR → Site Staff Salary', source: 'HR Salary',
        desc: `${getEmp(sp.empId)?.name || 'Staff'} (${sp.isAdvance ? 'Advance' : 'Salary'})`, amount: sp.amount
      }))
    ];
    const expHeads = [...new Set(rawExpRows.map((r) => r.head))].sort();
    const filtExp = rawExpRows.filter((r) => {
      if (ef.head !== 'all' && r.head !== ef.head) return false;
      if (ef.source !== 'all' && r.source !== ef.source) return false;
      if (ef.from && r.date < ef.from) return false;
      if (ef.to && r.date > ef.to) return false;
      if (ef.q && !fuzzyScore(ef.q, `${r.date} ${r.label} ${r.source} ${r.desc}`).matched) return false;
      return true;
    });
    const expSorted = sortRows('pdExp', filtExp, {
      date: (r) => r.date, label: (r) => r.label, source: (r) => r.source, amount: (r) => r.amount
    });
    const expPg = paginate('pdExp', expSorted);
    const expFilteredTotal = filtExp.reduce((s, r) => s + r.amount, 0);

    // Grouped Work-Head rollup (from filtered expenditure rows)
    const headMap = new Map();
    for (const r of filtExp) headMap.set(r.label, (headMap.get(r.label) || 0) + r.amount);
    const groupedRows = sortRows('pdExpGrp', Array.from(headMap.entries()).map(([label, amount]) => ({ label, amount })), {
      label: (r) => r.label, amount: (r) => r.amount
    });

    const ci = projectClientInfo(p), ai = projectAuthInfo(p);
    document.getElementById('view-project-detail').innerHTML = `
      <div class="view-head">
        <div>
          <h1>${p.id} · ${esc(p.name)}</h1>
          <p class="view-sub">Client: <button type="button" class="row-btn" data-open-client="${esc(ci.id)}" style="padding:1px 6px;vertical-align:baseline;">${esc(ci.name)}</button> (${esc(ci.phone)}) · ${esc(p.vertical)} · ${esc(p.location)} · In-Charge: ${esc(ai.name)} (${esc(ai.phone)})${ai.isStaff ? ' [HR Staff]' : ''}</p>
        </div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-nav="projects">← All Projects</button>
          <button class="util-btn" type="button" data-open-form="projectExpense" data-preset-proj="${p.id}">+ Expense / Labor</button>
          <button class="btn-primary" type="button" data-open-form="clientPayment" data-preset-proj="${p.id}">+ Client Payment</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label"><span>Contract Budget</span></div><div class="kpi-val">${fmtBDT(p.budget)}</div></div>
        <div class="kpi-card"><div class="kpi-label"><span>Client Received</span></div><div class="kpi-val pos">${fmtBDT(st.received)}</div></div>
        <div class="kpi-card"><div class="kpi-label"><span>Due From Client</span></div><div class="kpi-val">${fmtBDT(st.due)}</div></div>
        <div class="kpi-card"><div class="kpi-label"><span>Total Project Cost</span></div><div class="kpi-val">${fmtBDT(st.totalCost)}</div><div class="kpi-note">Exp ${fmtBDT(st.directExp)} · Pur ${fmtBDT(st.purCost)} · HR ${fmtBDT(st.siteSal)}</div></div>
        <div class="kpi-card accent-pos"><div class="kpi-label"><span>Profit So Far</span></div><div class="kpi-val ${st.profitSoFar >= 0 ? 'pos' : 'neg'}">${fmtBDT(st.profitSoFar)}</div></div>
        <div class="kpi-card accent-brand"><div class="kpi-label"><span>Profit When Paid</span></div><div class="kpi-val">${fmtBDT(st.profitFull)}</div></div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>Revenue Installments &amp; A4 Receipts (${revRows.length} of ${allPays.length})</h2>
          <span class="panel-meta">FILTERABLE · CLICK HEADERS TO SORT</span>
        </div>
        <div class="toolbar" style="margin:0;border:none;border-bottom:1px solid var(--border-hairline);border-radius:0;">
          <div class="search-box" style="flex:1 1 170px;">
            <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="search" id="pdRevQ" value="${esc(rf.q)}" placeholder="Search receipt, note, method…">
          </div>
          <select class="erp-select" id="pdRevType">
            <option value="all">All Types</option>
            ${['Advance', 'Running', 'Final', 'Other'].map((t) => `<option value="${t}" ${rf.type === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
          <select class="erp-select" id="pdRevMethod">
            <option value="all">All Methods</option>
            ${PAYMENT_METHODS.map((m) => `<option value="${m}" ${rf.method === m ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
          <input class="erp-input" type="date" id="pdRevFrom" value="${rf.from}" title="From date">
          <input class="erp-input" type="date" id="pdRevTo" value="${rf.to}" title="To date">
          <button class="util-btn" type="button" id="pdRevReset">Reset</button>
        </div>
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr>${thSort('pdRev', 'date', 'Date')}<th>Receipt</th>${thSort('pdRev', 'type', 'Type')}${thSort('pdRev', 'method', 'Method & Note')}${thSort('pdRev', 'amount', 'Amount', true)}<th class="num">Actions</th></tr></thead>
            <tbody>
              ${revPg.items.length ? revPg.items.map((c) => `
                <tr>
                  <td class="mono">${c.date}</td>
                  <td class="mono">${c.id}</td>
                  <td><span class="badge ${c.type === 'Advance' ? 'accent' : 'pos'}">${c.type}</span></td>
                  <td>${esc(c.method)}<div style="font-size:11px;color:var(--ink-muted);">${esc(c.note)}</div></td>
                  <td class="num pos"><strong>${fmtBDT(c.amount)}</strong></td>
                  <td class="num">
                    <div class="action-group">
                      <button class="row-btn" type="button" data-print-receipt="${c.id}">A4 Receipt</button>
                      <button class="row-btn" type="button" data-edit-rec="clientPayment:${c.id}" ${!can('projects', 'edit') ? 'disabled' : ''}>Edit</button>
                    </div>
                  </td>
                </tr>
              `).join('') : `<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--ink-muted);">No matching revenue installments.</td></tr>`}
            </tbody>
            <tfoot><tr><td colspan="4">Filtered Receipts Total (${revRows.length})</td><td class="num pos">${fmtBDT(revRows.reduce((s, r) => s + r.amount, 0))}</td><td></td></tr></tfoot>
          </table>
        </div>
        ${pagerHTML('pdRev', revPg)}
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>Project Expenditure Ledger (Materials, Labor &amp; Site Payroll)</h2>
          <div class="action-group">
            <button class="row-btn" type="button" id="pdExpModeItem" style="${ef.mode === 'itemized' ? 'border-color:var(--accent);color:var(--accent);font-weight:600;' : ''}">Dated Entries (${filtExp.length})</button>
            <button class="row-btn" type="button" id="pdExpModeGrp" style="${ef.mode === 'grouped' ? 'border-color:var(--accent);color:var(--accent);font-weight:600;' : ''}">Grouped by Work Head</button>
          </div>
        </div>
        <div class="toolbar" style="margin:0;border:none;border-bottom:1px solid var(--border-hairline);border-radius:0;">
          <div class="search-box" style="flex:1 1 170px;">
            <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="search" id="pdExpQ" value="${esc(ef.q)}" placeholder="Fuzzy search work head, material, mistri, supplier…">
          </div>
          <select class="erp-select" id="pdExpHead">
            <option value="all">All Work Heads</option>
            ${expHeads.map((h) => `<option value="${esc(h)}" ${ef.head === h ? 'selected' : ''}>${esc(h)}</option>`).join('')}
          </select>
          <select class="erp-select" id="pdExpSource">
            <option value="all">All Sources</option>
            ${['Site Expense', 'Site Purchase', 'HR Salary'].map((src) => `<option value="${src}" ${ef.source === src ? 'selected' : ''}>${src}</option>`).join('')}
          </select>
          <input class="erp-input" type="date" id="pdExpFrom" value="${ef.from}" title="From date">
          <input class="erp-input" type="date" id="pdExpTo" value="${ef.to}" title="To date">
          <button class="util-btn" type="button" id="pdExpReset">Reset</button>
        </div>
        <div class="table-scroll">
          ${ef.mode === 'itemized' ? `
            <table class="ledger">
              <thead><tr>${thSort('pdExp', 'date', 'Date')}${thSort('pdExp', 'label', 'Work Head → Sub-Category')}${thSort('pdExp', 'source', 'Source')}<th>Description / Paid To</th>${thSort('pdExp', 'amount', 'Amount', true)}</tr></thead>
              <tbody>
                ${expPg.items.length ? expPg.items.map((r) => `
                  <tr>
                    <td class="mono">${r.date}</td>
                    <td><strong>${esc(r.label)}</strong></td>
                    <td><span class="badge ${r.source === 'Site Purchase' ? 'accent' : r.source === 'HR Salary' ? 'warn' : ''}">${esc(r.source)}</span></td>
                    <td style="font-size:12.5px;">${esc(r.desc)}</td>
                    <td class="num"><strong>${fmtBDT(r.amount)}</strong></td>
                  </tr>
                `).join('') : `<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--ink-muted);">No expenditure entries match the current filters.</td></tr>`}
              </tbody>
              <tfoot><tr><td colspan="4">Filtered Project Cost (${filtExp.length} entries)</td><td class="num">${fmtBDT(expFilteredTotal)}</td></tr></tfoot>
            </table>
          ` : `
            <table class="ledger">
              <thead><tr>${thSort('pdExpGrp', 'label', 'Work Head → Sub-Category')}${thSort('pdExpGrp', 'amount', 'Total Amount', true)}</tr></thead>
              <tbody>
                ${groupedRows.length ? groupedRows.map((r) => `<tr><td>${esc(r.label)}</td><td class="num"><strong>${fmtBDT(r.amount)}</strong></td></tr>`).join('') : `<tr><td colspan="2" style="text-align:center;padding:20px;color:var(--ink-muted);">No costs match the current filters.</td></tr>`}
              </tbody>
              <tfoot><tr><td>Filtered Project Cost</td><td class="num">${fmtBDT(expFilteredTotal)}</td></tr></tfoot>
            </table>
          `}
        </div>
        ${ef.mode === 'itemized' ? pagerHTML('pdExp', expPg) : ''}
      </div>
    `;

    bindSearchInput('pdRevQ', (v) => { state.filters.pdRev.q = v; state.page.pdRev = 1; renderProjectDetail(); });
    ['pdRevType:type', 'pdRevMethod:method', 'pdRevFrom:from', 'pdRevTo:to'].forEach((pair) => {
      const [id, k] = pair.split(':');
      document.getElementById(id).addEventListener('change', (e) => { state.filters.pdRev[k] = e.target.value; state.page.pdRev = 1; renderProjectDetail(); });
    });
    document.getElementById('pdRevReset').addEventListener('click', () => { state.filters.pdRev = { q: '', type: 'all', method: 'all', from: '', to: '' }; state.page.pdRev = 1; renderProjectDetail(); });

    bindSearchInput('pdExpQ', (v) => { state.filters.pdExp.q = v; state.page.pdExp = 1; renderProjectDetail(); });
    ['pdExpHead:head', 'pdExpSource:source', 'pdExpFrom:from', 'pdExpTo:to'].forEach((pair) => {
      const [id, k] = pair.split(':');
      document.getElementById(id).addEventListener('change', (e) => { state.filters.pdExp[k] = e.target.value; state.page.pdExp = 1; renderProjectDetail(); });
    });
    document.getElementById('pdExpReset').addEventListener('click', () => { state.filters.pdExp = { q: '', head: 'all', source: 'all', from: '', to: '', mode: state.filters.pdExp.mode }; state.page.pdExp = 1; renderProjectDetail(); });
    document.getElementById('pdExpModeItem').addEventListener('click', () => { state.filters.pdExp.mode = 'itemized'; renderProjectDetail(); });
    document.getElementById('pdExpModeGrp').addEventListener('click', () => { state.filters.pdExp.mode = 'grouped'; renderProjectDetail(); });
  }

  function renderClientPayments() {
    const f = state.filters.clientPayments;
    let usedFuzzy = false;
    const filtered = state.clientPayments.filter((c) => {
      const p = getProject(c.projectId);
      const ci = p ? projectClientInfo(p) : { id: '', name: '—', phone: '' };
      if (f.clientId !== 'all' && ci.id !== f.clientId) return false;
      if (f.projectId !== 'all' && c.projectId !== f.projectId) return false;
      if (f.type !== 'all' && c.type !== f.type) return false;
      if (f.method !== 'all' && c.method !== f.method) return false;
      if (f.from && c.date < f.from) return false;
      if (f.to && c.date > f.to) return false;
      if (f.q) {
        const res = fuzzyScore(f.q, `${c.id} ${p?.name || ''} ${ci.name} ${ci.phone} ${c.type} ${c.method} ${c.signatory} ${c.note}`);
        if (!res.matched && !phoneMatches(f.q, ci.phone)) return false;
        if (!res.exact) usedFuzzy = true;
      }
      return true;
    });
    const rows = sortRows('clientPayments', filtered, {
      date: (r) => r.date, id: (r) => r.id,
      client: (r) => { const p = getProject(r.projectId); return p ? projectClientInfo(p).name : ''; },
      project: (r) => getProject(r.projectId)?.name || '',
      type: (r) => r.type, amount: (r) => r.amount
    });
    const total = rows.reduce((s, r) => s + r.amount, 0);
    const pg = paginate('clientPayments', rows);
    const projectClients = state.customers.filter((cus) => state.projects.some((p) => p.clientId === cus.id));

    document.getElementById('view-client-payments').innerHTML = `
      <div class="view-head">
        <div><h1>Client Payments &amp; Money Receipts</h1><p class="view-sub">Track contract installments by client, project, payment type, and standardized banking/MFS channel.</p></div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-action="export-client-payments">Export CSV</button>
          <button class="btn-primary" type="button" data-open-form="clientPayment">+ Record Payment</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="cpSearch" value="${esc(f.q)}" placeholder="Fuzzy search client, phone, project, note, 'bkash', 'cheq'…">
        </div>
        <select class="erp-select" id="cpClient">
          <option value="all">All Clients</option>
          ${projectClients.map((cus) => `<option value="${cus.id}" ${f.clientId === cus.id ? 'selected' : ''}>${esc(cus.name)}</option>`).join('')}
        </select>
        <select class="erp-select" id="cpProj">
          <option value="all">All Projects</option>
          ${state.projects.map((p) => `<option value="${p.id}" ${f.projectId === p.id ? 'selected' : ''}>${p.id} · ${esc(projectClientInfo(p).name)}</option>`).join('')}
        </select>
        <select class="erp-select" id="cpType">
          <option value="all">All Types</option>
          ${['Advance', 'Running', 'Final', 'Other'].map((t) => `<option value="${t}" ${f.type === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
        <select class="erp-select" id="cpMethod">
          <option value="all">All Methods</option>
          ${PAYMENT_METHODS.map((m) => `<option value="${m}" ${f.method === m ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
        <input class="erp-input" type="date" id="cpFrom" value="${f.from}" title="From date">
        <input class="erp-input" type="date" id="cpTo" value="${f.to}" title="To date">
        <button class="util-btn" type="button" id="cpReset">Reset</button>
        <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
      </div>

      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr>${thSort('clientPayments', 'date', 'Date')}${thSort('clientPayments', 'id', 'Receipt')}${thSort('clientPayments', 'client', 'Client')}${thSort('clientPayments', 'project', 'Project')}${thSort('clientPayments', 'type', 'Type')}<th>Method &amp; Signatory</th>${thSort('clientPayments', 'amount', 'Amount', true)}<th class="num">Actions</th></tr></thead>
            <tbody>
              ${pg.items.map((c) => {
                const p = getProject(c.projectId);
                const ci = p ? projectClientInfo(p) : { id: '', name: '—', phone: '' };
                return `
                  <tr>
                    <td class="mono">${c.date}</td>
                    <td class="mono">${c.id}</td>
                    <td class="${ci.id ? 'clickable' : ''}" ${ci.id ? `data-open-client="${esc(ci.id)}"` : ''}><strong>${esc(ci.name)}</strong><div class="mono" style="font-size:11px;color:var(--ink-muted);">${esc(ci.phone)}</div></td>
                    <td><strong>${esc(p?.name || c.projectId)}</strong><div style="font-size:11px;color:var(--ink-muted);">${esc(c.note)}</div></td>
                    <td><span class="badge ${c.type === 'Advance' ? 'accent' : 'pos'}">${c.type}</span></td>
                    <td>${esc(c.method)}<div style="font-size:11px;color:var(--ink-muted);">${esc(c.signatory)}</div></td>
                    <td class="num pos"><strong>${fmtBDT(c.amount)}</strong></td>
                    <td class="num">
                      <div class="action-group">
                        <button class="row-btn" type="button" data-print-receipt="${c.id}">A4</button>
                        <button class="row-btn" type="button" data-edit-rec="clientPayment:${c.id}" ${!can('projects', 'edit') ? 'disabled' : ''}>Edit</button>
                        <button class="row-btn danger" type="button" data-del-rec="clientPayment:${c.id}" ${!can('projects', 'delete') ? 'disabled' : ''}>Delete</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot><tr><td colspan="6">Total for active filters (${rows.length} receipts)</td><td class="num pos">${fmtBDT(total)}</td><td></td></tr></tfoot>
          </table>
        </div>
        ${pagerHTML('clientPayments', pg)}
      </div>
    `;

    bindSearchInput('cpSearch', (v) => { state.filters.clientPayments.q = v; state.page.clientPayments = 1; renderClientPayments(); });
    ['cpClient:clientId', 'cpProj:projectId', 'cpType:type', 'cpMethod:method', 'cpFrom:from', 'cpTo:to'].forEach((pair) => {
      const [id, key] = pair.split(':');
      document.getElementById(id).addEventListener('change', (e) => { state.filters.clientPayments[key] = e.target.value; state.page.clientPayments = 1; renderClientPayments(); });
    });
    document.getElementById('cpReset').addEventListener('click', () => { state.filters.clientPayments = { q: '', clientId: 'all', projectId: 'all', type: 'all', method: 'all', from: '', to: '' }; state.page.clientPayments = 1; renderClientPayments(); });
  }

  function renderPurchases() {
    const f = state.filters.purchases;
    let usedFuzzy = false;
    const filtered = state.purchases.filter((p) => {
      const sup = getSupplier(p.supplierId);
      const proj = p.projectId ? getProject(p.projectId) : null;
      const matNames = p.items.map((it) => getMaterial(it.materialId)?.name || '').join(' ');
      if (f.projectId === 'stock' && p.projectId) return false;
      if (f.projectId !== 'all' && f.projectId !== 'stock' && p.projectId !== f.projectId) return false;
      if (f.supplierId !== 'all' && p.supplierId !== f.supplierId) return false;
      if (f.from && p.date < f.from) return false;
      if (f.to && p.date > f.to) return false;
      if (f.q) {
        const res = fuzzyScore(f.q, `${p.id} ${sup?.name || ''} ${proj?.name || 'warehouse stock'} ${p.category} ${matNames} ${p.notes}`);
        if (!res.matched) return false;
        if (!res.exact) usedFuzzy = true;
      }
      return true;
    });

    const rows = sortRows('purchases', filtered, {
      date: (r) => r.date, id: (r) => r.id, supplier: (r) => getSupplier(r.supplierId)?.name || '',
      amount: (r) => purchaseTotal(r)
    });
    const pg = paginate('purchases', rows);

    document.getElementById('view-purchases').innerHTML = `
      <div class="view-head">
        <div><h1>Purchases &amp; Material Procurement</h1><p class="view-sub">Buy directly for a site project or into Central Warehouse stock. Protected by atomic stock delete-blocker.</p></div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-action="export-purchases">Export CSV</button>
          <button class="btn-primary" type="button" data-open-form="purchase">+ New Purchase</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="purSearch" value="${esc(f.q)}" placeholder="Fuzzy search material ('sylht', 'semnt', 'guna', 'khoa'), invoice, supplier…">
        </div>
        <select class="erp-select" id="purProj">
          <option value="all">All Scopes</option>
          <option value="stock" ${f.projectId === 'stock' ? 'selected' : ''}>Warehouse Stock Only</option>
          ${state.projects.map((p) => `<option value="${p.id}" ${f.projectId === p.id ? 'selected' : ''}>${p.id} · ${esc(p.client)}</option>`).join('')}
        </select>
        <select class="erp-select" id="purSup">
          <option value="all">All Suppliers</option>
          ${state.suppliers.map((s) => `<option value="${s.id}" ${f.supplierId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
        </select>
        <input class="erp-input" type="date" id="purFrom" value="${f.from}" title="From date">
        <input class="erp-input" type="date" id="purTo" value="${f.to}" title="To date">
        <button class="util-btn" type="button" id="purReset">Reset</button>
        <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
      </div>

      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr>${thSort('purchases', 'date', 'Date')}${thSort('purchases', 'id', 'Invoice')}${thSort('purchases', 'supplier', 'Supplier')}<th>Scope &amp; Items</th>${thSort('purchases', 'amount', 'Total', true)}<th class="num">Actions</th></tr></thead>
            <tbody>
              ${pg.items.map((p) => {
                const sup = getSupplier(p.supplierId);
                const proj = p.projectId ? getProject(p.projectId) : null;
                const itemSummary = p.items.map((it) => `${getMaterial(it.materialId)?.name} (${it.qty})`).join(', ');
                return `
                  <tr>
                    <td class="mono">${p.date}</td>
                    <td class="mono">${p.id}</td>
                    <td><strong>${esc(sup?.name)}</strong></td>
                    <td>
                      <span class="badge ${proj ? 'accent' : ''}">${proj ? `${proj.id} · ${esc(p.category || 'Site')}` : 'Central Warehouse Stock'}</span>
                      <div style="font-size:11.5px;color:var(--ink-muted);margin-top:3px;">${esc(itemSummary)}</div>
                    </td>
                    <td class="num"><strong>${fmtBDT(purchaseTotal(p))}</strong></td>
                    <td class="num">
                      <div class="action-group">
                        <button class="row-btn" type="button" data-edit-rec="purchase:${p.id}" ${!can('procurement', 'edit') ? 'disabled' : ''}>Edit</button>
                        <button class="row-btn danger" type="button" data-del-rec="purchase:${p.id}" ${!can('procurement', 'delete') ? 'disabled' : ''}>Delete</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot><tr><td colspan="4">Total Purchases (${rows.length})</td><td class="num">${fmtBDT(rows.reduce((s, p) => s + purchaseTotal(p), 0))}</td><td></td></tr></tfoot>
          </table>
        </div>
        ${pagerHTML('purchases', pg)}
      </div>
    `;

    bindSearchInput('purSearch', (v) => { state.filters.purchases.q = v; renderPurchases(); });
    document.getElementById('purProj').addEventListener('change', (e) => { state.filters.purchases.projectId = e.target.value; renderPurchases(); });
    document.getElementById('purSup').addEventListener('change', (e) => { state.filters.purchases.supplierId = e.target.value; renderPurchases(); });
    document.getElementById('purFrom').addEventListener('change', (e) => { state.filters.purchases.from = e.target.value; renderPurchases(); });
    document.getElementById('purTo').addEventListener('change', (e) => { state.filters.purchases.to = e.target.value; renderPurchases(); });
    document.getElementById('purReset').addEventListener('click', () => { state.filters.purchases = { q: '', projectId: 'all', supplierId: 'all', from: '', to: '' }; renderPurchases(); });
  }

  function renderStock() {
    const f = state.filters.stock;
    const salesOn = !!state.settings.enableMaterialSales;
    let usedFuzzy = false;
    const raw = computeStockRows().filter((r) => {
      if (!f.showZero && r.inStock <= 0) return false;
      if (f.lowOnly && r.inStock >= state.settings.lowStockThreshold) return false;
      if (f.q) {
        const res = fuzzyScore(f.q, `${r.name} ${r.unit} ${r.workHead}`);
        if (!res.matched) return false;
        if (!res.exact) usedFuzzy = true;
      }
      return true;
    });
    const rows = sortRows('stock', raw, {
      name: (r) => r.name, bought: (r) => r.boughtQty, sold: (r) => r.soldQty,
      inStock: (r) => r.inStock, avgRate: (r) => r.avgRate, value: (r) => r.value
    });
    const pg = paginate('stock', rows);

    document.getElementById('view-stock').innerHTML = `
      <div class="view-head">
        <div><h1>Warehouse Stock Ledger</h1><p class="view-sub">Weighted-average valuation across all SDDL civil materials (Rod, Cement, Stone, Brick Chips, Bricks, Sylhet/Local/Vite Sand, 22 No. Guna).</p></div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-action="export-stock">Export CSV</button>
          ${salesOn ? `<button class="util-btn" type="button" data-open-form="sale">Sell Stock</button>` : ''}
          <button class="btn-primary" type="button" data-open-form="purchase">+ Buy Stock</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="stkSearch" value="${esc(f.q)}" placeholder="Fuzzy search material (try 'sylht', 'vitay', 'bhiti', 'khoa', 'semnt', 'guna')…">
        </div>
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--ink-secondary);"><input type="checkbox" id="stkLow" ${f.lowOnly ? 'checked' : ''}> Low-stock only (&lt; ${state.settings.lowStockThreshold})</label>
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--ink-secondary);"><input type="checkbox" id="stkZero" ${f.showZero ? 'checked' : ''}> Include zero</label>
        <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
      </div>

      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead>
              <tr>
                ${thSort('stock', 'name', 'Material')}
                <th>Unit</th>
                ${thSort('stock', 'bought', 'Bought', true)}
                ${salesOn ? thSort('stock', 'sold', 'Sold', true) : ''}
                ${thSort('stock', 'inStock', 'In Stock', true)}
                ${thSort('stock', 'avgRate', 'Weighted Avg Rate', true)}
                ${thSort('stock', 'value', 'Stock Value', true)}
              </tr>
            </thead>
            <tbody>
              ${pg.items.map((r) => `
                <tr>
                  <td><strong>${esc(r.name)}</strong></td>
                  <td class="mono">${esc(r.unit)}</td>
                  <td class="num">${fmtQty(r.boughtQty)}</td>
                  ${salesOn ? `<td class="num">${fmtQty(r.soldQty)}</td>` : ''}
                  <td class="num ${r.inStock < state.settings.lowStockThreshold ? 'warn' : 'pos'}"><strong>${fmtQty(r.inStock)}</strong></td>
                  <td class="num">${fmtBDT(r.avgRate)}</td>
                  <td class="num"><strong>${fmtBDT(r.value)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot><tr><td colspan="${salesOn ? 6 : 5}">Total Warehouse Stock Valuation (${rows.length} items)</td><td class="num">${fmtBDT(rows.reduce((s, r) => s + r.value, 0))}</td></tr></tfoot>
          </table>
        </div>
        ${pagerHTML('stock', pg)}
      </div>
    `;

    bindSearchInput('stkSearch', (v) => { state.filters.stock.q = v; renderStock(); });
    document.getElementById('stkLow').addEventListener('change', (e) => { state.filters.stock.lowOnly = e.target.checked; renderStock(); });
    document.getElementById('stkZero').addEventListener('change', (e) => { state.filters.stock.showZero = e.target.checked; renderStock(); });
  }

  function renderSupplierPayments() {
    const f = state.filters.supplierPayments;
    let usedFuzzy = false;
    const filtered = state.supplierPayments.filter((sp) => {
      const sup = getSupplier(sp.supplierId);
      if (f.supplierId !== 'all' && sp.supplierId !== f.supplierId) return false;
      if (f.method !== 'all' && sp.method !== f.method) return false;
      if (f.from && sp.date < f.from) return false;
      if (f.to && sp.date > f.to) return false;
      if (f.q) {
        const res = fuzzyScore(f.q, `${sp.id} ${sup?.name || ''} ${sp.purchaseId} ${sp.method} ${sp.note}`);
        if (!res.matched) return false;
        if (!res.exact) usedFuzzy = true;
      }
      return true;
    });
    const rows = sortRows('supplierPayments', filtered, {
      date: (r) => r.date, supplier: (r) => getSupplier(r.supplierId)?.name || '', amount: (r) => r.amount
    });
    const pg = paginate('supplierPayments', rows);

    document.getElementById('view-supplier-payments').innerHTML = `
      <div class="view-head">
        <div><h1>Supplier Payments</h1><p class="view-sub">Disbursements to material vendors against purchase invoices.</p></div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-action="export-supplier-payments">Export CSV</button>
          <button class="btn-primary" type="button" data-open-form="supplierPayment">+ Pay Supplier</button>
        </div>
      </div>
      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="spSearch" value="${esc(f.q)}" placeholder="Fuzzy search supplier, invoice, method…">
        </div>
        <select class="erp-select" id="spSup">
          <option value="all">All Suppliers</option>
          ${state.suppliers.map((s) => `<option value="${s.id}" ${f.supplierId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
        </select>
        <select class="erp-select" id="spMethod">
          <option value="all">All Methods</option>
          ${PAYMENT_METHODS.map((m) => `<option value="${m}" ${f.method === m ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
        <input class="erp-input" type="date" id="spFrom" value="${f.from}" title="From date">
        <input class="erp-input" type="date" id="spTo" value="${f.to}" title="To date">
        <button class="util-btn" type="button" id="spReset">Reset</button>
        <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
      </div>
      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr>${thSort('supplierPayments', 'date', 'Date')}${thSort('supplierPayments', 'supplier', 'Supplier')}<th>Against Purchase</th><th>Method</th><th>Note</th>${thSort('supplierPayments', 'amount', 'Amount', true)}<th class="num">Actions</th></tr></thead>
            <tbody>
              ${pg.items.map((sp) => `
                <tr>
                  <td class="mono">${sp.date}</td>
                  <td><strong>${esc(getSupplier(sp.supplierId)?.name)}</strong></td>
                  <td class="mono">${sp.purchaseId || '—'}</td>
                  <td>${esc(sp.method)}</td>
                  <td>${esc(sp.note)}</td>
                  <td class="num"><strong>${fmtBDT(sp.amount)}</strong></td>
                  <td class="num">
                    <div class="action-group">
                      <button class="row-btn" type="button" data-edit-rec="supplierPayment:${sp.id}" ${!can('procurement', 'edit') ? 'disabled' : ''}>Edit</button>
                      <button class="row-btn danger" type="button" data-del-rec="supplierPayment:${sp.id}" ${!can('procurement', 'delete') ? 'disabled' : ''}>Delete</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot><tr><td colspan="5">Total Paid to Suppliers (${rows.length})</td><td class="num">${fmtBDT(rows.reduce((s, r) => s + r.amount, 0))}</td><td></td></tr></tfoot>
          </table>
        </div>
        ${pagerHTML('supplierPayments', pg)}
      </div>
    `;

    bindSearchInput('spSearch', (v) => { state.filters.supplierPayments.q = v; renderSupplierPayments(); });
    ['spSup:supplierId', 'spMethod:method', 'spFrom:from', 'spTo:to'].forEach((p) => {
      const [id, k] = p.split(':');
      document.getElementById(id).addEventListener('change', (e) => { state.filters.supplierPayments[k] = e.target.value; renderSupplierPayments(); });
    });
    document.getElementById('spReset').addEventListener('click', () => { state.filters.supplierPayments = { q: '', supplierId: 'all', method: 'all', from: '', to: '' }; renderSupplierPayments(); });
  }

  function renderSales() {
    const f = state.filters.sales;
    let usedFuzzy = false;
    const filtered = state.sales.filter((s) => {
      const cus = getCustomer(s.customerId);
      const due = saleDue(s);
      if (f.customerId !== 'all' && s.customerId !== f.customerId) return false;
      if (f.status === 'due' && due <= 0) return false;
      if (f.status === 'paid' && due > 0) return false;
      if (f.from && s.date < f.from) return false;
      if (f.to && s.date > f.to) return false;
      if (f.q) {
        const mats = s.items.map((it) => getMaterial(it.materialId)?.name || '').join(' ');
        const res = fuzzyScore(f.q, `${s.id} ${cus?.name || ''} ${mats} ${s.notes}`);
        if (!res.matched) return false;
        if (!res.exact) usedFuzzy = true;
      }
      return true;
    });
    const rows = sortRows('sales', filtered, {
      date: (r) => r.date, id: (r) => r.id, customer: (r) => getCustomer(r.customerId)?.name || '',
      net: (r) => saleNet(r), received: (r) => saleReceived(r), due: (r) => saleDue(r)
    });
    const pg = paginate('sales', rows);

    document.getElementById('view-sales').innerHTML = `
      <div class="view-head">
        <div><h1>Material Sales (Integrated with Stock &amp; Cashflow)</h1><p class="view-sub">Enforces <code>tracks_stock</code> live against warehouse inventory and feeds directly into Company Cashflow.</p></div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-action="export-sales">Export CSV</button>
          <button class="btn-primary" type="button" data-open-form="sale">+ New Sale</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="salSearch" value="${esc(f.q)}" placeholder="Fuzzy search customer, material, ref…">
        </div>
        <select class="erp-select" id="salCus">
          <option value="all">All Customers</option>
          ${state.customers.map((c) => `<option value="${c.id}" ${f.customerId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
        <select class="erp-select" id="salStatus">
          <option value="all" ${f.status === 'all' ? 'selected' : ''}>All Payment States</option>
          <option value="due" ${f.status === 'due' ? 'selected' : ''}>Has Due Balance</option>
          <option value="paid" ${f.status === 'paid' ? 'selected' : ''}>Fully Paid</option>
        </select>
        <input class="erp-input" type="date" id="salFrom" value="${f.from}" title="From date">
        <input class="erp-input" type="date" id="salTo" value="${f.to}" title="To date">
        <button class="util-btn" type="button" id="salReset">Reset</button>
        <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
      </div>

      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr>${thSort('sales', 'date', 'Date')}${thSort('sales', 'id', 'Ref')}${thSort('sales', 'customer', 'Customer')}<th>Items Sold</th>${thSort('sales', 'net', 'Net', true)}${thSort('sales', 'received', 'Received', true)}${thSort('sales', 'due', 'Due', true)}<th class="num">Actions</th></tr></thead>
            <tbody>
              ${pg.items.map((s) => {
                const due = saleDue(s);
                const mats = s.items.map((it) => `${getMaterial(it.materialId)?.name} (${it.qty})`).join(', ');
                return `
                  <tr>
                    <td class="mono">${s.date}</td>
                    <td class="mono">${s.id}</td>
                    <td><strong>${esc(getCustomer(s.customerId)?.name)}</strong></td>
                    <td>${esc(mats)}</td>
                    <td class="num">${fmtBDT(saleNet(s))}</td>
                    <td class="num pos">${fmtBDT(saleReceived(s))}</td>
                    <td class="num ${due > 0 ? 'neg' : 'pos'}"><strong>${fmtBDT(due)}</strong></td>
                    <td class="num">
                      <div class="action-group">
                        ${due > 0 ? `<button class="row-btn" type="button" data-collect-sale="${s.id}">+ Collect</button>` : `<span class="badge pos">Settled</span>`}
                        <button class="row-btn" type="button" data-edit-rec="sale:${s.id}" ${!can('sales', 'edit') ? 'disabled' : ''}>Edit</button>
                        <button class="row-btn danger" type="button" data-del-rec="sale:${s.id}" ${!can('sales', 'delete') ? 'disabled' : ''}>Delete</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot><tr><td colspan="4">Totals (${rows.length} sales)</td><td class="num">${fmtBDT(rows.reduce((a, s) => a + saleNet(s), 0))}</td><td class="num pos">${fmtBDT(rows.reduce((a, s) => a + saleReceived(s), 0))}</td><td class="num">${fmtBDT(rows.reduce((a, s) => a + saleDue(s), 0))}</td><td></td></tr></tfoot>
          </table>
        </div>
        ${pagerHTML('sales', pg)}
      </div>
    `;

    bindSearchInput('salSearch', (v) => { state.filters.sales.q = v; renderSales(); });
    ['salCus:customerId', 'salStatus:status', 'salFrom:from', 'salTo:to'].forEach((p) => {
      const [id, k] = p.split(':');
      document.getElementById(id).addEventListener('change', (e) => { state.filters.sales[k] = e.target.value; renderSales(); });
    });
    document.getElementById('salReset').addEventListener('click', () => { state.filters.sales = { q: '', customerId: 'all', status: 'all', from: '', to: '' }; renderSales(); });
  }

  function renderProjectExpenses() {
    const f = state.filters.projectExpenses;
    let usedFuzzy = false;
    const allHeads = [...Object.keys(EXPENSE_TREE.project), ...Object.keys(EXPENSE_TREE.direct)];
    const filtered = state.projectExpenses.filter((e) => {
      const p = getProject(e.projectId);
      if (f.projectId !== 'all' && e.projectId !== f.projectId) return false;
      if (f.workHead !== 'all' && e.parent !== f.workHead) return false;
      if (f.method !== 'all' && e.method !== f.method) return false;
      if (f.from && e.date < f.from) return false;
      if (f.to && e.date > f.to) return false;
      if (f.q) {
        const res = fuzzyScore(f.q, `${p?.name || ''} ${e.parent} ${e.child} ${e.desc} ${e.paidTo} ${e.method}`);
        if (!res.matched) return false;
        if (!res.exact) usedFuzzy = true;
      }
      return true;
    });
    const rows = sortRows('projectExpenses', filtered, {
      date: (r) => r.date, project: (r) => getProject(r.projectId)?.name || '',
      head: (r) => `${r.parent} ${r.child}`, amount: (r) => r.amount
    });
    const pg = paginate('projectExpenses', rows);

    document.getElementById('view-project-expenses').innerHTML = `
      <div class="view-head">
        <div><h1>Project Expenses &amp; Site Labor (Mistri)</h1><p class="view-sub">2-level Work Head tracking (Civil, Electrical, Plumbing, Tiles, Paint, Carpenter, Thai + S.S., Grill, Piling &amp; Design).</p></div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-action="export-project-expenses">Export CSV</button>
          <button class="btn-primary" type="button" data-open-form="projectExpense">+ New Expense / Labor</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="peSearch" value="${esc(f.q)}" placeholder="Fuzzy search (try 'mestion', 'mistri', 'guna', 'electrcal', 'pluming', 'pilling')…">
        </div>
        <select class="erp-select" id="peProj">
          <option value="all">All Projects</option>
          ${state.projects.map((p) => `<option value="${p.id}" ${f.projectId === p.id ? 'selected' : ''}>${p.id} · ${esc(p.client)}</option>`).join('')}
        </select>
        <select class="erp-select" id="peHead">
          <option value="all">All Work Heads</option>
          ${allHeads.map((h) => `<option value="${h}" ${f.workHead === h ? 'selected' : ''}>${esc(h)}</option>`).join('')}
        </select>
        <select class="erp-select" id="peMethod">
          <option value="all">All Methods</option>
          ${PAYMENT_METHODS.map((m) => `<option value="${m}" ${f.method === m ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
        <input class="erp-input" type="date" id="peFrom" value="${f.from}" title="From date">
        <input class="erp-input" type="date" id="peTo" value="${f.to}" title="To date">
        <button class="util-btn" type="button" id="peReset">Reset</button>
        <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
      </div>

      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr>${thSort('projectExpenses', 'date', 'Date')}${thSort('projectExpenses', 'project', 'Project')}${thSort('projectExpenses', 'head', 'Work Head → Leaf')}<th>Description &amp; Paid To</th><th>Method</th>${thSort('projectExpenses', 'amount', 'Amount', true)}<th class="num">Actions</th></tr></thead>
            <tbody>
              ${pg.items.map((e) => `
                <tr>
                  <td class="mono">${e.date}</td>
                  <td><strong>${esc(getProject(e.projectId)?.name)}</strong></td>
                  <td><span class="badge accent">${esc(e.parent)}</span> → <strong>${esc(e.child)}</strong></td>
                  <td>${esc(e.desc)}<div style="font-size:11px;color:var(--ink-muted);">Paid to: ${esc(e.paidTo)}</div></td>
                  <td>${esc(e.method)}</td>
                  <td class="num"><strong>${fmtBDT(e.amount)}</strong></td>
                  <td class="num">
                    <div class="action-group">
                      <button class="row-btn" type="button" data-edit-rec="projectExpense:${e.id}" ${!can('expenses', 'edit') ? 'disabled' : ''}>Edit</button>
                      <button class="row-btn danger" type="button" data-del-rec="projectExpense:${e.id}" ${!can('expenses', 'delete') ? 'disabled' : ''}>Delete</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot><tr><td colspan="5">Total Site &amp; Direct Expenses (${rows.length})</td><td class="num">${fmtBDT(rows.reduce((s, r) => s + r.amount, 0))}</td><td></td></tr></tfoot>
          </table>
        </div>
        ${pagerHTML('projectExpenses', pg)}
      </div>
    `;

    bindSearchInput('peSearch', (v) => { state.filters.projectExpenses.q = v; renderProjectExpenses(); });
    ['peProj:projectId', 'peHead:workHead', 'peMethod:method', 'peFrom:from', 'peTo:to'].forEach((p) => {
      const [id, k] = p.split(':');
      document.getElementById(id).addEventListener('change', (e) => { state.filters.projectExpenses[k] = e.target.value; renderProjectExpenses(); });
    });
    document.getElementById('peReset').addEventListener('click', () => { state.filters.projectExpenses = { q: '', projectId: 'all', workHead: 'all', method: 'all', from: '', to: '' }; renderProjectExpenses(); });
  }

  function renderOfficeExpenses() {
    const f = state.filters.officeExpenses;
    let usedFuzzy = false;
    const filtered = state.officeExpenses.filter((o) => {
      if (f.office !== 'all' && o.office !== f.office) return false;
      if (f.category !== 'all' && o.category !== f.category) return false;
      if (f.from && o.date < f.from) return false;
      if (f.to && o.date > f.to) return false;
      if (f.q) {
        const res = fuzzyScore(f.q, `${o.office} ${o.category} ${o.desc} ${o.method}`);
        if (!res.matched) return false;
        if (!res.exact) usedFuzzy = true;
      }
      return true;
    });
    const rows = sortRows('officeExpenses', filtered, {
      date: (r) => r.date, office: (r) => r.office, category: (r) => r.category, amount: (r) => r.amount
    });
    const pg = paginate('officeExpenses', rows);

    document.getElementById('view-office-expenses').innerHTML = `
      <div class="view-head">
        <div><h1>Office &amp; Branch Expenses</h1><p class="view-sub">Shariatpur Office, Madaripur Office, and Central Warehouse overhead. Salary rows auto-sync 1:1 from HR and are locked against direct editing.</p></div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-action="export-office-expenses">Export CSV</button>
          <button class="btn-primary" type="button" data-open-form="officeExpense">+ New Office Expense</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="oeSearch" value="${esc(f.q)}" placeholder="Fuzzy search (try 'shariyatpur', 'madaripor', 'godown', 'salry', 'rent')…">
        </div>
        <select class="erp-select" id="oeOffice">
          <option value="all">All Branches</option>
          ${OFFICES.map((o) => `<option value="${o}" ${f.office === o ? 'selected' : ''}>${o}</option>`).join('')}
        </select>
        <select class="erp-select" id="oeCat">
          <option value="all">All Categories</option>
          ${OFFICE_EXP_CATEGORIES.map((c) => `<option value="${c}" ${f.category === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
        <input class="erp-input" type="date" id="oeFrom" value="${f.from}" title="From date">
        <input class="erp-input" type="date" id="oeTo" value="${f.to}" title="To date">
        <button class="util-btn" type="button" id="oeReset">Reset</button>
        <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
      </div>

      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr>${thSort('officeExpenses', 'date', 'Date')}${thSort('officeExpenses', 'office', 'Branch')}${thSort('officeExpenses', 'category', 'Category')}<th>Description</th><th>Method</th>${thSort('officeExpenses', 'amount', 'Amount', true)}<th class="num">Actions</th></tr></thead>
            <tbody>
              ${pg.items.map((o) => `
                <tr>
                  <td class="mono">${o.date}</td>
                  <td><strong>${esc(o.office)}</strong></td>
                  <td><span class="badge ${o.salaryPaymentId ? 'accent' : ''}">${esc(o.category)}</span></td>
                  <td>${esc(o.desc)}</td>
                  <td>${esc(o.method)}</td>
                  <td class="num"><strong>${fmtBDT(o.amount)}</strong></td>
                  <td class="num">
                    ${o.salaryPaymentId
                      ? `<span class="badge warn" title="Edit or delete via HR → Salary Payments (${o.salaryPaymentId})">HR Locked</span>`
                      : `<div class="action-group">
                           <button class="row-btn" type="button" data-edit-rec="officeExpense:${o.id}" ${!can('expenses', 'edit') ? 'disabled' : ''}>Edit</button>
                           <button class="row-btn danger" type="button" data-del-rec="officeExpense:${o.id}" ${!can('expenses', 'delete') ? 'disabled' : ''}>Delete</button>
                         </div>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot><tr><td colspan="5">Total Office Expenses &amp; Synced Salaries (${rows.length})</td><td class="num">${fmtBDT(rows.reduce((s, r) => s + r.amount, 0))}</td><td></td></tr></tfoot>
          </table>
        </div>
        ${pagerHTML('officeExpenses', pg)}
      </div>
    `;

    bindSearchInput('oeSearch', (v) => { state.filters.officeExpenses.q = v; renderOfficeExpenses(); });
    ['oeOffice:office', 'oeCat:category', 'oeFrom:from', 'oeTo:to'].forEach((p) => {
      const [id, k] = p.split(':');
      document.getElementById(id).addEventListener('change', (e) => { state.filters.officeExpenses[k] = e.target.value; renderOfficeExpenses(); });
    });
    document.getElementById('oeReset').addEventListener('click', () => { state.filters.officeExpenses = { q: '', office: 'all', category: 'all', from: '', to: '' }; renderOfficeExpenses(); });
  }

  function renderHR() {
    const f = state.filters.hr;
    const emp = getEmp(state.selectedEmpId) || state.employees[0];
    const es = emp ? empStats(emp) : { paid: 0, adv: 0, payable: 0, netBalance: 0 };

    const tabsHtml = `
      <div class="subtabs" role="tablist">
        <button class="subtab" type="button" data-hr-tab="employees" aria-selected="${state.hrTab === 'employees'}">Employees &amp; Ledger (${state.employees.length})</button>
        <button class="subtab" type="button" data-hr-tab="revisions" aria-selected="${state.hrTab === 'revisions'}">Promotions &amp; Increments (${state.salaryRevisions.length})</button>
        <button class="subtab" type="button" data-hr-tab="payments" aria-selected="${state.hrTab === 'payments'}">Salary Payments (${state.salaryPayments.length})</button>
        <button class="subtab" type="button" data-hr-tab="absences" aria-selected="${state.hrTab === 'absences'}">Absences (${state.absences.length})</button>
        <button class="subtab" type="button" data-hr-tab="adjustments" aria-selected="${state.hrTab === 'adjustments'}">Deductions &amp; Bonuses (${state.adjustments.length})</button>
      </div>
    `;

    let bodyHtml = '';
    if (state.hrTab === 'employees') {
      let usedFuzzy = false;
      const filtered = state.employees.filter((e) => {
        const assign = e.assignType === 'office' ? e.office : (getProject(e.projectId)?.name || e.projectId);
        if (f.assign === 'office' && e.assignType !== 'office') return false;
        if (f.assign === 'project' && e.assignType !== 'project') return false;
        if (f.q) {
          const res = fuzzyScore(f.q, `${e.name} ${e.designation} ${assign} ${e.phone}`);
          if (!res.matched) return false;
          if (!res.exact) usedFuzzy = true;
        }
        return true;
      });
      const rows = sortRows('hrEmp', filtered, {
        name: (r) => r.name, joining: (r) => r.joining, salary: (r) => r.salary, balance: (r) => empStats(r).netBalance
      });
      const pg = paginate('hrEmp', rows);

      bodyHtml = `
        <div class="toolbar">
          <div class="search-box">
            <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="search" id="hrSearch" value="${esc(f.q)}" placeholder="Fuzzy search employee, designation, branch (e.g. 'shariyatpur', 'engneer')…">
          </div>
          <select class="erp-select" id="hrAssign">
            <option value="all" ${f.assign === 'all' ? 'selected' : ''}>All Assignments</option>
            <option value="office" ${f.assign === 'office' ? 'selected' : ''}>Office Staff Only</option>
            <option value="project" ${f.assign === 'project' ? 'selected' : ''}>Site Project Staff Only</option>
          </select>
          <button class="util-btn" type="button" data-open-form="absence">+ Log Absence</button>
          <button class="util-btn" type="button" data-open-form="adjustment">+ Deduction / Bonus</button>
          <button class="btn-primary" type="button" data-open-form="salaryPayment">+ Pay Salary / Advance</button>
          <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
        </div>

        <div class="panel">
          <div class="panel-head"><h2>Employee Directory (Strict Office XOR Project Assignment)</h2><span class="panel-meta">CLICK ROW TO INSPECT LEDGER</span></div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr>${thSort('hrEmp', 'name', 'Employee')}<th>Assignment (XOR)</th>${thSort('hrEmp', 'joining', 'Joined')}${thSort('hrEmp', 'salary', 'Monthly Salary', true)}<th class="num">Paid + Adv</th>${thSort('hrEmp', 'balance', 'Net Balance', true)}<th class="num">Actions</th></tr></thead>
              <tbody>
                ${pg.items.map((e) => {
                  const st = empStats(e);
                  const assign = e.assignType === 'office' ? `Office · ${e.office}` : `Project · ${e.projectId}`;
                  return `
                    <tr style="${emp && e.id === emp.id ? 'background:var(--accent-soft);' : ''}">
                      <td class="clickable" data-select-emp="${e.id}"><strong>${esc(e.name)}</strong><div style="font-size:11px;color:var(--ink-muted);">${esc(e.designation)} · ${esc(e.phone)}</div></td>
                      <td><span class="badge ${e.assignType === 'project' ? 'accent' : ''}">${esc(assign)}</span></td>
                      <td class="mono">${e.joining}</td>
                      <td class="num">${fmtBDT(e.salary)}</td>
                      <td class="num">${fmtBDT(st.paid + st.adv)}</td>
                      <td class="num ${st.netBalance >= 0 ? 'pos' : 'warn'}"><strong>${fmtBDT(st.netBalance)}</strong></td>
                      <td class="num">
                        <div class="action-group">
                          <button class="row-btn" type="button" data-open-form="salaryRevision" data-preset-emp="${e.id}" ${!can('hr', 'edit') ? 'disabled' : ''}>Promote / Raise</button>
                          <button class="row-btn" type="button" data-edit-rec="employee:${e.id}" ${!can('hr', 'edit') ? 'disabled' : ''}>Edit</button>
                          <button class="row-btn danger" type="button" data-del-rec="employee:${e.id}" ${!can('hr', 'delete') ? 'disabled' : ''}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          ${pagerHTML('hrEmp', pg)}
        </div>

        ${emp ? `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-label"><span>Selected Staff</span></div><div class="kpi-val" style="font-size:15px;">${esc(emp.name)}</div><div class="kpi-note">${emp.assignType === 'office' ? emp.office : `Project ${emp.projectId}`}</div></div>
          <div class="kpi-card"><div class="kpi-label"><span>Earned to Date</span></div><div class="kpi-val">${fmtBDT(emp.earned)}</div><div class="kpi-note">Daily prorated</div></div>
          <div class="kpi-card"><div class="kpi-label"><span>Absences &amp; Ded.</span></div><div class="kpi-val neg">− ${fmtBDT(emp.absenceDed + emp.adjDed)}</div><div class="kpi-note">Bonuses: + ${fmtBDT(emp.bonus)}</div></div>
          <div class="kpi-card"><div class="kpi-label"><span>Paid + Advances</span></div><div class="kpi-val">${fmtBDT(es.paid + es.adv)}</div><div class="kpi-note">Salary ${fmtBDT(es.paid)} · Adv ${fmtBDT(es.adv)}</div></div>
          <div class="kpi-card accent-pos"><div class="kpi-label"><span>Net Balance</span><span class="badge ${es.netBalance >= 0 ? 'pos' : 'warn'}">${es.netBalance >= 0 ? 'PAYABLE' : 'ADVANCE'}</span></div><div class="kpi-val ${es.netBalance >= 0 ? 'pos' : 'warn'}">${fmtBDT(es.netBalance)}</div></div>
        </div>` : ''}
      `;
    } else if (state.hrTab === 'revisions') {
      const filtered = state.salaryRevisions.filter((r) => {
        if (f.revType !== 'all' && r.type !== f.revType) return false;
        return fuzzyScore(f.revQ, `${getEmp(r.empId)?.name || ''} ${r.type} ${r.prevDesignation} ${r.newDesignation} ${r.reason} ${r.effectiveFrom}`).matched;
      });
      const rows = sortRows('hrRev', filtered, { date: (r) => r.effectiveFrom, delta: (r) => r.newSalary - r.prevSalary, newSalary: (r) => r.newSalary });
      const pg = paginate('hrRev', rows);
      bodyHtml = `
        <div class="toolbar">
          <div class="search-box"><svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input type="search" id="hrRevQ" value="${esc(f.revQ)}" placeholder="Fuzzy search employee, designation, reason…"></div>
          <select class="erp-select" id="hrRevType">
            <option value="all">All Revision Types</option>
            ${['Promotion & Increment', 'Annual Increment', 'Probation Confirmation', 'Designation Upgrade', 'Salary Adjustment'].map((t) => `<option value="${t}" ${f.revType === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
          <button class="btn-primary" type="button" data-open-form="salaryRevision">+ Promote / Increment</button>
        </div>
        <div class="panel">
          <div class="panel-head"><h2>Promotion &amp; Salary Increment History (Daily-Prorated From Effective Date)</h2><span class="panel-meta">PAST MONTHS STAY LOCKED · ZERO RETROACTIVE CORRUPTION</span></div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr>${thSort('hrRev', 'date', 'Effective From')}<th>Employee</th><th>Type</th><th>Designation Change</th>${thSort('hrRev', 'newSalary', 'Salary Revision', true)}${thSort('hrRev', 'delta', 'Increment', true)}<th class="num">Actions</th></tr></thead>
              <tbody>
                ${pg.items.length ? pg.items.map((r) => {
                  const diff = r.newSalary - r.prevSalary;
                  const pct = r.prevSalary > 0 ? ((diff / r.prevSalary) * 100).toFixed(1) : '0.0';
                  return `
                    <tr>
                      <td class="mono">${r.effectiveFrom}</td>
                      <td><strong>${esc(getEmp(r.empId)?.name || r.empId)}</strong><div style="font-size:11px;color:var(--ink-muted);">${esc(r.reason)}</div></td>
                      <td><span class="badge accent">${esc(r.type)}</span></td>
                      <td>${r.prevDesignation !== r.newDesignation ? `<span style="color:var(--ink-muted);">${esc(r.prevDesignation)}</span> → <strong>${esc(r.newDesignation)}</strong>` : `<strong>${esc(r.newDesignation)}</strong> <span style="font-size:11px;color:var(--ink-muted);">(Unchanged)</span>`}</td>
                      <td class="num"><span style="color:var(--ink-muted);font-size:11.5px;">${fmtBDT(r.prevSalary)} →</span> <strong>${fmtBDT(r.newSalary)}</strong></td>
                      <td class="num ${diff >= 0 ? 'pos' : 'neg'}"><strong>${diff >= 0 ? '+' : ''}${fmtBDT(diff)}</strong><div style="font-size:10.5px;">${diff >= 0 ? '+' : ''}${pct}%</div></td>
                      <td class="num">
                        <div class="action-group">
                          <button class="row-btn danger" type="button" data-del-rec="salaryRevision:${r.id}" ${!can('hr', 'delete') ? 'disabled' : ''}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('') : `<tr><td colspan="7" style="text-align:center;padding:22px;color:var(--ink-muted);">No promotions or increments recorded yet.</td></tr>`}
              </tbody>
            </table>
          </div>
          ${pagerHTML('hrRev', pg)}
        </div>
      `;
    } else if (state.hrTab === 'payments') {
      const filtered = state.salaryPayments.filter((sp) => {
        if (f.payType === 'salary' && sp.isAdvance) return false;
        if (f.payType === 'advance' && !sp.isAdvance) return false;
        return fuzzyScore(f.payQ, `${sp.id} ${getEmp(sp.empId)?.name || ''} ${sp.method} ${sp.note}`).matched;
      });
      const rows = sortRows('hrPay', filtered, { date: (r) => r.date, amount: (r) => r.amount });
      const pg = paginate('hrPay', rows);
      bodyHtml = `
        <div class="toolbar">
          <div class="search-box"><svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input type="search" id="hrPayQ" value="${esc(f.payQ)}" placeholder="Fuzzy search staff, method, note…"></div>
          <select class="erp-select" id="hrPayType">
            <option value="all" ${f.payType === 'all' ? 'selected' : ''}>Salary + Advances</option>
            <option value="salary" ${f.payType === 'salary' ? 'selected' : ''}>Regular Salary Only</option>
            <option value="advance" ${f.payType === 'advance' ? 'selected' : ''}>Advances Only</option>
          </select>
          <button class="btn-primary" type="button" data-open-form="salaryPayment">+ Pay Salary</button>
        </div>
        <div class="panel">
          <div class="panel-head"><h2>Salary &amp; Advance Payments (1:1 Synced to Office Expenses)</h2><span class="panel-meta">DELETING ALSO REMOVES SYNCED OE ROW</span></div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr>${thSort('hrPay', 'date', 'Date')}<th>Employee</th><th>Type</th><th>Cost Allocation</th><th>Method</th>${thSort('hrPay', 'amount', 'Amount', true)}<th class="num">Actions</th></tr></thead>
              <tbody>
                ${pg.items.map((sp) => `
                  <tr>
                    <td class="mono">${sp.date}</td>
                    <td><strong>${esc(getEmp(sp.empId)?.name)}</strong></td>
                    <td><span class="badge ${sp.isAdvance ? 'warn' : 'pos'}">${sp.isAdvance ? 'Advance' : 'Salary'}</span></td>
                    <td class="mono">OE: ${sp.officeExpenseId}${sp.projectId ? ` · Proj: ${sp.projectId}` : ''}</td>
                    <td>${esc(sp.method)}</td>
                    <td class="num"><strong>${fmtBDT(sp.amount)}</strong></td>
                    <td class="num">
                      <div class="action-group">
                        <button class="row-btn" type="button" data-edit-rec="salaryPayment:${sp.id}" ${!can('hr', 'edit') ? 'disabled' : ''}>Edit</button>
                        <button class="row-btn danger" type="button" data-del-rec="salaryPayment:${sp.id}" ${!can('hr', 'delete') ? 'disabled' : ''}>Delete</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          ${pagerHTML('hrPay', pg)}
        </div>
      `;
    } else if (state.hrTab === 'absences') {
      const filtered = state.absences.filter((a) => {
        if (f.absUnpaid === 'unpaid' && !a.unpaid) return false;
        if (f.absUnpaid === 'paid' && a.unpaid) return false;
        return fuzzyScore(f.absQ, `${getEmp(a.empId)?.name || ''} ${a.reason} ${a.start}`).matched;
      });
      const rows = sortRows('hrAbs', filtered, { start: (r) => r.start, days: (r) => r.days });
      const pg = paginate('hrAbs', rows);
      bodyHtml = `
        <div class="toolbar">
          <div class="search-box"><svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input type="search" id="hrAbsQ" value="${esc(f.absQ)}" placeholder="Fuzzy search employee, reason…"></div>
          <select class="erp-select" id="hrAbsFilter"><option value="all">All Absences</option><option value="unpaid" ${f.absUnpaid === 'unpaid' ? 'selected' : ''}>Unpaid Only</option><option value="paid" ${f.absUnpaid === 'paid' ? 'selected' : ''}>Paid Leave Only</option></select>
          <button class="btn-primary" type="button" data-open-form="absence">+ Log Absence</button>
        </div>
        <div class="panel">
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr><th>Employee</th>${thSort('hrAbs', 'start', 'Period')}${thSort('hrAbs', 'days', 'Days', true)}<th>Deduction</th><th>Reason</th><th class="num">Actions</th></tr></thead>
              <tbody>
                ${pg.items.map((a) => `
                  <tr>
                    <td><strong>${esc(getEmp(a.empId)?.name)}</strong></td>
                    <td class="mono">${a.start}${a.end && a.end !== a.start ? ` → ${a.end}` : ''}${a.halfDay ? ' (Half)' : ''}</td>
                    <td class="num">${a.days}</td>
                    <td><span class="badge ${a.unpaid ? 'neg' : 'pos'}">${a.unpaid ? 'Unpaid' : 'Paid Leave'}</span></td>
                    <td>${esc(a.reason)}</td>
                    <td class="num">
                      <div class="action-group">
                        <button class="row-btn" type="button" data-edit-rec="absence:${a.id}" ${!can('hr', 'edit') ? 'disabled' : ''}>Edit</button>
                        <button class="row-btn danger" type="button" data-del-rec="absence:${a.id}" ${!can('hr', 'delete') ? 'disabled' : ''}>Delete</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          ${pagerHTML('hrAbs', pg)}
        </div>
      `;
    } else {
      const filtered = state.adjustments.filter((a) => {
        if (f.adjDir === 'ded' && !a.isDeduction) return false;
        if (f.adjDir === 'bon' && a.isDeduction) return false;
        return fuzzyScore(f.adjQ, `${getEmp(a.empId)?.name || ''} ${a.type} ${a.note}`).matched;
      });
      const rows = sortRows('hrAdj', filtered, { date: (r) => r.date, amount: (r) => r.amount });
      const pg = paginate('hrAdj', rows);
      bodyHtml = `
        <div class="toolbar">
          <div class="search-box"><svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input type="search" id="hrAdjQ" value="${esc(f.adjQ)}" placeholder="Fuzzy search employee, bonus/fine title…"></div>
          <select class="erp-select" id="hrAdjFilter"><option value="all">All Adjustments</option><option value="bon" ${f.adjDir === 'bon' ? 'selected' : ''}>Bonuses Only</option><option value="ded" ${f.adjDir === 'ded' ? 'selected' : ''}>Deductions Only</option></select>
          <button class="btn-primary" type="button" data-open-form="adjustment">+ Add Adjustment</button>
        </div>
        <div class="panel">
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr>${thSort('hrAdj', 'date', 'Date')}<th>Employee</th><th>Type</th><th>Note</th>${thSort('hrAdj', 'amount', 'Impact', true)}<th class="num">Actions</th></tr></thead>
              <tbody>
                ${pg.items.map((a) => `
                  <tr>
                    <td class="mono">${a.date}</td>
                    <td><strong>${esc(getEmp(a.empId)?.name)}</strong></td>
                    <td><span class="badge ${a.isDeduction ? 'neg' : 'pos'}">${esc(a.type)}</span>${a.kind === 'percent' ? ` <span class="badge">${a.basisVal}% salary</span>` : a.kind === 'days' ? ` <span class="badge">${a.basisVal} day${a.basisVal === 1 ? '' : 's'}</span>` : ''}</td>
                    <td>${esc(a.note)}</td>
                    <td class="num ${a.isDeduction ? 'neg' : 'pos'}"><strong>${a.isDeduction ? '− ' : '+ '}${fmtBDT(a.amount)}</strong></td>
                    <td class="num">
                      <div class="action-group">
                        <button class="row-btn" type="button" data-edit-rec="adjustment:${a.id}" ${!can('hr', 'edit') ? 'disabled' : ''}>Edit</button>
                        <button class="row-btn danger" type="button" data-del-rec="adjustment:${a.id}" ${!can('hr', 'delete') ? 'disabled' : ''}>Delete</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          ${pagerHTML('hrAdj', pg)}
        </div>
      `;
    }

    document.getElementById('view-hr').innerHTML = `
      <div class="view-head">
        <div><h1>HR &amp; Daily-Prorated Payroll</h1><p class="view-sub">Employees, salary payments (auto-synced to Office Expenses), absences, and deductions/bonuses in one workspace.</p></div>
        <div class="head-actions"><button class="btn-primary" type="button" data-open-form="employee">+ New Employee</button></div>
      </div>
      ${tabsHtml}
      ${bodyHtml}
    `;

    if (document.getElementById('hrSearch')) {
      bindSearchInput('hrSearch', (v) => { state.filters.hr.q = v; renderHR(); });
      document.getElementById('hrAssign').addEventListener('change', (e) => { state.filters.hr.assign = e.target.value; renderHR(); });
    }
    if (document.getElementById('hrRevQ')) {
      bindSearchInput('hrRevQ', (v) => { state.filters.hr.revQ = v; state.page.hrRev = 1; renderHR(); });
      document.getElementById('hrRevType').addEventListener('change', (e) => { state.filters.hr.revType = e.target.value; state.page.hrRev = 1; renderHR(); });
    }
    if (document.getElementById('hrPayQ')) {
      bindSearchInput('hrPayQ', (v) => { state.filters.hr.payQ = v; renderHR(); });
      document.getElementById('hrPayType').addEventListener('change', (e) => { state.filters.hr.payType = e.target.value; renderHR(); });
    }
    if (document.getElementById('hrAbsQ')) {
      bindSearchInput('hrAbsQ', (v) => { state.filters.hr.absQ = v; renderHR(); });
      document.getElementById('hrAbsFilter').addEventListener('change', (e) => { state.filters.hr.absUnpaid = e.target.value; renderHR(); });
    }
    if (document.getElementById('hrAdjQ')) {
      bindSearchInput('hrAdjQ', (v) => { state.filters.hr.adjQ = v; renderHR(); });
      document.getElementById('hrAdjFilter').addEventListener('change', (e) => { state.filters.hr.adjDir = e.target.value; renderHR(); });
    }
  }

  function renderClients() {
    const f = state.filters.clients;
    const salesOn = !!state.settings.enableMaterialSales;
    const baseList = salesOn
      ? state.customers
      : state.customers.filter((c) => c.category !== 'Material Buyer' || state.projects.some((p) => p.clientId === c.id));
    const cats = [...new Set(baseList.map((x) => x.category))];
    let usedFuzzy = false;
    const filtered = baseList.filter((x) => {
      if (f.category !== 'all' && x.category !== f.category) return false;
      if (f.q) {
        const res = fuzzyScore(f.q, `${x.id} ${x.name} ${x.category} ${x.phone} ${x.email || ''} ${x.address}`);
        if (!res.matched && !phoneMatches(f.q, x.phone)) return false;
        if (!res.exact) usedFuzzy = true;
      }
      return true;
    }).map((x) => {
      const linkedProjects = state.projects.filter((p) => p.clientId === x.id);
      const projBilled = linkedProjects.reduce((sum, p) => sum + p.budget, 0);
      const projPaid = linkedProjects.reduce((sum, p) => sum + projectStats(p).received, 0);
      const salesBilled = salesOn ? state.sales.filter((s) => s.customerId === x.id).reduce((sum, s) => sum + saleNet(s), 0) : 0;
      const salesPaid = salesOn ? state.sales.filter((s) => s.customerId === x.id).reduce((sum, s) => sum + saleReceived(s), 0) : 0;
      const billed = projBilled + salesBilled;
      const settled = projPaid + salesPaid;
      return { ...x, projCount: linkedProjects.length, billed, settled, due: Math.max(0, billed - settled) };
    });

    const rows = sortRows('clients', filtered, { name: (r) => r.name, projCount: (r) => r.projCount, billed: (r) => r.billed, due: (r) => r.due });
    const pg = paginate('clients', rows);

    document.getElementById('view-clients').innerHTML = `
      <div class="view-head">
        <div>
          <h1>Clients Directory</h1>
          <p class="view-sub">Single source of truth for all SDDL project clients${salesOn ? ' &amp; material customers' : ''} — click any client to inspect their contracts, payments, and balance.</p>
        </div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-action="export-clients">Export CSV</button>
          <button class="btn-primary" type="button" data-open-form="client">+ New Client</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="cliSearch" value="${esc(f.q)}" placeholder="Fuzzy search client name, phone number (e.g. '01712', 'rony', 'madaripor')…">
        </div>
        <select class="erp-select" id="cliCat">
          <option value="all">All Categories</option>
          ${cats.map((c) => `<option value="${esc(c)}" ${f.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
        <button class="util-btn" type="button" id="cliReset">Reset</button>
        <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
      </div>

      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead>
              <tr>
                ${thSort('clients', 'name', 'Client')}
                <th>Category</th>
                <th>Phone &amp; Address</th>
                ${thSort('clients', 'projCount', 'Projects', true)}
                ${thSort('clients', 'billed', salesOn ? 'Contracts + Sales' : 'Contract Value', true)}
                <th class="num">Received</th>
                ${thSort('clients', 'due', 'Due Balance', true)}
                <th class="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${pg.items.length ? pg.items.map((x) => `
                <tr>
                  <td class="clickable" data-open-client="${x.id}"><strong>${esc(x.name)}</strong><div class="mono" style="font-size:11px;color:var(--ink-muted);">${x.id}${x.email ? ` · ${esc(x.email)}` : ''}</div></td>
                  <td><span class="badge">${esc(x.category)}</span></td>
                  <td><span class="mono" style="font-size:12px;">${esc(x.phone)}</span><div style="font-size:11px;color:var(--ink-muted);">${esc(x.address)}</div></td>
                  <td class="num"><span class="badge ${x.projCount ? 'accent' : ''}">${x.projCount}</span></td>
                  <td class="num">${fmtBDT(x.billed)}</td>
                  <td class="num pos">${fmtBDT(x.settled)}</td>
                  <td class="num ${x.due > 0 ? 'warn' : 'pos'}"><strong>${fmtBDT(x.due)}</strong></td>
                  <td class="num">
                    <div class="action-group">
                      <button class="row-btn" type="button" data-open-client="${x.id}">Ledger</button>
                      <button class="row-btn" type="button" data-edit-rec="client:${x.id}" ${!can('projects', 'edit') ? 'disabled' : ''}>Edit</button>
                      <button class="row-btn danger" type="button" data-del-rec="client:${x.id}" ${!can('projects', 'delete') ? 'disabled' : ''}>Delete</button>
                    </div>
                  </td>
                </tr>
              `).join('') : `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--ink-muted);">No matching clients found.</td></tr>`}
            </tbody>
          </table>
        </div>
        ${pagerHTML('clients', pg)}
      </div>
    `;
    bindSearchInput('cliSearch', (v) => { state.filters.clients.q = v; state.page.clients = 1; renderClients(); });
    document.getElementById('cliCat').addEventListener('change', (e) => { state.filters.clients.category = e.target.value; state.page.clients = 1; renderClients(); });
    document.getElementById('cliReset').addEventListener('click', () => { state.filters.clients = { q: '', category: 'all' }; state.page.clients = 1; renderClients(); });
  }

  function renderClientDetail() {
    const c = getCustomer(state.selectedClientId) || state.customers[0];
    const salesOn = !!state.settings.enableMaterialSales;
    const projs = state.projects.filter((p) => p.clientId === c.id);
    const projIds = new Set(projs.map((p) => p.id));
    const pays = state.clientPayments.filter((cp) => projIds.has(cp.projectId)).sort((a, b) => b.date.localeCompare(a.date));
    const sales = salesOn ? state.sales.filter((s) => s.customerId === c.id) : [];

    const totalContract = projs.reduce((s, p) => s + p.budget, 0);
    const totalReceived = pays.reduce((s, cp) => s + cp.amount, 0);
    const totalDue = Math.max(0, totalContract - totalReceived);
    const salesTotal = sales.reduce((s, x) => s + saleNet(x), 0);

    document.getElementById('view-client-detail').innerHTML = `
      <div class="view-head">
        <div>
          <h1>${esc(c.name)} <span class="badge accent">${c.id}</span></h1>
          <p class="view-sub">${esc(c.category)} · <span class="mono">${esc(c.phone)}</span>${c.email ? ` · ${esc(c.email)}` : ''} · ${esc(c.address)}</p>
        </div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-nav="clients">← All Clients</button>
          <button class="util-btn" type="button" data-edit-rec="client:${c.id}" ${!can('projects', 'edit') ? 'disabled' : ''}>Edit Client</button>
          <button class="btn-primary" type="button" data-open-form="project" data-preset-client="${c.id}">+ New Project for ${esc(c.name)}</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label"><span>Linked Projects</span></div><div class="kpi-val">${projs.length}</div><div class="kpi-note">${projs.filter((p) => p.active).length} active contracts</div></div>
        <div class="kpi-card"><div class="kpi-label"><span>Total Contract Value</span></div><div class="kpi-val">${fmtBDT(totalContract)}</div></div>
        <div class="kpi-card accent-pos"><div class="kpi-label"><span>Total Received</span></div><div class="kpi-val pos">${fmtBDT(totalReceived)}</div><div class="kpi-note">${pays.length} receipts issued</div></div>
        <div class="kpi-card accent-warn"><div class="kpi-label"><span>Contract Due</span></div><div class="kpi-val ${totalDue > 0 ? 'warn' : 'pos'}">${fmtBDT(totalDue)}</div></div>
        ${salesOn ? `<div class="kpi-card"><div class="kpi-label"><span>Material Sales</span></div><div class="kpi-val">${fmtBDT(salesTotal)}</div><div class="kpi-note">${sales.length} invoices</div></div>` : ''}
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h2>Projects &amp; Service Contracts (${projs.length})</h2><span class="panel-meta">CLICK ROW FOR PROJECT LEDGER</span></div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr><th>Code</th><th>Project &amp; Vertical</th><th class="num">Contract</th><th class="num">Received</th><th class="num">Due</th></tr></thead>
              <tbody>
                ${projs.length ? projs.map((p) => {
                  const st = projectStats(p);
                  return `
                    <tr class="clickable" data-open-proj="${p.id}">
                      <td class="mono">${p.id}</td>
                      <td><strong>${esc(p.name)}</strong><div style="font-size:11px;color:var(--ink-muted);">${esc(p.vertical)} · ${esc(p.location)}</div></td>
                      <td class="num">${fmtBDT(p.budget)}</td>
                      <td class="num pos">${fmtBDT(st.received)}</td>
                      <td class="num"><strong>${fmtBDT(st.due)}</strong></td>
                    </tr>
                  `;
                }).join('') : `<tr><td colspan="5" style="text-align:center;padding:22px;color:var(--ink-muted);">No projects linked to this client yet.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><h2>Payment History &amp; Receipts (${pays.length})</h2><span class="panel-meta">ALL LINKED PROJECTS</span></div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr><th>Date</th><th>Project</th><th>Method</th><th class="num">Amount</th><th class="num">Receipt</th></tr></thead>
              <tbody>
                ${pays.length ? pays.map((cp) => `
                  <tr>
                    <td class="mono">${cp.date}</td>
                    <td class="mono">${cp.projectId}</td>
                    <td>${esc(cp.method)}</td>
                    <td class="num pos"><strong>${fmtBDT(cp.amount)}</strong></td>
                    <td class="num"><button class="row-btn" type="button" data-print-receipt="${cp.id}">A4</button></td>
                  </tr>
                `).join('') : `<tr><td colspan="5" style="text-align:center;padding:22px;color:var(--ink-muted);">No client receipts yet.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderSuppliers() {
    const f = state.filters.suppliers;
    const cats = [...new Set(state.suppliers.map((x) => x.category))];
    let usedFuzzy = false;
    const filtered = state.suppliers.filter((x) => {
      if (f.category !== 'all' && x.category !== f.category) return false;
      if (f.q) {
        const res = fuzzyScore(f.q, `${x.id} ${x.name} ${x.category} ${x.phone} ${x.email || ''} ${x.address}`);
        if (!res.matched && !phoneMatches(f.q, x.phone)) return false;
        if (!res.exact) usedFuzzy = true;
      }
      return true;
    }).map((x) => {
      const billed = state.purchases.filter((p) => p.supplierId === x.id).reduce((s, p) => s + purchaseTotal(p), 0);
      const paid = state.supplierPayments.filter((p) => p.supplierId === x.id).reduce((s, p) => s + p.amount, 0);
      return { ...x, billed, paid, bal: Math.max(0, billed - paid) };
    });

    const rows = sortRows('suppliers', filtered, { name: (r) => r.name, billed: (r) => r.billed, bal: (r) => r.bal });
    const pg = paginate('suppliers', rows);

    document.getElementById('view-suppliers').innerHTML = `
      <div class="view-head">
        <div>
          <h1>Material Suppliers Directory</h1>
          <p class="view-sub">Track rod, cement, sand, brick, and finishing vendors along with live purchase payables.</p>
        </div>
        <div class="head-actions">
          <button class="util-btn" type="button" data-action="export-suppliers">Export CSV</button>
          <button class="btn-primary" type="button" data-open-form="supplier">+ Add Supplier</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="supDirSearch" value="${esc(f.q)}" placeholder="Fuzzy search supplier, phone, material category, city…">
        </div>
        <select class="erp-select" id="supDirCat">
          <option value="all">All Categories</option>
          ${cats.map((c) => `<option value="${esc(c)}" ${f.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
        <button class="util-btn" type="button" id="supDirReset">Reset</button>
        <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
      </div>

      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr>${thSort('suppliers', 'name', 'Supplier')}<th>Category</th><th>Phone &amp; Address</th>${thSort('suppliers', 'billed', 'Total Billed', true)}<th class="num">Paid</th>${thSort('suppliers', 'bal', 'Payable', true)}<th class="num">Actions</th></tr></thead>
            <tbody>
              ${pg.items.length ? pg.items.map((x) => `
                <tr>
                  <td><strong>${esc(x.name)}</strong><div class="mono" style="font-size:11px;color:var(--ink-muted);">${x.id}</div></td>
                  <td><span class="badge">${esc(x.category)}</span></td>
                  <td><span class="mono" style="font-size:12px;">${esc(x.phone)}</span><div style="font-size:11px;color:var(--ink-muted);">${esc(x.address)}</div></td>
                  <td class="num">${fmtBDT(x.billed)}</td>
                  <td class="num pos">${fmtBDT(x.paid)}</td>
                  <td class="num ${x.bal > 0 ? 'warn' : 'pos'}"><strong>${fmtBDT(x.bal)}</strong></td>
                  <td class="num">
                    <div class="action-group">
                      <button class="row-btn" type="button" data-edit-rec="supplier:${x.id}" ${!can('procurement', 'edit') ? 'disabled' : ''}>Edit</button>
                      <button class="row-btn danger" type="button" data-del-rec="supplier:${x.id}" ${!can('procurement', 'delete') ? 'disabled' : ''}>Delete</button>
                    </div>
                  </td>
                </tr>
              `).join('') : `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--ink-muted);">No matching suppliers found.</td></tr>`}
            </tbody>
          </table>
        </div>
        ${pagerHTML('suppliers', pg)}
      </div>
    `;
    bindSearchInput('supDirSearch', (v) => { state.filters.suppliers.q = v; state.page.suppliers = 1; renderSuppliers(); });
    document.getElementById('supDirCat').addEventListener('change', (e) => { state.filters.suppliers.category = e.target.value; state.page.suppliers = 1; renderSuppliers(); });
    document.getElementById('supDirReset').addEventListener('click', () => { state.filters.suppliers = { q: '', category: 'all' }; state.page.suppliers = 1; renderSuppliers(); });
  }

  function renderUsersAndRoles() {
    const admin = isCurrentAdmin();
    const f = state.filters.users;
    const isUsersTab = state.usersTab === 'users';

    let body = '';
    if (isUsersTab) {
      let usedFuzzy = false;
      const rows = state.users.filter((u) => {
        const r = getRole(u.roleId);
        if (f.roleId !== 'all' && u.roleId !== f.roleId) return false;
        if (f.status === 'active' && !u.active) return false;
        if (f.status === 'suspended' && u.active) return false;
        if (f.q) {
          const res = fuzzyScore(f.q, `${u.name} ${u.email} ${u.phone} ${u.scope} ${r?.name || ''}`);
          if (!res.matched) return false;
          if (!res.exact) usedFuzzy = true;
        }
        return true;
      });

      const sortedUsers = sortRows('users', rows, { name: (r) => r.name, role: (r) => getRole(r.roleId)?.name || '', status: (r) => (r.active ? 'A' : 'Z') });
      const pg = paginate('users', sortedUsers);

      body = `
        <div class="toolbar">
          <div class="search-box">
            <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="search" id="usrSearch" value="${esc(f.q)}" placeholder="Fuzzy search name, email, phone, branch, role…">
          </div>
          <select class="erp-select" id="usrRoleFilter">
            <option value="all">All Roles</option>
            ${state.roles.map((r) => `<option value="${r.id}" ${f.roleId === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}
          </select>
          <select class="erp-select" id="usrStatusFilter">
            <option value="all" ${f.status === 'all' ? 'selected' : ''}>All Statuses</option>
            <option value="active" ${f.status === 'active' ? 'selected' : ''}>Active</option>
            <option value="suspended" ${f.status === 'suspended' ? 'selected' : ''}>Suspended</option>
          </select>
          <div class="fuzzy-hint ${usedFuzzy ? 'show' : ''}">Typo-tolerant fuzzy match active for "${esc(f.q)}"</div>
        </div>

        <div class="panel">
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr>${thSort('users', 'name', 'User')}<th>Login Email &amp; Phone</th>${thSort('users', 'role', 'Role')}<th>Branch / Scope</th>${thSort('users', 'status', 'Status')}<th class="num">Actions</th></tr></thead>
              <tbody>
                ${pg.items.map((u) => {
                  const r = getRole(u.roleId);
                  const isMe = u.id === state.currentUserId;
                  return `
                    <tr>
                      <td>
                        <div style="display:flex;align-items:center;gap:10px;">
                          ${renderAvatarHTML(u)}
                          <div>
                            <strong>${esc(u.name)}</strong> ${isMe ? '<span class="badge accent">You</span>' : ''}
                            <div style="font-size:11px;color:var(--ink-muted);">${esc(u.lastSeen)}</div>
                          </div>
                        </div>
                      </td>
                      <td><div class="mono" style="font-size:12px;">${esc(u.email)}</div><div style="font-size:11.5px;color:var(--ink-muted);">${esc(u.phone)}</div></td>
                      <td><span class="badge ${r?.slug === 'super_admin' ? 'accent' : ''}">${esc(r?.name || '—')}</span></td>
                      <td>${esc(u.scope)}</td>
                      <td><span class="badge ${u.active ? 'pos' : 'neg'}">${u.active ? 'Active' : 'Suspended'}</span></td>
                      <td class="num">
                        ${admin ? `
                          <div class="action-group">
                            <button class="row-btn" type="button" data-edit-user="${u.id}">Edit</button>
                            ${!isMe ? `<button class="row-btn" type="button" data-toggle-user="${u.id}">${u.active ? 'Suspend' : 'Activate'}</button><button class="row-btn danger" type="button" data-del-rec="user:${u.id}">Delete</button>` : ''}
                          </div>
                        ` : `<span class="badge">Admin Only</span>`}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          ${pagerHTML('users', pg)}
        </div>
      `;
    } else {
      const role = getRole(state.selectedRoleId) || state.roles[0];
      const actions = ['view', 'create', 'edit', 'delete', 'approve', 'export'];
      const locked = role.slug === 'super_admin' || !admin;
      const visibleMods = state.permissionModules.filter((m) => m.key !== 'sales' || state.settings.enableMaterialSales);
      const totalCells = visibleMods.length * actions.length;
      const checkedCells = visibleMods.reduce((sum, m) => sum + actions.filter((a) => (role.perms[m.key] || []).includes(a)).length, 0);
      body = `
        <div class="grid-2" style="grid-template-columns: minmax(250px, 0.72fr) 1.48fr;">
          <div class="panel">
            <div class="panel-head">
              <h2>Roles (${state.roles.length})</h2>
              ${admin ? `<button class="row-btn" type="button" data-open-form="role">+ Custom Role</button>` : ''}
            </div>
            <div style="padding:8px;display:flex;flex-direction:column;gap:4px;">
              ${state.roles.map((r) => {
                const count = state.users.filter((u) => u.roleId === r.id).length;
                const active = r.id === role.id;
                return `
                  <button type="button" class="nav-item" data-select-role="${r.id}" aria-current="${active ? 'page' : 'false'}" style="padding:10px;">
                    <div>
                      <strong style="display:block;font-size:13px;">${esc(r.name)}</strong>
                      <span style="font-size:11px;color:var(--ink-muted);">${r.system ? 'System Role' : 'Custom Role'} · ${count} user${count === 1 ? '' : 's'}</span>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <div>
                <h2>Permissions: ${esc(role.name)}</h2>
                <div style="font-size:11.5px;color:var(--ink-muted);margin-top:2px;">${esc(role.desc)}</div>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <span class="badge ${role.slug === 'super_admin' ? 'warn' : 'pos'}">${role.slug === 'super_admin' ? 'Immutable (Lockout Guard)' : admin ? 'Live Editable' : 'Read-Only'}</span>
                ${admin && !role.system ? `<button class="row-btn danger" type="button" data-del-rec="role:${role.id}">Delete Role</button>` : ''}
              </div>
            </div>
            <div class="table-scroll">
              <table class="ledger">
                <thead>
                  <tr>
                    <th>ERP Module</th>
                    <th style="text-align:center;border-right:1px solid var(--border-hairline);vertical-align:middle;">All</th>
                    ${actions.map((a) => `<th style="text-align:center;vertical-align:middle;">${a}</th>`).join('')}
                  </tr>
                </thead>
                <tbody>
                  ${visibleMods.map((m) => {
                    const allowed = role.perms[m.key] || [];
                    const rowChecked = actions.filter((a) => allowed.includes(a)).length;
                    const rowTip = rowChecked === actions.length
                      ? `All ${actions.length} permissions enabled — click to clear`
                      : rowChecked > 0
                        ? `${rowChecked} of ${actions.length} selected (partial) — click to select all`
                        : 'None selected — click to select all';
                    return `
                      <tr>
                        <td><strong>${esc(m.label)}</strong></td>
                        <td style="text-align:center;border-right:1px solid var(--border-hairline);background:var(--bg-subtle);vertical-align:middle;">
                          <input class="perm-check" type="checkbox" style="margin:0;vertical-align:middle;" title="${rowTip}" ${rowChecked === actions.length ? 'checked' : ''} ${locked ? 'disabled' : ''} data-perm-all-mod="${role.id}:${m.key}" data-partial="${rowChecked > 0 && rowChecked < actions.length ? '1' : '0'}" aria-label="Toggle all permissions on ${m.label}">
                        </td>
                        ${actions.map((a) => `
                          <td style="text-align:center;vertical-align:middle;">
                            <input class="perm-check" type="checkbox" style="margin:0;vertical-align:middle;" ${allowed.includes(a) ? 'checked' : ''} ${locked ? 'disabled' : ''} data-perm-role="${role.id}" data-perm-mod="${m.key}" data-perm-act="${a}" aria-label="${role.name} ${a} on ${m.label}">
                          </td>
                        `).join('')}
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    document.getElementById('view-users').innerHTML = `
      <div class="view-head">
        <div>
          <h1>Users, Roles &amp; Permissions</h1>
          <p class="view-sub">Admin access control: create ERP user accounts, define custom roles, and toggle granular module permissions.</p>
        </div>
        <div class="head-actions">
          ${admin ? `<button class="util-btn" type="button" data-open-form="role">+ Custom Role</button><button class="btn-primary" type="button" data-open-form="user">+ Create User</button>` : `<span class="badge warn">Viewing as ${esc(getRole(getCurrentUser().roleId)?.name)} (Read-Only)</span>`}
        </div>
      </div>
      <div class="subtabs">
        <button class="subtab" type="button" data-users-tab="users" aria-selected="${isUsersTab}">Team Users (${state.users.length})</button>
        <button class="subtab" type="button" data-users-tab="roles" aria-selected="${!isUsersTab}">Roles &amp; Permission Matrix (${state.roles.length})</button>
      </div>
      ${body}
    `;

    if (document.getElementById('usrSearch')) {
      bindSearchInput('usrSearch', (v) => { state.filters.users.q = v; renderUsersAndRoles(); });
      document.getElementById('usrRoleFilter').addEventListener('change', (e) => { state.filters.users.roleId = e.target.value; renderUsersAndRoles(); });
      document.getElementById('usrStatusFilter').addEventListener('change', (e) => { state.filters.users.status = e.target.value; renderUsersAndRoles(); });
    }
    // Apply tri-state indeterminate visual on per-module "All" checkboxes
    document.querySelectorAll('[data-perm-all-mod]').forEach((el) => { el.indeterminate = el.dataset.partial === '1'; });
  }

  function renderSetup() {
    const s = state.settings;
    const admin = isCurrentAdmin();
    const t = state.setupTab;

    let body = '';
    if (t === 'general') {
      body = `
        <form id="settingsGeneralForm" class="settings-card">
          <h2>Company Identity &amp; Regional Defaults</h2>
          <p class="settings-desc">Used across ERP headers, printable A4 Money Receipts, financial year rollups, and exports.</p>
          <div class="form-grid">
            <div class="f-field"><label for="sComp">Legal Company Name</label><input id="sComp" name="companyName" value="${esc(s.companyName)}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label for="sShort">Short Brand Name</label><input id="sShort" name="shortName" value="${esc(s.shortName)}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label for="sBin">BIN / TIN Registration</label><input id="sBin" name="binTin" value="${esc(s.binTin)}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label for="sTrade">Trade License No.</label><input id="sTrade" name="tradeLicense" value="${esc(s.tradeLicense)}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field col-span-2"><label for="sAddr">Registered Office Address (Shown on Receipts)</label><input id="sAddr" name="address" value="${esc(s.address)}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label for="sPhone">Accounts Phone</label><input id="sPhone" name="phone" value="${esc(s.phone)}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label for="sEmail">Accounts Email</label><input id="sEmail" name="email" value="${esc(s.email)}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label for="sFy">Fiscal Year Cycle</label>
              <select id="sFy" name="fiscalYearStart" ${!admin ? 'disabled' : ''}>
                <option ${s.fiscalYearStart.startsWith('July') ? 'selected' : ''}>July (Bangladesh FY)</option>
                <option ${s.fiscalYearStart.startsWith('Jan') ? 'selected' : ''}>January (Calendar Year)</option>
              </select>
            </div>
            <div class="f-field"><label for="sDefOff">Default Head Office Branch</label>
              <select id="sDefOff" name="defaultOffice" ${!admin ? 'disabled' : ''}>${OFFICES.map((o) => `<option ${s.defaultOffice === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
            </div>
          </div>
          ${admin ? `<div style="margin-top:16px;display:flex;justify-content:flex-end;"><button class="btn-primary" type="submit">Save Company Settings</button></div>` : ''}
        </form>
      `;
    } else if (t === 'receipts') {
      body = `
        <form id="settingsReceiptForm" class="settings-card">
          <h2>A4 Money Receipt &amp; Document Numbering</h2>
          <p class="settings-desc">Persisted in PostgreSQL (replacing legacy browser localStorage). Changes apply immediately to A4 Money Receipts.</p>
          <div class="form-grid">
            <div class="f-field"><label for="sTopMm">Letterhead Top Margin (mm)</label><input id="sTopMm" name="receiptTopMm" type="number" min="8" max="45" value="${s.receiptTopMm}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label for="sBotMm">Letterhead Bottom Margin (mm)</label><input id="sBotMm" name="receiptBottomMm" type="number" min="8" max="40" value="${s.receiptBottomMm}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label for="sRcptPre">Receipt Prefix</label><input id="sRcptPre" name="receiptPrefix" value="${esc(s.receiptPrefix)}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label for="sInvPre">Purchase Invoice Prefix</label><input id="sInvPre" name="invoicePrefix" value="${esc(s.invoicePrefix)}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label for="sDefSig">Default Receipt Signatory</label>
              <select id="sDefSig" name="defaultSignatory" ${!admin ? 'disabled' : ''}>${SIGNATORIES.map((sg) => `<option ${s.defaultSignatory === sg.name ? 'selected' : ''}>${esc(sg.name)}</option>`).join('')}</select>
            </div>
            <div class="f-field"><label for="sLowStk">Warehouse Low-Stock Alert Threshold</label><input id="sLowStk" name="lowStockThreshold" type="number" min="1" value="${s.lowStockThreshold}" ${!admin ? 'disabled' : ''}></div>
          </div>
          <div class="toggle-row" style="margin-top:14px;">
            <div><strong>Enable Warehouse Material Sales Module (Optional)</strong><span>Off by default for pure Construction / Developer workflows. Turn ON only if SDDL sells surplus or retail materials from the Warehouse.</span></div>
            <input class="perm-check" type="checkbox" name="enableMaterialSales" ${s.enableMaterialSales ? 'checked' : ''} ${!admin ? 'disabled' : ''}>
          </div>
          <div class="toggle-row">
            <div><strong>Print Digital SDDL Letterhead</strong><span>Disable when printing directly onto pre-printed SDDL stationery pads.</span></div>
            <input class="perm-check" type="checkbox" name="showDigitalLetterhead" ${s.showDigitalLetterhead ? 'checked' : ''} ${!admin ? 'disabled' : ''}>
          </div>
          ${s.enableMaterialSales ? `
            <div class="toggle-row">
              <div><strong>Enforce Warehouse Stock Guard on Sales (tracks_stock)</strong><span>Atomically blocks material sales exceeding on-hand Warehouse stock.</span></div>
              <input class="perm-check" type="checkbox" name="enforceTracksStock" ${s.enforceTracksStock ? 'checked' : ''} ${!admin ? 'disabled' : ''}>
            </div>
            <div class="toggle-row">
              <div><strong>Enforce Purchase Delete Blocker</strong><span>Prevents deleting a purchase invoice whose material was already sold.</span></div>
              <input class="perm-check" type="checkbox" name="enforceDeleteBlocker" ${s.enforceDeleteBlocker ? 'checked' : ''} ${!admin ? 'disabled' : ''}>
            </div>
          ` : ''}
          ${admin ? `<div style="margin-top:16px;display:flex;justify-content:space-between;align-items:center;"><button class="util-btn" type="button" data-print-receipt="MR-2026-001">Preview A4 Receipt</button><button class="btn-primary" type="submit">Save Document &amp; Stock Settings</button></div>` : ''}
        </form>
      `;
    } else if (t === 'security') {
      body = `
        <form id="settingsSecurityForm" class="settings-card">
          <h2>Security &amp; User Self-Service Policies</h2>
          <p class="settings-desc">Controls what non-admin ERP users can update on their own profile versus what requires Admin approval.</p>
          <div class="toggle-row">
            <div><strong>Allow Users to Edit Own Phone Number</strong><span>Recommended: lets site engineers &amp; staff update mobile numbers with every change recorded in the Audit Log.</span></div>
            <input class="perm-check" type="checkbox" name="allowSelfPhoneEdit" ${s.allowSelfPhoneEdit ? 'checked' : ''} ${!admin ? 'disabled' : ''}>
          </div>
          <div class="toggle-row">
            <div><strong>Allow Users to Upload Profile Avatar</strong><span>Permits validated JPG/PNG/WebP profile photos (≤ 2 MB) or monogram swatches.</span></div>
            <input class="perm-check" type="checkbox" name="allowSelfAvatar" ${s.allowSelfAvatar ? 'checked' : ''} ${!admin ? 'disabled' : ''}>
          </div>
          <div class="toggle-row">
            <div><strong>Lock Login Email to Admin Management (Recommended)</strong><span>Prevents unauthorized login email swaps; non-admins submit a Request Email Change ticket instead.</span></div>
            <input class="perm-check" type="checkbox" name="requireAdminEmailChange" ${s.requireAdminEmailChange ? 'checked' : ''} ${!admin ? 'disabled' : ''}>
          </div>
          <div class="form-grid" style="margin-top:14px;">
            <div class="f-field"><label for="sSess">Idle Session Timeout (Hours)</label><input id="sSess" name="sessionTimeoutHours" type="number" min="1" max="72" value="${s.sessionTimeoutHours}" ${!admin ? 'disabled' : ''}></div>
            <div class="f-field"><label>Audit Log Retention</label><input value="Append-Only · Permanent (Protected)" disabled></div>
          </div>
          ${admin ? `<div style="margin-top:16px;display:flex;justify-content:flex-end;"><button class="btn-primary" type="submit">Save Security Policy</button></div>` : ''}
        </form>
      `;
    } else if (t === 'categories') {
      body = `
        <div class="grid-2-eq">
          <div class="panel">
            <div class="panel-head"><h2>Construction Work Heads (Project-Wise Tree)</h2><span class="panel-meta">8 PARENT HEADS · LEAF ENFORCED</span></div>
            <div class="table-scroll">
              <table class="ledger">
                <thead><tr><th>Parent Work Head</th><th>Nested Sub-Categories</th></tr></thead>
                <tbody>
                  ${Object.entries(EXPENSE_TREE.project).map(([p, kids]) => `<tr><td><strong>${esc(p)}</strong></td><td style="font-size:12px;color:var(--ink-secondary);">${kids.map(esc).join(' · ')}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
          <div class="panel">
            <div class="panel-head"><h2>Direct Verticals &amp; SDDL Branches</h2><span class="panel-meta">DESIGN · PILING · INTERIOR · 3 OFFICES</span></div>
            <div class="table-scroll">
              <table class="ledger">
                <thead><tr><th>Group</th><th>Configured Items</th></tr></thead>
                <tbody>
                  ${Object.entries(EXPENSE_TREE.direct).map(([p, kids]) => `<tr><td><strong>${esc(p)}</strong></td><td style="font-size:12px;color:var(--ink-secondary);">${kids.map(esc).join(' · ')}</td></tr>`).join('')}
                  <tr><td><strong>Company Branches</strong></td><td style="font-size:12px;color:var(--ink-secondary);">${OFFICES.join(' · ')}</td></tr>
                  <tr><td><strong>Office Expense Heads</strong></td><td style="font-size:12px;color:var(--ink-secondary);">${OFFICE_EXP_CATEGORIES.join(' · ')}</td></tr>
                  <tr><td><strong>Payment Methods</strong></td><td style="font-size:12px;color:var(--ink-secondary);">${PAYMENT_METHODS.join(' · ')}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else {
      const af = state.filters.audit;
      const filteredAudit = state.auditLogs.filter((a) => {
        if (af.action !== 'all' && a.action !== af.action) return false;
        return fuzzyScore(af.q, `${a.actor} ${a.role} ${a.action} ${a.entity} ${a.summary}`).matched;
      });
      const pg = paginate('audit', filteredAudit);
      body = `
        <div class="toolbar">
          <div class="search-box"><svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input type="search" id="audSearch" value="${esc(af.q)}" placeholder="Fuzzy search actor, entity, action summary…"></div>
          <select class="erp-select" id="audAct">
            <option value="all">All Actions</option>
            ${['CREATE', 'UPDATE', 'DELETE', 'SYNC', 'BLOCKED', 'SECURITY', 'REQUEST'].map((ac) => `<option ${af.action === ac ? 'selected' : ''}>${ac}</option>`).join('')}
          </select>
        </div>
        <div class="panel">
          <div class="panel-head"><h2>Immutable Financial, IAM &amp; Settings Audit Log</h2><span class="panel-meta">${filteredAudit.length} EVENTS</span></div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr><th>Timestamp (BST)</th><th>Actor</th><th>Role</th><th>Action</th><th>Entity</th><th>Summary</th></tr></thead>
              <tbody>
                ${pg.items.map((a) => `
                  <tr>
                    <td class="mono">${a.ts}</td>
                    <td>${esc(a.actor)}</td>
                    <td><span class="badge">${esc(a.role)}</span></td>
                    <td><span class="badge ${a.action === 'BLOCKED' || a.action === 'DELETE' ? 'neg' : 'pos'}">${esc(a.action)}</span></td>
                    <td class="mono">${esc(a.entity)}</td>
                    <td>${esc(a.summary)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          ${pagerHTML('audit', pg)}
        </div>
      `;
    }

    document.getElementById('view-setup').innerHTML = `
      <div class="view-head">
        <div><h1>Settings &amp; Master Setup</h1><p class="view-sub">Company registration, A4 receipt spacing, stock guards, security policies, work-head categories, and audit history.</p></div>
        ${!admin ? `<span class="badge warn">Read-Only for ${esc(getRole(getCurrentUser().roleId)?.name)}</span>` : ''}
      </div>
      <div class="subtabs">
        <button class="subtab" type="button" data-setup-tab="general" aria-selected="${t === 'general'}">Company &amp; Regional</button>
        <button class="subtab" type="button" data-setup-tab="receipts" aria-selected="${t === 'receipts'}">Receipts &amp; Stock Rules</button>
        <button class="subtab" type="button" data-setup-tab="security" aria-selected="${t === 'security'}">Security &amp; Self-Service</button>
        <button class="subtab" type="button" data-setup-tab="categories" aria-selected="${t === 'categories'}">Work Heads &amp; Branches</button>
        <button class="subtab" type="button" data-setup-tab="audit" aria-selected="${t === 'audit'}">Audit Log (${state.auditLogs.length})</button>
      </div>
      ${body}
    `;

    // Bind Settings save forms
    const genForm = document.getElementById('settingsGeneralForm');
    if (genForm) {
      genForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(genForm);
        ['companyName', 'shortName', 'binTin', 'tradeLicense', 'address', 'phone', 'email', 'fiscalYearStart', 'defaultOffice'].forEach((k) => { state.settings[k] = String(fd.get(k) || '').trim(); });
        logAudit('UPDATE', 'company_settings', 'Updated company profile & regional settings');
        showToast('Company settings saved.');
      });
    }
    const rcptForm = document.getElementById('settingsReceiptForm');
    if (rcptForm) {
      rcptForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(rcptForm);
        state.settings.receiptTopMm = Number(fd.get('receiptTopMm')) || 16;
        state.settings.receiptBottomMm = Number(fd.get('receiptBottomMm')) || 16;
        state.settings.receiptPrefix = String(fd.get('receiptPrefix') || 'MR-2026-');
        state.settings.invoicePrefix = String(fd.get('invoicePrefix') || 'PUR-2026-');
        state.settings.defaultSignatory = String(fd.get('defaultSignatory') || SIGNATORIES[0].name);
        state.settings.lowStockThreshold = Number(fd.get('lowStockThreshold')) || 200;
        state.settings.enableMaterialSales = fd.get('enableMaterialSales') === 'on';
        state.settings.showDigitalLetterhead = fd.get('showDigitalLetterhead') === 'on';
        if (state.settings.enableMaterialSales) {
          state.settings.enforceTracksStock = fd.get('enforceTracksStock') === 'on';
          state.settings.enforceDeleteBlocker = fd.get('enforceDeleteBlocker') === 'on';
        }
        logAudit('UPDATE', 'receipt_settings', `Updated receipt/module settings (Material Sales: ${state.settings.enableMaterialSales ? 'ON' : 'OFF'})`);
        updateSidebarCounts();
        renderSetup();
        showToast(`Settings saved. Material Sales module is now ${state.settings.enableMaterialSales ? 'ENABLED' : 'HIDDEN (Developer Mode)'}.`);
      });
    }
    const secForm = document.getElementById('settingsSecurityForm');
    if (secForm) {
      secForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(secForm);
        state.settings.allowSelfPhoneEdit = fd.get('allowSelfPhoneEdit') === 'on';
        state.settings.allowSelfAvatar = fd.get('allowSelfAvatar') === 'on';
        state.settings.requireAdminEmailChange = fd.get('requireAdminEmailChange') === 'on';
        state.settings.sessionTimeoutHours = Number(fd.get('sessionTimeoutHours')) || 8;
        logAudit('UPDATE', 'security_policy', 'Updated user self-service & session policies');
        showToast('Security policy updated.');
      });
    }
    if (document.getElementById('audSearch')) {
      bindSearchInput('audSearch', (v) => { state.filters.audit.q = v; renderSetup(); });
      document.getElementById('audAct').addEventListener('change', (e) => { state.filters.audit.action = e.target.value; renderSetup(); });
    }
  }

  function renderProfile() {
    const u = getCurrentUser();
    const role = getRole(u.roleId);
    const admin = isCurrentAdmin();
    const s = state.settings;
    const emailEditable = admin || !s.requireAdminEmailChange;
    const phoneEditable = admin || s.allowSelfPhoneEdit;
    const avatarEditable = admin || s.allowSelfAvatar;
    const swatches = ['#0A1F1B', '#176B47', '#244A5E', '#6E4B2A', '#4A3A5A'];

    const grantedSummary = state.permissionModules
      .map((m) => ({ label: m.label, acts: role?.perms[m.key] || [] }))
      .filter((x) => x.acts.length > 0);

    document.getElementById('view-profile').innerHTML = `
      <div class="view-head">
        <div>
          <h1>My Profile &amp; Account</h1>
          <p class="view-sub">Manage your avatar, contact info, password, active sessions, and personal display preferences.</p>
        </div>
        <div class="head-actions">
          <label for="previewAsSelect" style="font-size:12px;color:var(--ink-muted);">Preview as:</label>
          <select class="erp-select" id="previewAsSelect" title="Test how Admin vs Accountant vs Project Manager experiences My Profile & permissions">
            ${state.users.map((usr) => `<option value="${usr.id}" ${usr.id === u.id ? 'selected' : ''}>${esc(usr.name)} (${esc(getRole(usr.roleId)?.name)})</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="grid-2">
        <div>
          <form id="profileDetailsForm" class="settings-card">
            <h2>Personal Identity &amp; Avatar</h2>
            <p class="settings-desc">Every user can manage their profile photo and personal info; login email and role stay Admin-protected.</p>

            <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding-bottom:18px;margin-bottom:18px;border-bottom:1px solid var(--border-hairline);">
              ${renderAvatarHTML(u, true)}
              <div style="display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                  ${avatarEditable ? `
                    <label class="util-btn" style="cursor:pointer;">
                      <span>Upload Photo</span>
                      <input type="file" id="avatarFileInput" accept="image/png,image/jpeg,image/webp" style="display:none;">
                    </label>
                    ${u.avatarData ? `<button class="row-btn danger" type="button" id="removeAvatarBtn">Remove Photo</button>` : ''}
                  ` : `<span class="badge warn">Avatar upload disabled by Admin</span>`}
                </div>
                ${avatarEditable ? `
                  <div class="swatch-row">
                    <span style="font-size:11.5px;color:var(--ink-muted);">Or monogram tone:</span>
                    ${swatches.map((hex) => `<button type="button" class="color-dot" data-avatar-color="${hex}" style="background:${hex};" aria-pressed="${!u.avatarData && u.avatarColor === hex}" aria-label="Avatar color ${hex}"></button>`).join('')}
                  </div>
                ` : ''}
              </div>
            </div>

            <div class="form-grid">
              <div class="f-field"><label for="pName">Display Name</label><input id="pName" name="name" value="${esc(u.name)}" required></div>
              <div class="f-field">
                <label for="pPhone">Mobile / Phone Number ${!phoneEditable ? '(Admin Managed)' : ''}</label>
                <input id="pPhone" name="phone" value="${esc(u.phone)}" ${!phoneEditable ? 'disabled' : ''}>
                <div class="f-help">${phoneEditable ? 'Self-editable — old & new numbers are logged in Audit Trail.' : 'Disabled by Admin security policy.'}</div>
              </div>
              <div class="f-field col-span-2">
                <label for="pEmail">Login Email ${emailEditable ? '' : '(Verified · Admin Managed)'}</label>
                <div style="display:flex;gap:8px;align-items:center;">
                  <input id="pEmail" name="email" type="email" value="${esc(u.email)}" ${!emailEditable ? 'disabled' : ''} style="flex:1;">
                  ${!emailEditable ? `<button class="util-btn" type="button" id="reqEmailBtn">Request Change</button>` : ''}
                </div>
                <div class="f-help">${emailEditable ? 'Super Admin can update login email directly.' : 'Locked to protect financial audit attribution — request Admin to update.'}</div>
              </div>
              <div class="f-field"><label>Assigned Role (Read-Only)</label><input value="${esc(role?.name || '—')}" disabled></div>
              <div class="f-field"><label>Branch / Project Scope (Read-Only)</label><input value="${esc(u.scope)}" disabled></div>
            </div>

            <div style="margin-top:16px;display:flex;justify-content:flex-end;">
              <button class="btn-primary" type="submit">Save Profile Changes</button>
            </div>
          </form>

          <form id="profilePasswordForm" class="settings-card">
            <h2>Change Password</h2>
            <p class="settings-desc">Minimum 10 characters recommended. Invalidates other devices upon update.</p>
            <div class="form-grid">
              <div class="f-field col-span-2"><label for="pwCur">Current Password</label><input id="pwCur" name="cur" type="password" placeholder="••••••••••" required></div>
              <div class="f-field"><label for="pwNew">New Password</label><input id="pwNew" name="nw" type="password" placeholder="Min 10 characters" required></div>
              <div class="f-field"><label for="pwConf">Confirm New Password</label><input id="pwConf" name="cf" type="password" placeholder="Re-enter new password" required></div>
            </div>
            <div style="margin-top:14px;display:flex;justify-content:flex-end;">
              <button class="util-btn" type="submit">Update Password</button>
            </div>
          </form>
        </div>

        <div>
          <div class="settings-card">
            <h2>Workspace Preferences</h2>
            <p class="settings-desc">Personal ergonomics stored per user account.</p>
            <div class="form-grid">
              <div class="f-field">
                <label for="prefDensity">Table Row Density</label>
                <select id="prefDensity">
                  <option value="comfortable" ${s.density === 'comfortable' ? 'selected' : ''}>Comfortable (Standard)</option>
                  <option value="compact" ${s.density === 'compact' ? 'selected' : ''}>Compact (High-Density Ledger)</option>
                </select>
              </div>
              <div class="f-field">
                <label for="prefLanding">Default Landing Page</label>
                <select id="prefLanding">
                  <option value="overview" ${u.landing === 'overview' ? 'selected' : ''}>Company Overview</option>
                  <option value="projects" ${u.landing === 'projects' ? 'selected' : ''}>Projects</option>
                  <option value="client-payments" ${u.landing === 'client-payments' ? 'selected' : ''}>Client Payments</option>
                  <option value="project-expenses" ${u.landing === 'project-expenses' ? 'selected' : ''}>Project &amp; Labor Expenses</option>
                </select>
              </div>
            </div>
          </div>

          <div class="settings-card">
            <h2>My Active Permissions (${esc(role?.name)})</h2>
            <p class="settings-desc">Clear read-only breakdown of what your current role can access.</p>
            <ul style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;font-size:12.5px;">
              ${grantedSummary.map((g) => `
                <li style="display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid var(--border-hairline);padding-bottom:7px;">
                  <strong>${esc(g.label)}</strong>
                  <span class="mono" style="font-size:11px;color:var(--ink-muted);">${g.acts.join(', ')}</span>
                </li>
              `).join('')}
            </ul>
          </div>

          <div class="settings-card">
            <h2>Active Sessions (${u.sessions.length})</h2>
            <p class="settings-desc">Devices currently authenticated to your SDDL ERP account.</p>
            <ul style="list-style:none;margin:0 0 14px;padding:0;display:flex;flex-direction:column;gap:8px;font-size:12.5px;">
              ${u.sessions.map((sn, i) => `<li style="display:flex;justify-content:space-between;align-items:center;"><span>${esc(sn)}</span>${i === 0 ? '<span class="badge pos">This Device</span>' : ''}</li>`).join('')}
            </ul>
            ${u.sessions.length > 1 ? `<button class="row-btn danger" type="button" id="signOutOthersBtn">Sign Out Other Devices</button>` : ''}
          </div>
        </div>
      </div>
    `;

    // Profile event bindings
    document.getElementById('previewAsSelect').addEventListener('change', (e) => {
      state.currentUserId = e.target.value;
      const nextU = getCurrentUser();
      showToast(`Previewing ERP as ${nextU.name} (${getRole(nextU.roleId)?.name})`);
      renderCurrentView();
    });

    const avInput = document.getElementById('avatarFileInput');
    if (avInput) {
      avInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) return showToast('Avatar image must be under 2 MB.', 'err');
        const reader = new FileReader();
        reader.onload = () => {
          u.avatarData = String(reader.result || '');
          logAudit('UPDATE', u.id, `${u.name} uploaded a new profile avatar`);
          showToast('Profile avatar updated.');
          renderCurrentView();
        };
        reader.readAsDataURL(file);
      });
    }
    const remAv = document.getElementById('removeAvatarBtn');
    if (remAv) remAv.addEventListener('click', () => { u.avatarData = ''; showToast('Avatar photo removed.'); renderCurrentView(); });

    document.querySelectorAll('[data-avatar-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        u.avatarData = '';
        u.avatarColor = btn.dataset.avatarColor;
        showToast('Avatar color updated.');
        renderCurrentView();
      });
    });

    const reqEmail = document.getElementById('reqEmailBtn');
    if (reqEmail) {
      reqEmail.addEventListener('click', () => {
        logAudit('REQUEST', u.id, `${u.name} requested login email change review from Super Admin`);
        showToast('Email change request sent to Super Admin and logged in Audit Trail.');
      });
    }

    document.getElementById('profileDetailsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const newName = String(fd.get('name') || '').trim();
      if (!newName) return showToast('Display name cannot be empty.', 'err');
      const oldPhone = u.phone;
      u.name = newName;
      if (phoneEditable) {
        const newPhone = String(fd.get('phone') || '').trim();
        if (newPhone && newPhone !== oldPhone) {
          u.phone = newPhone;
          logAudit('UPDATE', u.id, `Phone updated (${oldPhone} → ${newPhone})`);
        }
      }
      if (emailEditable) {
        const newEmail = String(fd.get('email') || '').trim();
        if (newEmail && newEmail !== u.email) {
          logAudit('UPDATE', u.id, `Login email updated (${u.email} → ${newEmail})`);
          u.email = newEmail;
        }
      }
      showToast('Profile saved.');
      renderCurrentView();
    });

    document.getElementById('profilePasswordForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nw = String(fd.get('nw') || ''), cf = String(fd.get('cf') || '');
      if (nw.length < 10) return showToast('New password must be at least 10 characters.', 'err');
      if (nw !== cf) return showToast('Passwords do not match.', 'err');
      logAudit('SECURITY', u.id, `${u.name} changed account password`);
      showToast('Password updated successfully.');
      e.target.reset();
    });

    document.getElementById('prefDensity').addEventListener('change', (e) => {
      state.settings.density = e.target.value;
      updateSidebarCounts();
      showToast(`Table density set to ${e.target.value}.`);
    });
    document.getElementById('prefLanding').addEventListener('change', (e) => {
      u.landing = e.target.value;
      showToast('Default landing page updated.');
    });
    const signOutOthers = document.getElementById('signOutOthersBtn');
    if (signOutOthers) {
      signOutOthers.addEventListener('click', () => {
        u.sessions = [u.sessions[0]];
        logAudit('SECURITY', u.id, `${u.name} revoked other active sessions`);
        showToast('Signed out of all other devices.');
        renderProfile();
      });
    }
  }

  // ==================== 6. WORKING PREVIEW CRUD FORMS (NATIVE <dialog>) ====================
  const formDialog = document.getElementById('formDialog');
  const formDlgTitle = document.getElementById('formDlgTitle');
  const formDlgBody = document.getElementById('formDlgBody');
  const dynamicForm = document.getElementById('dynamicForm');
  let activeFormKind = null;
  const todayISO = '2026-12-31';

  function buildCategoryOptgroups(kind, selectedVal = '') {
    const tree = kind === 'direct' ? EXPENSE_TREE.direct : EXPENSE_TREE.project;
    return Object.entries(tree).map(([parent, kids]) =>
      `<optgroup label="${esc(parent)}">${kids.map((c) => {
        const val = `${parent}|||${c}`;
        return `<option value="${esc(val)}" ${val === selectedVal ? 'selected' : ''}>${esc(parent)} → ${esc(c)}</option>`;
      }).join('')}</optgroup>`
    ).join('');
  }

  let activeEditId = null;

  function openFormModal(kind, preset = {}) {
    activeFormKind = kind;
    activeEditId = preset.editId || null;
    const errBox = `<div class="f-err" id="formErr"></div>`;

    if (kind === 'project') {
      const rec = activeEditId ? getProject(activeEditId) : null;
      const presetCus = !rec && preset.clientId ? getCustomer(preset.clientId) : null;
      const initClient = rec ? projectClientInfo(rec) : (presetCus ? { id: presetCus.id, name: presetCus.name, phone: presetCus.phone } : { id: '', name: '', phone: '' });
      const initAuth = rec ? projectAuthInfo(rec) : { id: '', name: '', phone: '', isStaff: false };
      formDlgTitle.textContent = rec ? `Edit Project — ${rec.id}` : 'New Project / Service Contract';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field col-span-2"><label for="fName">Project Name *</label><input id="fName" name="name" required value="${esc(rec?.name || '')}" placeholder="e.g. Mr. Karim — 5-Story Residence"></div>

          <div class="f-field">
            <label for="fClient"><span>Client (Search Name or Phone) *</span><span id="fClientBadge"></span></label>
            <div class="combo-wrap">
              <input type="hidden" id="fClientId" name="clientId" value="${esc(initClient.id)}">
              <input id="fClient" name="client" required autocomplete="off" value="${esc(initClient.name)}" placeholder="Type name or phone (e.g. Rony or 01712)…">
              <div class="combo-menu" id="fClientMenu" role="listbox" aria-label="Matching clients"></div>
            </div>
            <div class="f-help">Select an existing client to prevent duplicates, or type a new one to auto-create.</div>
          </div>

          <div class="f-field">
            <label for="fClientPhone"><span>Client Phone *</span><span style="font-size:10.5px;font-weight:400;color:var(--ink-muted);">Also searches directory</span></label>
            <input id="fClientPhone" name="clientPhone" required autocomplete="off" value="${esc(initClient.phone === '—' ? '' : initClient.phone)}" placeholder="+880 17XX-XXXXXX">
            <div class="phone-match-hint" id="fClientPhoneHint"></div>
          </div>

          <div class="f-field"><label for="fVert">Business Vertical *</label>
            <select id="fVert" name="vertical">
              ${['Building Construction', 'Design', 'Piling', 'Interior'].map((v) => `<option value="${v}" ${rec?.vertical === v ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
          </div>
          <div class="f-field"><label for="fBudget">Contract Value / Budget (BDT) *</label><input id="fBudget" name="budget" type="number" min="1" required value="${rec ? rec.budget : ''}" placeholder="5000000"></div>

          <div class="f-field col-span-2"><label for="fLoc">Project Location *</label><input id="fLoc" name="location" required value="${esc(rec?.location || '')}" placeholder="Shariatpur / Madaripur / Dhaka"></div>

          <div class="f-field">
            <label for="fAuth"><span>Authorized In-Charge (Staff or Rep)</span><span id="fAuthBadge"></span></label>
            <div class="combo-wrap">
              <input type="hidden" id="fAuthEmpId" name="authorizedEmployeeId" value="${esc(initAuth.id)}">
              <input type="hidden" id="fAuthExtOk" name="authExternalConfirmed" value="${!initAuth.id && initAuth.name && initAuth.name !== '—' ? '1' : ''}">
              <input id="fAuth" name="authPerson" autocomplete="off" value="${esc(initAuth.name === '—' ? '' : initAuth.name)}" placeholder="Search SDDL staff by name or phone…">
              <div class="combo-menu" id="fAuthMenu" role="listbox" aria-label="Matching staff or representatives"></div>
            </div>
            <div class="f-help">Select SDDL HR staff, or explicitly choose "+ Use as External Rep" to prevent typos.</div>
          </div>

          <div class="f-field">
            <label for="fPhone"><span>Authorized Phone</span><span style="font-size:10.5px;font-weight:400;color:var(--ink-muted);">Auto-filled or reverse lookup</span></label>
            <input id="fPhone" name="authPhone" autocomplete="off" value="${esc(initAuth.phone === '—' ? '' : initAuth.phone)}" placeholder="+880 17XX-XXXXXX">
            <div class="phone-match-hint" id="fAuthPhoneHint"></div>
          </div>

          ${rec ? `<div class="f-field col-span-2"><label style="justify-content:flex-start;gap:8px;cursor:pointer;"><input type="checkbox" name="active" ${rec.active ? 'checked' : ''}> Active project (uncheck to close/archive)</label></div>` : ''}
        </div>
      `;

      // Reusable bi-directional (Name <-> Phone) searchable combobox helper
      const wireLookup = ({ nameEl, phoneEl, idEl, confirmEl, menuEl, badgeEl, phoneHintEl, getItems, linkedLabel, newLabel, unconfirmedLabel, createPromptText, allowCreateHint }) => {
        let activeIdx = -1;
        let currentOpts = [];

        const renderBadge = () => {
          const linkedId = idEl.value;
          const isConfirmedExt = confirmEl && confirmEl.value === '1';
          const typedName = nameEl.value.trim();
          if (linkedId) {
            badgeEl.innerHTML = `<span class="combo-pill">${linkedLabel} <button type="button" data-unlink title="Unlink">×</button></span>`;
            badgeEl.querySelector('[data-unlink]').addEventListener('click', () => {
              idEl.value = '';
              if (confirmEl) confirmEl.value = '';
              nameEl.value = '';
              phoneEl.value = '';
              phoneHintEl.classList.remove('show');
              renderBadge();
              nameEl.focus();
            });
          } else if (isConfirmedExt && typedName) {
            badgeEl.innerHTML = `<span class="combo-pill new">${newLabel} <button type="button" data-unlink title="Clear">×</button></span>`;
            badgeEl.querySelector('[data-unlink]').addEventListener('click', () => {
              if (confirmEl) confirmEl.value = '';
              nameEl.value = '';
              phoneEl.value = '';
              renderBadge();
              nameEl.focus();
            });
          } else if (typedName) {
            badgeEl.innerHTML = `<span class="combo-pill new">${unconfirmedLabel || newLabel}</span>`;
          } else {
            badgeEl.innerHTML = '';
          }
        };

        const selectItem = (item) => {
          idEl.value = item.id || '';
          if (confirmEl) confirmEl.value = item.id ? '' : '1';
          nameEl.value = item.name;
          phoneEl.value = item.phone && item.phone !== '—' ? item.phone : '';
          menuEl.classList.remove('open');
          phoneHintEl.classList.remove('show');
          renderBadge();
        };

        const showMenu = (query) => {
          const q = String(query || '').trim();
          const all = getItems();
          currentOpts = !q ? all.slice(0, 6) : all.filter((it) => {
            const byName = fuzzyScore(q, `${it.name} ${it.sub || ''} ${it.phone || ''}`).matched;
            const byPhone = phoneMatches(q, it.phone);
            return byName || byPhone;
          }).slice(0, 6);
          activeIdx = -1;

          const optsHtml = currentOpts.map((it, idx) => `
            <button type="button" class="combo-opt" data-opt-idx="${idx}" role="option" aria-selected="false">
              <div>
                <strong>${esc(it.name)}</strong>
                <div class="combo-opt-sub">${esc(it.phone || 'No phone')}${it.sub ? ` · ${esc(it.sub)}` : ''}</div>
              </div>
              <span class="badge ${it.badgeClass || ''}">${esc(it.badge)}</span>
            </button>
          `).join('');

          const exactName = q && all.some((it) => it.name.toLowerCase() === q.toLowerCase());
          const createHtml = (allowCreateHint && q && !exactName) ? `
            <button type="button" class="combo-opt combo-create" data-create-new="1">
              <span>${createPromptText(esc(q))}</span>
              <span class="badge warn">${confirmEl ? 'External' : 'New'}</span>
            </button>
          ` : '';

          if (!optsHtml && !createHtml) { menuEl.classList.remove('open'); return; }
          menuEl.innerHTML = optsHtml + createHtml;
          menuEl.classList.add('open');

          menuEl.querySelectorAll('[data-opt-idx]').forEach((btn) => {
            btn.addEventListener('mousedown', (ev) => {
              ev.preventDefault();
              selectItem(currentOpts[Number(btn.dataset.optIdx)]);
            });
          });
          const crBtn = menuEl.querySelector('[data-create-new]');
          if (crBtn) {
            crBtn.addEventListener('mousedown', (ev) => {
              ev.preventDefault();
              idEl.value = '';
              if (confirmEl) confirmEl.value = '1';
              menuEl.classList.remove('open');
              renderBadge();
              phoneEl.focus();
            });
          }
        };

        const checkPhoneReverse = () => {
          const val = phoneEl.value.trim();
          const digits = normPhone(val);
          if (digits.length < 4) { phoneHintEl.classList.remove('show'); return; }
          const hit = getItems().find((it) => it.phone && phoneMatches(val, it.phone));
          if (hit && hit.id !== idEl.value) {
            phoneHintEl.innerHTML = `<span>Match: <strong>${esc(hit.name)}</strong> (${esc(hit.phone)})</span><button type="button" class="row-btn">Use This</button>`;
            phoneHintEl.classList.add('show');
            phoneHintEl.querySelector('button').addEventListener('click', () => selectItem(hit));
          } else {
            phoneHintEl.classList.remove('show');
          }
        };

        nameEl.addEventListener('focus', () => showMenu(nameEl.value));
        nameEl.addEventListener('input', () => {
          idEl.value = '';
          if (confirmEl) confirmEl.value = '';
          renderBadge();
          showMenu(nameEl.value);
        });
        nameEl.addEventListener('keydown', (e) => {
          if (!menuEl.classList.contains('open')) return;
          const opts = menuEl.querySelectorAll('[data-opt-idx]');
          if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = Math.min(opts.length - 1, activeIdx + 1); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = Math.max(0, activeIdx - 1); }
          else if (e.key === 'Enter' && activeIdx >= 0 && currentOpts[activeIdx]) { e.preventDefault(); selectItem(currentOpts[activeIdx]); return; }
          else if (e.key === 'Escape') { e.stopPropagation(); menuEl.classList.remove('open'); return; }
          opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === activeIdx)));
        });
        nameEl.addEventListener('blur', () => setTimeout(() => menuEl.classList.remove('open'), 130));
        phoneEl.addEventListener('input', checkPhoneReverse);
        renderBadge();
      };

      // Wire Client combobox (Customers directory — deduplicated by ID & Phone)
      wireLookup({
        nameEl: document.getElementById('fClient'),
        phoneEl: document.getElementById('fClientPhone'),
        idEl: document.getElementById('fClientId'),
        confirmEl: null,
        menuEl: document.getElementById('fClientMenu'),
        badgeEl: document.getElementById('fClientBadge'),
        phoneHintEl: document.getElementById('fClientPhoneHint'),
        linkedLabel: 'Existing Client',
        newLabel: 'Will Create Client',
        createPromptText: (q) => `+ Create new client "${q}" on save`,
        allowCreateHint: true,
        getItems: () => state.customers.map((c) => {
          const pCount = state.projects.filter((p) => p.clientId === c.id).length;
          return {
            id: c.id, name: c.name, phone: c.phone,
            sub: `${c.category} · ${c.address}${pCount ? ` · ${pCount} proj` : ''}`,
            badge: c.id, badgeClass: 'accent'
          };
        })
      });

      // Wire Authorized In-Charge combobox (HR Employees default + explicit opt-in for External Rep)
      wireLookup({
        nameEl: document.getElementById('fAuth'),
        phoneEl: document.getElementById('fPhone'),
        idEl: document.getElementById('fAuthEmpId'),
        confirmEl: document.getElementById('fAuthExtOk'),
        menuEl: document.getElementById('fAuthMenu'),
        badgeEl: document.getElementById('fAuthBadge'),
        phoneHintEl: document.getElementById('fAuthPhoneHint'),
        linkedLabel: 'HR Staff Linked',
        newLabel: 'External Rep ✓',
        unconfirmedLabel: 'Select Staff or Click + External',
        createPromptText: (q) => `+ Use "${q}" as External Representative (not on HR payroll)`,
        allowCreateHint: true,
        getItems: () => {
          const staff = state.employees.map((e) => ({
            id: e.id, name: e.name, phone: e.phone,
            sub: `${e.designation} · ${e.assignType === 'office' ? e.office : e.projectId}`,
            badge: 'HR Staff', badgeClass: 'pos'
          }));
          const seenExt = new Set(staff.map((s) => s.name.toLowerCase()));
          const extReps = [];
          for (const pr of state.projects) {
            if (!pr.authorizedEmployeeId && pr.authPerson && !seenExt.has(pr.authPerson.toLowerCase())) {
              seenExt.add(pr.authPerson.toLowerCase());
              extReps.push({ id: '', name: pr.authPerson, phone: pr.authPhone, sub: 'Previous External Representative', badge: 'Past Rep', badgeClass: '' });
            }
          }
          return [...staff, ...extReps];
        }
      });
    } else if (kind === 'clientPayment') {
      const rec = activeEditId ? state.clientPayments.find((c) => c.id === activeEditId) : null;
      const selProj = rec?.projectId || preset.projectId;
      formDlgTitle.textContent = rec ? `Edit Client Payment — ${rec.id}` : 'Record Client Payment (Generates A4 Receipt)';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field col-span-2"><label for="fProj">Project *</label>
            <select id="fProj" name="projectId">${state.projects.map((p) => `<option value="${p.id}" ${selProj === p.id ? 'selected' : ''}>${p.id} · ${esc(p.name)}</option>`).join('')}</select>
          </div>
          <div class="f-field"><label for="fDate">Payment Date *</label><input id="fDate" name="date" type="date" value="${rec?.date || todayISO}" required></div>
          <div class="f-field"><label for="fAmt">Amount (BDT) *</label><input id="fAmt" name="amount" type="number" min="1" required value="${rec ? rec.amount : ''}" placeholder="500000"><div class="f-help mono" id="fWordsPreview">${takaInWords(rec?.amount || 0)}</div></div>
          <div class="f-field"><label for="fType">Payment Type</label><select id="fType" name="type">${['Advance', 'Running', 'Final', 'Other'].map((t) => `<option ${(rec?.type || 'Running') === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fMethod">Payment Method</label><select id="fMethod" name="method">${PAYMENT_METHODS.map((m) => `<option ${rec?.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fSig">Receipt Signatory</label><select id="fSig" name="signatory">${SIGNATORIES.map((s) => `<option ${rec?.signatory === s.name ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fNote">Note / Slip Ref</label><input id="fNote" name="note" value="${esc(rec?.note || '')}" placeholder="Bank ref or bill stage"></div>
        </div>
      `;
      document.getElementById('fAmt').addEventListener('input', (e) => {
        document.getElementById('fWordsPreview').textContent = takaInWords(Number(e.target.value));
      });
    } else if (kind === 'purchase') {
      const rec = activeEditId ? state.purchases.find((p) => p.id === activeEditId) : null;
      const isSite = Boolean(rec?.projectId);
      formDlgTitle.textContent = rec ? `Edit Purchase — ${rec.id}` : 'New Material Purchase Invoice (Multi-Item)';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field"><label for="fSup">Supplier *</label><select id="fSup" name="supplierId">${state.suppliers.map((s) => `<option value="${s.id}" ${rec?.supplierId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fDate">Invoice Date *</label><input id="fDate" name="date" type="date" value="${rec?.date || todayISO}" required></div>
          <div class="f-field col-span-2">
            <label for="fProj"><span>Allocation Scope *</span><span id="purScopeBadge" class="badge ${isSite ? 'accent' : 'pos'}">${isSite ? 'Direct Site Cost (Auto-Mapped Per Item)' : 'Central Warehouse Stock Asset'}</span></label>
            <select id="fProj" name="projectId">
              <option value="">Central Warehouse Stock (No Project — Inventory Asset)</option>
              ${state.projects.map((p) => `<option value="${p.id}" ${rec?.projectId === p.id ? 'selected' : ''}>${p.id} · ${esc(projectClientInfo(p).name)} — ${esc(p.name)} (${p.vertical})</option>`).join('')}
            </select>
            <div class="f-help" id="purScopeHelp">${isSite ? 'Each material line automatically maps to its Work Head → Sub-Category (no mismatched header category).' : 'Warehouse stock is an inventory asset — no project expense category is needed.'}</div>
          </div>
          <div class="f-field col-span-2">
            <div style="display:flex;justify-content:space-between;align-items:center;"><label style="margin:0;">Material Line Items *</label><button class="row-btn" type="button" id="addLineRowBtn">+ Add Item</button></div>
            <table class="line-items-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th class="li-cat-col" style="${isSite ? '' : 'display:none;'}">Work Head (Auto)</th>
                  <th style="width:82px;">Qty</th>
                  <th style="width:100px;">Rate (৳)</th>
                  <th class="num" style="width:105px;">Amount</th>
                  <th style="width:32px;"></th>
                </tr>
              </thead>
              <tbody id="lineItemsBody"></tbody>
            </table>
            <div class="mono" style="text-align:right;margin-top:8px;font-weight:600;" id="lineGrandTotal">Grand Total: ৳ 0</div>
          </div>
        </div>
      `;
      const syncPurchaseScopeUI = () => {
        const pid = document.getElementById('fProj').value;
        const proj = pid ? getProject(pid) : null;
        const siteMode = Boolean(proj);
        const badge = document.getElementById('purScopeBadge');
        badge.className = `badge ${siteMode ? 'accent' : 'pos'}`;
        badge.textContent = siteMode ? 'Direct Site Cost (Auto-Mapped Per Item)' : 'Central Warehouse Stock Asset';
        document.getElementById('purScopeHelp').textContent = siteMode
          ? 'Each material line automatically maps to its Work Head → Sub-Category (no mismatched header category).'
          : 'Warehouse stock is an inventory asset — no project expense category is needed.';
        document.querySelectorAll('.li-cat-col').forEach((el) => { el.style.display = siteMode ? '' : 'none'; });
      };
      if (rec?.items?.length) rec.items.forEach((it) => addMasterDetailRow('purchase', {}, it));
      else addMasterDetailRow('purchase');
      syncPurchaseScopeUI();
      document.getElementById('fProj').addEventListener('change', syncPurchaseScopeUI);
      document.getElementById('addLineRowBtn').addEventListener('click', () => { addMasterDetailRow('purchase'); syncPurchaseScopeUI(); });
    } else if (kind === 'sale') {
      if (!state.settings.enableMaterialSales) {
        return showToast('Material Sales module is currently disabled in Settings → Receipts & Stock Rules.', 'warn');
      }
      const rec = activeEditId ? state.sales.find((s) => s.id === activeEditId) : null;
      const stockMap = Object.fromEntries(computeStockRows().map((r) => [r.id, r]));
      formDlgTitle.textContent = rec ? `Edit Material Sale — ${rec.id}` : 'New Material Sale (tracks_stock Enforced)';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field"><label for="fCus">Customer *</label><select id="fCus" name="customerId">${state.customers.map((c) => `<option value="${c.id}" ${rec?.customerId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fCat">Sale Category</label><select id="fCat" name="categoryId">${SALE_CATEGORIES.map((c) => `<option value="${c.id}" ${rec?.categoryId === c.id ? 'selected' : ''}>${esc(c.name)} ${c.tracksStock ? '(Stock Checked)' : ''}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fDate">Sale Date *</label><input id="fDate" name="date" type="date" value="${rec?.date || todayISO}" required></div>
          <div class="f-field"><label for="fDisc">Discount (BDT)</label><input id="fDisc" name="discount" type="number" min="0" value="${rec ? rec.discount : 0}"></div>
          <div class="f-field col-span-2">
            <div style="display:flex;justify-content:space-between;align-items:center;"><label style="margin:0;">Items (Available Warehouse Qty Shown) *</label><button class="row-btn" type="button" id="addLineRowBtn">+ Add Item</button></div>
            <table class="line-items-table"><thead><tr><th>Material (In Stock)</th><th style="width:90px;">Qty</th><th style="width:110px;">Rate (৳)</th><th class="num" style="width:110px;">Amount</th><th style="width:32px;"></th></tr></thead><tbody id="lineItemsBody"></tbody></table>
            <div class="mono" style="text-align:right;margin-top:8px;font-weight:600;" id="lineGrandTotal">Net Total: ৳ 0</div>
          </div>
          ${!rec ? `
            <div class="f-field"><label for="fInitPay">Initial Payment Received (BDT)</label><input id="fInitPay" name="initPay" type="number" min="0" value="0"></div>
            <div class="f-field"><label for="fMethod">Payment Method</label><select id="fMethod" name="method">${PAYMENT_METHODS.map((m) => `<option>${m}</option>`).join('')}</select></div>
          ` : ''}
        </div>
      `;
      if (rec?.items?.length) rec.items.forEach((it) => addMasterDetailRow('sale', stockMap, it));
      else addMasterDetailRow('sale', stockMap);
      document.getElementById('addLineRowBtn').addEventListener('click', () => addMasterDetailRow('sale', stockMap));
    } else if (kind === 'supplierPayment') {
      const rec = activeEditId ? state.supplierPayments.find((s) => s.id === activeEditId) : null;
      formDlgTitle.textContent = rec ? `Edit Supplier Payment — ${rec.id}` : 'Record Supplier Payment';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field"><label for="fSup">Supplier *</label><select id="fSup" name="supplierId">${state.suppliers.map((s) => `<option value="${s.id}" ${rec?.supplierId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fPur">For Purchase (Optional)</label><select id="fPur" name="purchaseId"><option value="">General Account</option>${state.purchases.map((p) => `<option value="${p.id}" ${rec?.purchaseId === p.id ? 'selected' : ''}>${p.id}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fDate">Date *</label><input id="fDate" name="date" type="date" value="${rec?.date || todayISO}" required></div>
          <div class="f-field"><label for="fAmt">Amount (BDT) *</label><input id="fAmt" name="amount" type="number" min="1" required value="${rec ? rec.amount : ''}" placeholder="250000"></div>
          <div class="f-field"><label for="fMethod">Payment Method</label><select id="fMethod" name="method">${PAYMENT_METHODS.map((m) => `<option ${rec?.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fNote">Note</label><input id="fNote" name="note" value="${esc(rec?.note || '')}" placeholder="Challan / bill settlement"></div>
        </div>
      `;
    } else if (kind === 'projectExpense') {
      const rec = activeEditId ? state.projectExpenses.find((x) => x.id === activeEditId) : null;
      const initProj = getProject(rec?.projectId || preset.projectId) || state.projects[0];
      const catSel = rec ? `${rec.parent}|||${rec.child}` : '';
      formDlgTitle.textContent = rec ? `Edit Project Expense — ${rec.id}` : 'Record Project Expense / Labor Payment';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field col-span-2"><label for="fProj">Project * (Auto-filters valid 2-level Work Heads)</label>
            <select id="fProj" name="projectId">${state.projects.map((p) => `<option value="${p.id}" ${p.id === initProj.id ? 'selected' : ''}>${p.id} · ${esc(p.name)} [${p.kind === 'project' ? 'Project-wise' : 'Direct'}]</option>`).join('')}</select>
          </div>
          <div class="f-field col-span-2"><label for="fCat">Work Head → Sub-Category (Leaf Only) *</label><select id="fCat" name="catPair">${buildCategoryOptgroups(initProj.kind, catSel)}</select></div>
          <div class="f-field"><label for="fDate">Date *</label><input id="fDate" name="date" type="date" value="${rec?.date || todayISO}" required></div>
          <div class="f-field"><label for="fAmt">Amount (BDT) *</label><input id="fAmt" name="amount" type="number" min="1" required value="${rec ? rec.amount : ''}" placeholder="30000"></div>
          <div class="f-field"><label for="fPaidTo">Paid To (Mistri / Vendor) *</label><input id="fPaidTo" name="paidTo" required value="${esc(rec?.paidTo || '')}" placeholder="e.g. Mizan Mistri Gang"></div>
          <div class="f-field"><label for="fMethod">Payment Method</label><select id="fMethod" name="method">${PAYMENT_METHODS.map((m) => `<option ${rec?.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
          <div class="f-field col-span-2"><label for="fDesc">Description *</label><input id="fDesc" name="desc" required value="${esc(rec?.desc || '')}" placeholder="e.g. Civil Work Labor Payment or 22 No. Guna 5kg"></div>
        </div>
      `;
      document.getElementById('fProj').addEventListener('change', (e) => {
        const pr = getProject(e.target.value);
        document.getElementById('fCat').innerHTML = buildCategoryOptgroups(pr?.kind || 'project');
      });
    } else if (kind === 'officeExpense') {
      const rec = activeEditId ? state.officeExpenses.find((x) => x.id === activeEditId) : null;
      formDlgTitle.textContent = rec ? `Edit Office Expense — ${rec.id}` : 'Record Office / Branch Expense';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field"><label for="fOff">Branch / Office *</label><select id="fOff" name="office">${OFFICES.map((o) => `<option ${rec?.office === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fCat">Category *</label><select id="fCat" name="category">${OFFICE_EXP_CATEGORIES.filter((c) => c !== 'Staff Salary').map((c) => `<option ${rec?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select><div class="f-help">Staff Salary is managed via HR to prevent double-counting.</div></div>
          <div class="f-field"><label for="fDate">Date *</label><input id="fDate" name="date" type="date" value="${rec?.date || todayISO}" required></div>
          <div class="f-field"><label for="fAmt">Amount (BDT) *</label><input id="fAmt" name="amount" type="number" min="1" required value="${rec ? rec.amount : ''}" placeholder="15000"></div>
          <div class="f-field"><label for="fMethod">Method</label><select id="fMethod" name="method">${PAYMENT_METHODS.map((m) => `<option ${rec?.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fDesc">Description *</label><input id="fDesc" name="desc" required value="${esc(rec?.desc || '')}" placeholder="Rent, snacks, plotter paper…"></div>
        </div>
      `;
    } else if (kind === 'employee') {
      const rec = activeEditId ? getEmp(activeEditId) : null;
      const isOff = !rec || rec.assignType === 'office';
      formDlgTitle.textContent = rec ? `Edit Employee — ${rec.name}` : 'Add Employee (Strict Office XOR Project)';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field"><label for="fName">Full Name *</label><input id="fName" name="name" required value="${esc(rec?.name || '')}" placeholder="Engr. Hasan Mahmud"></div>
          <div class="f-field"><label for="fDesig">Designation *</label><input id="fDesig" name="designation" required value="${esc(rec?.designation || '')}" placeholder="Site Supervisor"></div>
          <div class="f-field"><label for="fAssignType">Assigned To (XOR Rule) *</label>
            <select id="fAssignType" name="assignType"><option value="office" ${isOff ? 'selected' : ''}>Company Branch / Office</option><option value="project" ${!isOff ? 'selected' : ''}>Dedicated Construction Project</option></select>
          </div>
          <div class="f-field" id="fAssignTargetWrap"><label for="fAssignTarget">Select ${isOff ? 'Office' : 'Project'} *</label>
            <select id="fAssignTarget" name="assignTarget">${isOff ? OFFICES.map((o) => `<option value="${o}" ${rec?.office === o ? 'selected' : ''}>${o}</option>`).join('') : state.projects.map((p) => `<option value="${p.id}" ${rec?.projectId === p.id ? 'selected' : ''}>${p.id} · ${esc(p.name)}</option>`).join('')}</select>
          </div>
          <div class="f-field"><label for="fJoin">Joining Date *</label><input id="fJoin" name="joining" type="date" value="${rec?.joining || todayISO}" required></div>
          <div class="f-field"><label for="fSal">Monthly Salary (BDT) *</label><input id="fSal" name="salary" type="number" min="1" required value="${rec ? rec.salary : ''}" placeholder="35000">${rec ? `<div class="f-help">For raises/promotions, use <strong>Promote / Raise</strong> to preserve past payroll history.</div>` : ''}</div>
          <div class="f-field col-span-2"><label for="fPhone">Phone</label><input id="fPhone" name="phone" value="${esc(rec?.phone || '')}" placeholder="+880 17XX-XXXXXX"></div>
        </div>
      `;
      document.getElementById('fAssignType').addEventListener('change', (e) => {
        const off = e.target.value === 'office';
        const wrap = document.getElementById('fAssignTargetWrap');
        wrap.innerHTML = `<label for="fAssignTarget">Select ${off ? 'Office' : 'Project'} *</label>
          <select id="fAssignTarget" name="assignTarget">${off ? OFFICES.map((o) => `<option value="${o}">${o}</option>`).join('') : state.projects.map((p) => `<option value="${p.id}">${p.id} · ${esc(p.name)}</option>`).join('')}</select>`;
      });
    } else if (kind === 'salaryRevision') {
      const initEmp = getEmp(preset.empId || state.selectedEmpId) || state.employees[0];
      formDlgTitle.textContent = 'Promote Employee / Salary Increment';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field col-span-2"><label for="fEmp">Employee *</label>
            <select id="fEmp" name="empId">${state.employees.map((e) => `<option value="${e.id}" ${initEmp && e.id === initEmp.id ? 'selected' : ''}>${esc(e.name)} — ${esc(e.designation)} (${fmtBDT(e.salary)}/mo)</option>`).join('')}</select>
          </div>
          <div class="f-field"><label for="fRevType">Revision Type *</label>
            <select id="fRevType" name="type">
              ${['Promotion & Increment', 'Annual Increment', 'Probation Confirmation', 'Designation Upgrade', 'Salary Adjustment'].map((t) => `<option>${t}</option>`).join('')}
            </select>
          </div>
          <div class="f-field"><label for="fEffDate">Effective From Date *</label><input id="fEffDate" name="effectiveFrom" type="date" value="${todayISO}" required><div class="f-help">Daily-prorated from this date; prior months stay unchanged.</div></div>
          <div class="f-field"><label for="fNewDesig">New Designation *</label><input id="fNewDesig" name="newDesignation" required value="${esc(initEmp?.designation || '')}" placeholder="e.g. Senior Site Engineer"></div>
          <div class="f-field"><label for="fNewSal">New Monthly Salary (BDT) *</label><input id="fNewSal" name="newSalary" type="number" min="1" required value="${initEmp ? initEmp.salary + 5000 : 50000}"><div class="f-help mono" id="revDeltaPreview"></div></div>
          <div class="f-field col-span-2"><label for="fReason">Approval Note / Reason *</label><input id="fReason" name="reason" required placeholder="e.g. Promoted after completing PR-0000001 structure on schedule"></div>
        </div>
      `;
      const syncRevPreview = () => {
        const curEmp = getEmp(document.getElementById('fEmp').value);
        const ns = Number(document.getElementById('fNewSal').value) || 0;
        if (!curEmp) return;
        const diff = ns - curEmp.salary;
        const pct = curEmp.salary > 0 ? ((diff / curEmp.salary) * 100).toFixed(1) : '0.0';
        document.getElementById('revDeltaPreview').textContent = `${diff >= 0 ? '+' : ''}${fmtBDT(diff)}/mo (${diff >= 0 ? '+' : ''}${pct}%) · Daily ~${fmtBDT(curEmp.salary / 30)} → ${fmtBDT(ns / 30)}`;
      };
      document.getElementById('fEmp').addEventListener('change', (e) => {
        const curEmp = getEmp(e.target.value);
        if (curEmp) {
          document.getElementById('fNewDesig').value = curEmp.designation;
          document.getElementById('fNewSal').value = curEmp.salary + 5000;
          syncRevPreview();
        }
      });
      document.getElementById('fNewSal').addEventListener('input', syncRevPreview);
      syncRevPreview();
    } else if (kind === 'salaryPayment') {
      const rec = activeEditId ? state.salaryPayments.find((x) => x.id === activeEditId) : null;
      formDlgTitle.textContent = rec ? `Edit Salary Payment — ${rec.id}` : 'Pay Salary / Advance (Auto-Syncs Office Expense)';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field col-span-2"><label for="fEmp">Employee *</label><select id="fEmp" name="empId" ${rec ? 'disabled' : ''}>${state.employees.map((e) => `<option value="${e.id}" ${rec?.empId === e.id ? 'selected' : ''}>${esc(e.name)} (${e.assignType === 'office' ? e.office : e.projectId}) — Balance: ${fmtBDT(empStats(e).netBalance)}</option>`).join('')}</select>${rec ? `<input type="hidden" name="empId" value="${rec.empId}">` : ''}</div>
          <div class="f-field"><label for="fDate">Date *</label><input id="fDate" name="date" type="date" value="${rec?.date || todayISO}" required></div>
          <div class="f-field"><label for="fAmt">Amount (BDT) *</label><input id="fAmt" name="amount" type="number" min="1" required value="${rec ? rec.amount : ''}" placeholder="45000"></div>
          <div class="f-field"><label for="fMethod">Method</label><select id="fMethod" name="method">${PAYMENT_METHODS.map((m) => `<option ${rec?.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fAdv">Payment Category</label><select id="fAdv" name="isAdvance"><option value="0" ${!rec?.isAdvance ? 'selected' : ''}>Regular Salary</option><option value="1" ${rec?.isAdvance ? 'selected' : ''}>Salary Advance</option></select></div>
          <div class="f-field col-span-2"><label for="fNote">Note</label><input id="fNote" name="note" value="${esc(rec?.note || '')}" placeholder="December salary disbursement"><div class="f-help">Automatically keeps its 1:1 Office Expense row synchronized.</div></div>
        </div>
      `;
    } else if (kind === 'absence') {
      const rec = activeEditId ? state.absences.find((x) => x.id === activeEditId) : null;
      formDlgTitle.textContent = rec ? `Edit Absence — ${rec.id}` : 'Log Employee Absence';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field col-span-2"><label for="fEmp">Employee *</label><select id="fEmp" name="empId">${state.employees.map((e) => `<option value="${e.id}" ${rec?.empId === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></div>
          <div class="f-field"><label for="fStart">Start Date *</label><input id="fStart" name="start" type="date" value="${rec?.start || todayISO}" required></div>
          <div class="f-field"><label for="fEnd">End Date</label><input id="fEnd" name="end" type="date" value="${rec?.end || todayISO}"></div>
          <div class="f-field"><label><input type="checkbox" name="halfDay" ${rec?.halfDay ? 'checked' : ''}> Half day (0.5 day)</label></div>
          <div class="f-field"><label><input type="checkbox" name="unpaid" ${!rec || rec.unpaid ? 'checked' : ''}> Unpaid (deduct from salary)</label></div>
          <div class="f-field col-span-2"><label for="fReason">Reason</label><input id="fReason" name="reason" value="${esc(rec?.reason || '')}" placeholder="Leave reason"></div>
        </div>
      `;
    } else if (kind === 'adjustment') {
      const rec = activeEditId ? state.adjustments.find((x) => x.id === activeEditId) : null;
      const initKind = rec?.kind || 'amount';
      const initVal = rec ? (rec.kind === 'amount' ? rec.amount : rec.basisVal) : '';
      formDlgTitle.textContent = rec ? `Edit Adjustment — ${rec.id}` : 'Add Deduction or Bonus';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field col-span-2"><label for="fEmp">Employee *</label><select id="fEmp" name="empId">${state.employees.map((e) => `<option value="${e.id}" ${rec?.empId === e.id ? 'selected' : ''}>${esc(e.name)} (${fmtBDT(e.salary)}/mo)</option>`).join('')}</select></div>
          <div class="f-field"><label for="fType">Adjustment Title *</label><input id="fType" name="type" required value="${esc(rec?.type || '')}" placeholder="e.g. Eid Bonus / Late Fine / Overtime"></div>
          <div class="f-field"><label for="fDir">Effect</label><select id="fDir" name="isDeduction"><option value="0" ${!rec?.isDeduction ? 'selected' : ''}>Bonus / Addition (+)</option><option value="1" ${rec?.isDeduction ? 'selected' : ''}>Deduction (−)</option></select></div>
          <div class="f-field"><label for="fAdjKind">Calculation Basis *</label>
            <select id="fAdjKind" name="adjKind">
              <option value="amount" ${initKind === 'amount' ? 'selected' : ''}>Fixed Amount (BDT)</option>
              <option value="percent" ${initKind === 'percent' ? 'selected' : ''}>Percentage of Monthly Salary (%)</option>
              <option value="days" ${initKind === 'days' ? 'selected' : ''}>Days of Salary (Days)</option>
            </select>
          </div>
          <div class="f-field"><label for="fDate">Date *</label><input id="fDate" name="date" type="date" value="${rec?.date || todayISO}" required></div>
          <div class="f-field col-span-2">
            <label for="fBasisVal" id="fBasisLbl">Amount (BDT) *</label>
            <input id="fBasisVal" name="basisVal" type="number" min="0.1" step="any" required value="${initVal}" placeholder="5000">
            <div class="f-help mono" id="adjCalcPreview"></div>
          </div>
          <div class="f-field col-span-2"><label for="fNote">Note</label><input id="fNote" name="note" value="${esc(rec?.note || '')}" placeholder="Reason for bonus or deduction (e.g. Eid-ul-Fitr 50% bonus or 3 late days = 1 day fine)"></div>
        </div>
      `;
      const syncAdjPreview = () => {
        const emp = getEmp(document.getElementById('fEmp').value);
        const k = document.getElementById('fAdjKind').value;
        const v = Number(document.getElementById('fBasisVal').value) || 0;
        const isDed = document.getElementById('fDir').value === '1';
        const lbl = document.getElementById('fBasisLbl');
        const inp = document.getElementById('fBasisVal');
        const prev = document.getElementById('adjCalcPreview');
        if (k === 'percent') { lbl.textContent = 'Percentage of Monthly Salary (%) *'; inp.placeholder = 'e.g. 50 for Eid bonus or 5 for PF'; }
        else if (k === 'days') { lbl.textContent = 'Number of Salary Days *'; inp.placeholder = 'e.g. 1 for late fine or 2 for weekend overtime'; }
        else { lbl.textContent = 'Fixed Amount (BDT) *'; inp.placeholder = 'e.g. 5000'; }
        if (!emp || v <= 0) { prev.textContent = ''; return; }
        const computed = k === 'percent' ? Math.round((emp.salary * v) / 100) : k === 'days' ? Math.round((emp.salary / 30) * v) : Math.round(v);
        const sign = isDed ? '−' : '+';
        prev.textContent = k === 'percent'
          ? `${v}% of ${fmtBDT(emp.salary)} = ${sign} ${fmtBDT(computed)}`
          : k === 'days'
            ? `${v} day${v === 1 ? '' : 's'} × ${fmtBDT(emp.salary / 30)}/day = ${sign} ${fmtBDT(computed)}`
            : `Fixed ledger impact: ${sign} ${fmtBDT(computed)}`;
      };
      ['fEmp', 'fAdjKind', 'fDir'].forEach((id) => document.getElementById(id).addEventListener('change', syncAdjPreview));
      document.getElementById('fBasisVal').addEventListener('input', syncAdjPreview);
      syncAdjPreview();
    } else if (kind === 'client' || kind === 'supplier') {
      const isSup = kind === 'supplier';
      const rec = activeEditId ? (isSup ? getSupplier(activeEditId) : getCustomer(activeEditId)) : null;
      formDlgTitle.textContent = rec ? `Edit ${isSup ? 'Supplier' : 'Client'} — ${rec.name}` : (isSup ? 'Add Material Supplier' : 'Add New Client');
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field"><label for="fName">${isSup ? 'Supplier' : 'Client'} Name *</label><input id="fName" name="name" required value="${esc(rec?.name || '')}" placeholder="${isSup ? 'e.g. Shariatpur Hardware Traders' : 'e.g. Mr. Karim Chowdhury'}"></div>
          <div class="f-field"><label for="fCat">Category *</label><input id="fCat" name="category" required value="${esc(rec?.category || (isSup ? 'Steel & Cement' : 'Project Client'))}" placeholder="${isSup ? 'Steel / Bricks / Sand' : 'Project Client / Developer JV'}"></div>
          <div class="f-field"><label for="fPhone">Phone Number *</label><input id="fPhone" name="phone" required value="${esc(rec?.phone || '')}" placeholder="+880 17XX-XXXXXX"></div>
          <div class="f-field"><label for="fEmail">Email (Optional)</label><input id="fEmail" name="email" type="email" value="${esc(rec?.email || '')}" placeholder="client@example.com"></div>
          <div class="f-field col-span-2"><label for="fAddr">Address / City</label><input id="fAddr" name="address" value="${esc(rec?.address || '')}" placeholder="Shariatpur / Madaripur / Dhaka"></div>
        </div>
      `;
    } else if (kind === 'user') {
      const editing = preset.userId ? state.users.find((u) => u.id === preset.userId) : null;
      formDlgTitle.textContent = editing ? `Edit User — ${editing.name}` : 'Create New ERP User';
      formDlgBody.innerHTML = errBox + `
        <input type="hidden" name="editUserId" value="${editing ? editing.id : ''}">
        <div class="form-grid">
          <div class="f-field"><label for="fName">Full Name *</label><input id="fName" name="name" required value="${editing ? esc(editing.name) : ''}" placeholder="e.g. Engr. Rakibul Islam"></div>
          <div class="f-field"><label for="fEmail">Login Email *</label><input id="fEmail" name="email" type="email" required value="${editing ? esc(editing.email) : ''}" placeholder="rakibul@sddl.com.bd"></div>
          <div class="f-field"><label for="fPhone">Phone Number *</label><input id="fPhone" name="phone" required value="${editing ? esc(editing.phone) : ''}" placeholder="+880 17XX-XXXXXX"></div>
          <div class="f-field"><label for="fRole">Assigned Role *</label>
            <select id="fRole" name="roleId">${state.roles.map((r) => `<option value="${r.id}" ${editing?.roleId === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>
          </div>
          <div class="f-field"><label for="fScope">Branch / Project Scope</label><input id="fScope" name="scope" value="${editing ? esc(editing.scope) : 'Shariatpur Office'}" placeholder="Shariatpur Office / PR-0000001 / All"></div>
          <div class="f-field"><label for="fTempPw">${editing ? 'Reset Password (Optional)' : 'Temporary Password *'}</label><input id="fTempPw" name="tempPw" type="password" placeholder="${editing ? 'Leave blank to keep' : 'Min 10 characters'}"></div>
        </div>
      `;
    } else if (kind === 'role') {
      formDlgTitle.textContent = 'Create Custom Role & Permission Set';
      formDlgBody.innerHTML = errBox + `
        <div class="form-grid">
          <div class="f-field"><label for="fRoleName">Role Name *</label><input id="fRoleName" name="name" required placeholder="e.g. Warehouse Storekeeper"></div>
          <div class="f-field"><label for="fClone">Start From Template</label>
            <select id="fClone" name="cloneFrom">
              <option value="">Blank (No Permissions)</option>
              ${state.roles.map((r) => `<option value="${r.id}">Copy from ${esc(r.name)}</option>`).join('')}
            </select>
          </div>
          <div class="f-field col-span-2"><label for="fDesc">Role Description *</label><input id="fDesc" name="desc" required placeholder="Controls Warehouse stock receipts, material sales, and low-stock alerts"></div>
        </div>
      `;
    }

    formDialog.showModal();
  }

  function addMasterDetailRow(mode, stockMap = {}, presetItem = null) {
    const tbody = document.getElementById('lineItemsBody');
    const tr = document.createElement('tr');
    const matOpts = state.materials.map((m) => {
      const stk = stockMap[m.id] ? ` (Avail: ${stockMap[m.id].inStock} ${m.unit})` : ` (${m.unit})`;
      return `<option value="${m.id}" ${presetItem?.materialId === m.id ? 'selected' : ''}>${esc(m.name)}${stk}</option>`;
    }).join('');
    const initMatId = presetItem?.materialId || state.materials[0].id;
    const initCat = (presetItem?.category || getMaterial(initMatId)?.defaultCategory || 'Civil Work → Rod').replace(' → ', '|||');
    const isPurchaseSite = mode === 'purchase' && Boolean(document.getElementById('fProj')?.value);
    const initQty = presetItem ? presetItem.qty : 10;
    const initRate = presetItem ? presetItem.rate : 550;
    tr.innerHTML = `
      <td><select class="li-mat">${matOpts}</select></td>
      ${mode === 'purchase' ? `<td class="li-cat-col" style="${isPurchaseSite ? '' : 'display:none;'}"><select class="li-cat">${buildCategoryOptgroups('project', initCat)}</select></td>` : ''}
      <td><input class="li-qty" type="number" min="0.1" step="any" value="${initQty}"></td>
      <td><input class="li-rate" type="number" min="1" step="any" value="${initRate}"></td>
      <td class="num li-amt">${fmtBDT(initQty * initRate)}</td>
      <td><button class="row-btn danger li-rem" type="button">×</button></td>
    `;
    tbody.appendChild(tr);

    if (mode === 'purchase') {
      const matSel = tr.querySelector('.li-mat');
      const catSel = tr.querySelector('.li-cat');
      matSel.addEventListener('change', () => {
        const m = getMaterial(matSel.value);
        if (m?.defaultCategory && catSel) catSel.value = m.defaultCategory.replace(' → ', '|||');
      });
    }

    const recalc = () => {
      let grand = 0;
      tbody.querySelectorAll('tr').forEach((row) => {
        const q = Number(row.querySelector('.li-qty').value) || 0;
        const r = Number(row.querySelector('.li-rate').value) || 0;
        const a = q * r;
        grand += a;
        row.querySelector('.li-amt').textContent = fmtBDT(a);
      });
      const disc = mode === 'sale' ? (Number(document.getElementById('fDisc')?.value) || 0) : 0;
      document.getElementById('lineGrandTotal').textContent = `${mode === 'sale' ? 'Net' : 'Grand'} Total: ${fmtBDT(Math.max(0, grand - disc))}`;
    };
    tr.querySelector('.li-qty').addEventListener('input', recalc);
    tr.querySelector('.li-rate').addEventListener('input', recalc);
    tr.querySelector('.li-rem').addEventListener('click', () => { if (tbody.children.length > 1) { tr.remove(); recalc(); } });
    recalc();
  }

  function showFormError(msg) {
    const box = document.getElementById('formErr');
    box.textContent = msg;
    box.classList.add('show');
  }

  dynamicForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(dynamicForm);
    const val = (k) => String(fd.get(k) || '').trim();
    const num = (k) => Number(fd.get(k)) || 0;

    if (activeFormKind === 'project') {
      if (!val('name') || !val('client') || !val('clientPhone') || num('budget') <= 0) {
        return showFormError('Project Name, Client Name, Client Phone, and positive Contract Value are required.');
      }
      // Resolve or auto-create normalized Client in state.customers (duplicate-phone guard)
      let clientId = val('clientId');
      const clientName = val('client');
      const clientPhone = val('clientPhone');
      let linkedCustomer = clientId ? getCustomer(clientId) : null;

      if (!linkedCustomer) {
        const phoneDup = state.customers.find((c) => normPhone(c.phone) && normPhone(c.phone) === normPhone(clientPhone));
        if (phoneDup) {
          return showFormError(`Duplicate Client Phone Blocked: ${clientPhone} already belongs to "${phoneDup.name}" (${phoneDup.id}). Click "Use This" under Client Phone or select them from the dropdown.`);
        }
        const newCusId = `CUS-${String(state.customers.length + 1).padStart(2, '0')}`;
        linkedCustomer = { id: newCusId, name: clientName, category: 'Project Client', phone: clientPhone, email: '', address: val('location') || 'Shariatpur' };
        state.customers.push(linkedCustomer);
        clientId = newCusId;
        logAudit('CREATE', newCusId, `Auto-created client "${clientName}" (${clientPhone}) from Project form`);
      } else if (clientPhone && clientPhone !== linkedCustomer.phone) {
        linkedCustomer.phone = clientPhone;
      }

      // Resolve optional HR Employee link for Authorized In-Charge (Option 2: explicit External Rep opt-in to block typos)
      let authEmpId = val('authorizedEmployeeId');
      const authExtConfirmed = val('authExternalConfirmed') === '1';
      const authName = val('authPerson');
      const authPhone = val('authPhone');
      if (!authEmpId && authName) {
        const exactEmp = state.employees.find((e) => e.name.toLowerCase() === authName.toLowerCase() || (authPhone && normPhone(e.phone) === normPhone(authPhone)));
        if (exactEmp) authEmpId = exactEmp.id;
      }
      if (authName && !authEmpId && !authExtConfirmed) {
        return showFormError(`Authorized In-Charge "${authName}" did not match any SDDL staff. Select an employee from the dropdown, or click "+ Use as External Representative" if they are outside SDDL.`);
      }
      const empRec = authEmpId ? getEmp(authEmpId) : null;

      const vertical = val('vertical');
      if (activeEditId) {
        const p = getProject(activeEditId);
        Object.assign(p, {
          name: val('name'), clientId: linkedCustomer.id, client: linkedCustomer.name, clientPhone: linkedCustomer.phone, vertical,
          kind: vertical === 'Building Construction' ? 'project' : 'direct',
          location: val('location') || p.location, budget: num('budget'),
          authorizedEmployeeId: empRec ? empRec.id : '',
          authPerson: empRec ? empRec.name : (authName || p.authPerson),
          authPhone: empRec ? empRec.phone : (authPhone || p.authPhone),
          active: fd.get('active') === 'on'
        });
        logAudit('UPDATE', p.id, `Updated project "${p.name}" (Client: ${linkedCustomer.name}, ${fmtBDT(p.budget)})`);
        showToast(`Project ${p.id} updated.`);
      } else {
        const id = `PR-${String(state.projects.length + 1).padStart(7, '0')}`;
        state.projects.unshift({
          id, name: val('name'), clientId: linkedCustomer.id, client: linkedCustomer.name, clientPhone: linkedCustomer.phone, vertical,
          kind: vertical === 'Building Construction' ? 'project' : 'direct',
          location: val('location') || 'Shariatpur', budget: num('budget'),
          start: todayISO, end: '',
          authorizedEmployeeId: empRec ? empRec.id : '',
          authPerson: empRec ? empRec.name : (authName || 'Engr. Arif Hossain'),
          authPhone: empRec ? empRec.phone : (authPhone || '—'),
          active: true
        });
        logAudit('CREATE', id, `Created ${vertical} project "${val('name')}" linked to ${linkedCustomer.id} (${linkedCustomer.name})`);
        showToast(`Project ${id} created & linked to ${linkedCustomer.name} (${linkedCustomer.id}).`);
      }
    } else if (activeFormKind === 'clientPayment') {
      if (num('amount') <= 0) return showFormError('Enter a positive payment amount.');
      if (activeEditId) {
        const c = state.clientPayments.find((x) => x.id === activeEditId);
        Object.assign(c, { projectId: val('projectId'), date: val('date'), amount: num('amount'), type: val('type'), method: val('method'), signatory: val('signatory'), note: val('note') });
        logAudit('UPDATE', c.id, `Updated client payment ${c.id} (${fmtBDT(c.amount)})`);
        showToast(`Payment ${c.id} updated.`);
      } else {
        const id = `${state.settings.receiptPrefix}${String(state.clientPayments.length + 1).padStart(3, '0')}`;
        state.clientPayments.unshift({
          id, projectId: val('projectId'), date: val('date'), amount: num('amount'),
          type: val('type'), method: val('method'), signatory: val('signatory'), note: val('note') || 'Installment receipt'
        });
        logAudit('CREATE', id, `Recorded client payment ${fmtBDT(num('amount'))} for ${val('projectId')}`);
        showToast(`Payment ${id} recorded — A4 Receipt ready.`);
      }
    } else if (activeFormKind === 'purchase') {
      const pid = val('projectId');
      const items = [...document.querySelectorAll('#lineItemsBody tr')].map((r) => {
        const materialId = r.querySelector('.li-mat').value;
        const catSel = r.querySelector('.li-cat');
        const category = pid ? (catSel ? catSel.value.replace('|||', ' → ') : (getMaterial(materialId)?.defaultCategory || '')) : '';
        return {
          materialId, category,
          qty: Number(r.querySelector('.li-qty').value) || 0,
          rate: Number(r.querySelector('.li-rate').value) || 0
        };
      }).filter((it) => it.qty > 0 && it.rate > 0);
      if (!items.length) return showFormError('Add at least one valid material item.');
      const catSummary = pid ? [...new Set(items.map((it) => it.category).filter(Boolean))].join(', ') : '';
      if (activeEditId) {
        const p = state.purchases.find((x) => x.id === activeEditId);
        if (state.settings.enforceDeleteBlocker) {
          const stockMap = Object.fromEntries(computeStockRows().map((r) => [r.id, r]));
          for (const oldIt of p.items) {
            const newQty = items.filter((i) => i.materialId === oldIt.materialId).reduce((s, i) => s + i.qty, 0);
            const cur = stockMap[oldIt.materialId];
            if (cur && (cur.boughtQty - oldIt.qty + newQty) < cur.soldQty) {
              return showFormError(`Stock Guard Blocked Edit: Reducing ${getMaterial(oldIt.materialId)?.name} would push stock below already-sold quantity.`);
            }
          }
        }
        Object.assign(p, { date: val('date'), supplierId: val('supplierId'), projectId: pid, category: catSummary, items });
        logAudit('UPDATE', p.id, `Updated purchase ${p.id} (${items.length} items)`);
        showToast(`Purchase ${p.id} updated.`);
      } else {
        const id = `PUR-2026-12-${String(state.purchases.length + 1).padStart(6, '0')}`;
        state.purchases.unshift({ id, date: val('date'), supplierId: val('supplierId'), projectId: pid, category: catSummary, notes: '', items });
        logAudit('CREATE', id, `Recorded purchase ${id} (${items.length} items)`);
        showToast(`Purchase ${id} saved & stock updated.`);
      }
    } else if (activeFormKind === 'sale') {
      const cat = SALE_CATEGORIES.find((c) => c.id === val('categoryId'));
      const stockMap = Object.fromEntries(computeStockRows().map((r) => [r.id, r]));
      const items = [...document.querySelectorAll('#lineItemsBody tr')].map((r) => ({
        materialId: r.querySelector('.li-mat').value, qty: Number(r.querySelector('.li-qty').value) || 0, rate: Number(r.querySelector('.li-rate').value) || 0
      })).filter((it) => it.qty > 0 && it.rate > 0);
      if (!items.length) return showFormError('Add at least one item.');
      const existing = activeEditId ? state.sales.find((x) => x.id === activeEditId) : null;
      if (cat?.tracksStock && state.settings.enforceTracksStock) {
        for (const it of items) {
          const prevQty = existing ? existing.items.filter((x) => x.materialId === it.materialId).reduce((s, x) => s + x.qty, 0) : 0;
          const avail = (stockMap[it.materialId]?.inStock || 0) + prevQty;
          if (it.qty > avail) {
            logAudit('BLOCKED', 'SALE', `Blocked oversell of ${getMaterial(it.materialId)?.name} (requested ${it.qty}, avail ${avail})`);
            return showFormError(`Stock Guard Blocked Sale: Only ${avail} ${getMaterial(it.materialId)?.unit} of ${getMaterial(it.materialId)?.name} available.`);
          }
        }
      }
      if (existing) {
        Object.assign(existing, { date: val('date'), customerId: val('customerId'), categoryId: val('categoryId'), discount: num('discount'), items });
        logAudit('UPDATE', existing.id, `Updated sale ${existing.id} (${fmtBDT(saleNet(existing))})`);
        showToast(`Sale ${existing.id} updated.`);
      } else {
        const id = `SAL-2026-${String(state.sales.length + 1).padStart(3, '0')}`;
        const initPay = num('initPay');
        state.sales.unshift({
          id, date: val('date'), customerId: val('customerId'), categoryId: val('categoryId'), discount: num('discount'), notes: '',
          items, payments: initPay > 0 ? [{ date: val('date'), amount: initPay, method: val('method') }] : []
        });
        logAudit('CREATE', id, `Recorded material sale ${id} (${fmtBDT(saleNet(state.sales[0]))})`);
        showToast(`Sale ${id} recorded & warehouse stock deducted.`);
      }
    } else if (activeFormKind === 'supplierPayment') {
      if (num('amount') <= 0) return showFormError('Enter a positive payment amount.');
      if (activeEditId) {
        const sp = state.supplierPayments.find((x) => x.id === activeEditId);
        Object.assign(sp, { supplierId: val('supplierId'), purchaseId: val('purchaseId'), date: val('date'), amount: num('amount'), method: val('method'), note: val('note') });
        logAudit('UPDATE', sp.id, `Updated supplier payment ${sp.id} (${fmtBDT(sp.amount)})`);
        showToast(`Supplier payment ${sp.id} updated.`);
      } else {
        const id = `SP-${String(state.supplierPayments.length + 1).padStart(2, '0')}`;
        state.supplierPayments.unshift({ id, supplierId: val('supplierId'), purchaseId: val('purchaseId'), date: val('date'), amount: num('amount'), method: val('method'), note: val('note') });
        logAudit('CREATE', id, `Paid ${fmtBDT(num('amount'))} to ${getSupplier(val('supplierId'))?.name}`);
        showToast(`Supplier payment ${id} saved.`);
      }
    } else if (activeFormKind === 'projectExpense') {
      if (num('amount') <= 0 || !val('desc')) return showFormError('Description and positive amount are required.');
      const [parent, child] = val('catPair').split('|||');
      if (activeEditId) {
        const ex = state.projectExpenses.find((x) => x.id === activeEditId);
        Object.assign(ex, { projectId: val('projectId'), date: val('date'), parent, child, desc: val('desc'), paidTo: val('paidTo') || 'Site Cash', method: val('method'), amount: num('amount') });
        logAudit('UPDATE', ex.id, `Updated expense ${ex.id} (${parent} → ${child}, ${fmtBDT(ex.amount)})`);
        showToast(`Expense ${ex.id} updated.`);
      } else {
        const id = `PE-${String(state.projectExpenses.length + 1).padStart(2, '0')}`;
        state.projectExpenses.unshift({ id, projectId: val('projectId'), date: val('date'), parent, child, desc: val('desc'), paidTo: val('paidTo') || 'Site Cash', method: val('method'), amount: num('amount') });
        logAudit('CREATE', id, `Logged ${parent} → ${child} (${fmtBDT(num('amount'))}) on ${val('projectId')}`);
        showToast(`Expense ${id} logged under ${parent} → ${child}.`);
      }
    } else if (activeFormKind === 'officeExpense') {
      if (num('amount') <= 0 || !val('desc')) return showFormError('Description and positive amount are required.');
      if (activeEditId) {
        const oe = state.officeExpenses.find((x) => x.id === activeEditId);
        Object.assign(oe, { office: val('office'), category: val('category'), date: val('date'), desc: val('desc'), amount: num('amount'), method: val('method') });
        logAudit('UPDATE', oe.id, `Updated office expense ${oe.id} (${fmtBDT(oe.amount)})`);
        showToast(`Office expense ${oe.id} updated.`);
      } else {
        const id = `OE-${String(state.officeExpenses.length + 1).padStart(2, '0')}`;
        state.officeExpenses.unshift({ id, office: val('office'), category: val('category'), date: val('date'), desc: val('desc'), amount: num('amount'), method: val('method'), salaryPaymentId: null });
        logAudit('CREATE', id, `Logged ${val('office')} ${val('category')} (${fmtBDT(num('amount'))})`);
        showToast(`Office expense ${id} recorded.`);
      }
    } else if (activeFormKind === 'employee') {
      if (!val('name') || num('salary') <= 0) return showFormError('Employee name and positive monthly salary are required.');
      const isOff = val('assignType') === 'office';
      if (activeEditId) {
        const emp = getEmp(activeEditId);
        Object.assign(emp, {
          name: val('name'), designation: val('designation') || emp.designation, phone: val('phone') || emp.phone,
          assignType: val('assignType'), office: isOff ? val('assignTarget') : '', projectId: isOff ? '' : val('assignTarget'),
          joining: val('joining'), salary: num('salary')
        });
        logAudit('UPDATE', emp.id, `Updated employee ${emp.name}`);
        showToast(`Employee ${emp.name} updated.`);
      } else {
        const id = `EMP-${String(state.employees.length + 1).padStart(2, '0')}`;
        state.employees.push({
          id, name: val('name'), designation: val('designation') || 'Staff', phone: val('phone') || '—',
          assignType: val('assignType'), office: isOff ? val('assignTarget') : '', projectId: isOff ? '' : val('assignTarget'),
          joining: val('joining'), salary: num('salary'), active: true, earned: num('salary'), absenceDed: 0, adjDed: 0, bonus: 0
        });
        logAudit('CREATE', id, `Added employee ${val('name')}`);
        showToast(`Employee ${val('name')} added.`);
      }
    } else if (activeFormKind === 'salaryRevision') {
      const emp = getEmp(val('empId'));
      const eff = val('effectiveFrom');
      const newDesig = val('newDesignation');
      const newSal = num('newSalary');
      if (!emp || !eff || !newDesig || newSal <= 0 || !val('reason')) return showFormError('Employee, effective date, new designation, positive salary, and reason are required.');
      if (state.salaryRevisions.some((r) => r.empId === emp.id && r.effectiveFrom === eff)) {
        return showFormError(`A revision for ${emp.name} already exists on ${eff}. Choose a different effective date or delete the existing revision.`);
      }
      const id = `REV-${String(state.salaryRevisions.length + 1).padStart(2, '0')}`;
      state.salaryRevisions.unshift({
        id, empId: emp.id, effectiveFrom: eff, type: val('type'),
        prevDesignation: emp.designation, newDesignation: newDesig,
        prevSalary: emp.salary, newSalary: newSal, reason: val('reason')
      });
      emp.designation = newDesig;
      emp.salary = newSal;
      logAudit('UPDATE', `${emp.id} (${id})`, `${val('type')}: ${emp.name} → ${newDesig} (${fmtBDT(newSal)}/mo effective ${eff})`);
      showToast(`${emp.name} updated to ${newDesig} (${fmtBDT(newSal)}/mo) effective ${eff}.`);
    } else if (activeFormKind === 'salaryPayment') {
      if (num('amount') <= 0) return showFormError('Enter a positive payment amount.');
      const emp = getEmp(val('empId'));
      const isAdv = val('isAdvance') === '1';
      if (activeEditId) {
        const sp = state.salaryPayments.find((x) => x.id === activeEditId);
        Object.assign(sp, { date: val('date'), amount: num('amount'), isAdvance: isAdv, method: val('method'), note: val('note') });
        const linkedOe = state.officeExpenses.find((o) => o.id === sp.officeExpenseId);
        if (linkedOe) Object.assign(linkedOe, { date: sp.date, amount: sp.amount, method: sp.method, desc: `${isAdv ? 'Advance' : 'Salary'} — ${emp.name} (Synced)` });
        logAudit('SYNC', `${sp.id} → ${sp.officeExpenseId}`, `Updated salary payment & synced OfficeExpense (${fmtBDT(sp.amount)})`);
        showToast(`Salary ${sp.id} & linked ${sp.officeExpenseId} updated.`);
      } else {
        const spId = `SALP-${String(state.salaryPayments.length + 1).padStart(2, '0')}`;
        const oeId = `OE-${String(state.officeExpenses.length + 1).padStart(2, '0')}`;
        state.salaryPayments.unshift({ id: spId, empId: emp.id, date: val('date'), amount: num('amount'), isAdvance: isAdv, method: val('method'), projectId: emp.projectId || '', officeExpenseId: oeId, note: val('note') });
        state.officeExpenses.unshift({
          id: oeId, office: emp.office || 'Shariatpur Office', category: 'Staff Salary', date: val('date'),
          desc: `${isAdv ? 'Advance' : 'Salary'} — ${emp.name}${emp.projectId ? ` (Project: ${emp.projectId})` : ' (Synced)'}`,
          amount: num('amount'), method: val('method'), salaryPaymentId: spId
        });
        logAudit('SYNC', `${spId} → ${oeId}`, `Paid ${fmtBDT(num('amount'))} to ${emp.name} & auto-synced locked OfficeExpense`);
        showToast(`Salary ${spId} paid & 1:1 synced to ${oeId}.`);
      }
    } else if (activeFormKind === 'absence') {
      const emp = getEmp(val('empId'));
      const half = fd.get('halfDay') === 'on';
      const unpaid = fd.get('unpaid') === 'on';
      const d1 = new Date(val('start')), d2 = new Date(val('end') || val('start'));
      const days = half ? 0.5 : Math.max(1, Math.round((d2 - d1) / 86400000) + 1);
      if (activeEditId) {
        const ab = state.absences.find((x) => x.id === activeEditId);
        const oldEmp = getEmp(ab.empId);
        if (ab.unpaid && oldEmp) oldEmp.absenceDed = Math.max(0, oldEmp.absenceDed - Math.round((oldEmp.salary / 30) * ab.days));
        Object.assign(ab, { empId: emp.id, start: val('start'), end: val('end') || val('start'), halfDay: half, days, unpaid, reason: val('reason') || 'Leave' });
        if (unpaid) emp.absenceDed += Math.round((emp.salary / 30) * days);
        logAudit('UPDATE', ab.id, `Updated absence (${days}d) for ${emp.name}`);
        showToast(`Absence ${ab.id} updated.`);
      } else {
        state.absences.unshift({ id: `ABS-${state.absences.length + 1}`, empId: emp.id, start: val('start'), end: val('end') || val('start'), halfDay: half, days, unpaid, reason: val('reason') || 'Leave' });
        if (unpaid) emp.absenceDed += Math.round((emp.salary / 30) * days);
        logAudit('CREATE', emp.id, `Logged ${days}d ${unpaid ? 'unpaid' : 'paid'} absence for ${emp.name}`);
        showToast(`Absence logged (${days} days).`);
      }
    } else if (activeFormKind === 'adjustment') {
      const emp = getEmp(val('empId'));
      const isDed = val('isDeduction') === '1';
      const adjKind = val('adjKind') || 'amount';
      const basisVal = num('basisVal');
      if (basisVal <= 0 || !val('type')) return showFormError('Title and a positive value are required.');
      const amt = adjKind === 'percent' ? Math.round((emp.salary * basisVal) / 100) : adjKind === 'days' ? Math.round((emp.salary / 30) * basisVal) : Math.round(basisVal);
      if (activeEditId) {
        const adj = state.adjustments.find((x) => x.id === activeEditId);
        const oldEmp = getEmp(adj.empId);
        if (oldEmp) { if (adj.isDeduction) oldEmp.adjDed = Math.max(0, oldEmp.adjDed - adj.amount); else oldEmp.bonus = Math.max(0, oldEmp.bonus - adj.amount); }
        Object.assign(adj, { empId: emp.id, date: val('date'), type: val('type'), isDeduction: isDed, kind: adjKind, basisVal, amount: amt, note: val('note') });
        if (isDed) emp.adjDed += amt; else emp.bonus += amt;
        logAudit('UPDATE', adj.id, `Updated adjustment "${adj.type}" (${adjKind}: ${basisVal} → ${fmtBDT(amt)}) for ${emp.name}`);
        showToast(`Adjustment ${adj.id} updated (${fmtBDT(amt)}).`);
      } else {
        state.adjustments.unshift({ id: `ADJ-${state.adjustments.length + 1}`, empId: emp.id, date: val('date'), type: val('type'), isDeduction: isDed, kind: adjKind, basisVal, amount: amt, note: val('note') });
        if (isDed) emp.adjDed += amt; else emp.bonus += amt;
        logAudit('CREATE', emp.id, `Added ${val('type')} (${adjKind}: ${basisVal} → ${isDed ? '-' : '+'}${fmtBDT(amt)}) for ${emp.name}`);
        showToast(`Adjustment recorded (${isDed ? '−' : '+'} ${fmtBDT(amt)}) for ${emp.name}.`);
      }
    } else if (activeFormKind === 'client' || activeFormKind === 'supplier') {
      if (!val('name') || !val('phone')) return showFormError('Name and Phone Number are required.');
      const isSup = activeFormKind === 'supplier';
      const arr = isSup ? state.suppliers : state.customers;
      const dup = arr.find((x) => x.id !== activeEditId && normPhone(x.phone) && normPhone(x.phone) === normPhone(val('phone')));
      if (dup) return showFormError(`Duplicate Phone Blocked: ${val('phone')} already belongs to "${dup.name}" (${dup.id}).`);
      if (activeEditId) {
        const rec = arr.find((x) => x.id === activeEditId);
        Object.assign(rec, { name: val('name'), category: val('category') || rec.category, phone: val('phone'), email: val('email'), address: val('address') || rec.address });
        if (!isSup) state.projects.filter((p) => p.clientId === rec.id).forEach((p) => { p.client = rec.name; p.clientPhone = rec.phone; });
        logAudit('UPDATE', rec.id, `Updated ${isSup ? 'supplier' : 'client'} ${rec.name}`);
        showToast(`${rec.name} updated.`);
      } else {
        const id = `${isSup ? 'SUP' : 'CUS'}-${String(arr.length + 1).padStart(2, '0')}`;
        arr.push({ id, name: val('name'), category: val('category') || (isSup ? 'General Vendor' : 'Project Client'), phone: val('phone'), email: val('email'), address: val('address') || 'Shariatpur' });
        logAudit('CREATE', id, `Added ${isSup ? 'supplier' : 'client'} ${val('name')}`);
        showToast(`${val('name')} (${id}) added.`);
      }
    } else if (activeFormKind === 'user') {
      if (!val('name') || !val('email')) return showFormError('Full name and valid login email are required.');
      const editId = val('editUserId');
      if (editId) {
        const usr = state.users.find((u) => u.id === editId);
        usr.name = val('name'); usr.email = val('email'); usr.phone = val('phone') || usr.phone;
        usr.roleId = val('roleId'); usr.scope = val('scope') || usr.scope;
        logAudit('UPDATE', usr.id, `Admin updated user ${usr.name} (${getRole(usr.roleId)?.name})`);
        showToast(`Updated user ${usr.name}.`);
      } else {
        if (state.users.some((u) => u.email.toLowerCase() === val('email').toLowerCase())) return showFormError('A user with this login email already exists.');
        const id = `USR-${String(state.users.length + 1).padStart(2, '0')}`;
        state.users.push({
          id, name: val('name'), email: val('email'), phone: val('phone') || '—', roleId: val('roleId'),
          scope: val('scope') || 'Shariatpur Office', avatarColor: '#15473C', avatarData: '', active: true,
          lastSeen: 'Invited just now', landing: 'overview', sessions: ['Pending first sign-in']
        });
        logAudit('CREATE', id, `Admin created user ${val('name')} with role ${getRole(val('roleId'))?.name}`);
        showToast(`User ${val('name')} created & invited.`);
      }
    } else if (activeFormKind === 'role') {
      if (!val('name')) return showFormError('Role name is required.');
      const slug = val('name').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      const id = `role_${slug}_${Date.now().toString().slice(-3)}`;
      const src = val('cloneFrom') ? getRole(val('cloneFrom')) : null;
      const perms = {};
      state.permissionModules.forEach((m) => { perms[m.key] = src ? [...(src.perms[m.key] || [])] : []; });
      state.roles.push({ id, name: val('name'), slug, system: false, desc: val('desc') || 'Custom ERP role', perms });
      state.selectedRoleId = id;
      state.usersTab = 'roles';
      logAudit('CREATE', slug, `Admin created custom role "${val('name')}"`);
      showToast(`Custom role "${val('name')}" created — configure checkboxes in the matrix.`);
    }

    formDialog.close();
    renderCurrentView();
  });

  document.getElementById('formCancelBtn').addEventListener('click', () => formDialog.close());

  // ==================== 7. A4 RECEIPT MODAL & GLOBAL FUZZY COMMAND PALETTE ====================
  const receiptDialog = document.getElementById('receiptDialog');
  function openReceiptModal(paymentId) {
    const pay = state.clientPayments.find((c) => c.id === paymentId) || state.clientPayments[0];
    const proj = getProject(pay.projectId);
    const sig = SIGNATORIES.find((s) => s.name === pay.signatory) || SIGNATORIES[0];
    const cumulative = state.clientPayments
      .filter((c) => c.projectId === pay.projectId && (c.date < pay.date || (c.date === pay.date && c.id <= pay.id)))
      .reduce((s, c) => s + c.amount, 0);

    document.getElementById('rcptNo').textContent = pay.id;
    document.getElementById('rcptDate').textContent = pay.date;
    rcptSheet.style.setProperty('--rcpt-top', state.settings.receiptTopMm + 'mm');
    rcptSheet.style.setProperty('--rcpt-bottom', state.settings.receiptBottomMm + 'mm');
    document.getElementById('rcptTopMm').value = state.settings.receiptTopMm;
    document.getElementById('rcptTopLbl').textContent = state.settings.receiptTopMm + 'mm';
    document.getElementById('rcptBotMm').value = state.settings.receiptBottomMm;
    document.getElementById('rcptBotLbl').textContent = state.settings.receiptBottomMm + 'mm';
    const lh = rcptSheet.querySelector('.rcpt-letterhead');
    lh.style.visibility = state.settings.showDigitalLetterhead ? 'visible' : 'hidden';
    lh.querySelector('strong').textContent = state.settings.companyName;
    lh.querySelector('span').textContent = `${state.settings.shortName} · ${state.settings.address}`;
    document.getElementById('rcptProject').innerHTML = `<strong>${proj.id}</strong> — ${esc(proj.name)} (${esc(proj.location)})`;
    document.getElementById('rcptType').textContent = `${pay.type} Payment`;
    document.getElementById('rcptMethod').textContent = pay.method;
    document.getElementById('rcptAmount').textContent = `${fmtBDT(pay.amount)}.00`;
    document.getElementById('rcptCumulative').textContent = `${fmtBDT(cumulative)}.00`;
    document.getElementById('rcptRemaining').textContent = `Budget ${fmtBDT(proj.budget)}.00 · Due ${fmtBDT(Math.max(0, proj.budget - cumulative)).toLocaleString('en-IN').replace(/^/, '')}`;
    document.getElementById('rcptWords').textContent = takaInWords(pay.amount);
    document.getElementById('rcptSigner').textContent = sig.name;
    document.getElementById('rcptSignerDesig').textContent = sig.designation;
    receiptDialog.showModal();
  }

  document.getElementById('triggerPrintBtn').addEventListener('click', () => window.print());
  const rcptSheet = document.getElementById('receiptSheet');
  document.getElementById('rcptTopMm').addEventListener('input', (e) => { rcptSheet.style.setProperty('--rcpt-top', e.target.value + 'mm'); document.getElementById('rcptTopLbl').textContent = e.target.value + 'mm'; });
  document.getElementById('rcptBotMm').addEventListener('input', (e) => { rcptSheet.style.setProperty('--rcpt-bottom', e.target.value + 'mm'); document.getElementById('rcptBotLbl').textContent = e.target.value + 'mm'; });

  // Global Fuzzy Search Command Palette (Ctrl+K)
  const cmdDialog = document.getElementById('cmdDialog');
  const cmdInput = document.getElementById('cmdInput');
  const cmdList = document.getElementById('cmdList');

  function buildGlobalIndex() {
    const items = [
      { label: '+ Add New Client', tag: 'Action', search: 'new client customer directory phone', run: () => openFormModal('client') },
      { label: '+ Record Client Payment', tag: 'Action', search: 'new client payment receipt advance running', run: () => openFormModal('clientPayment') },
      { label: '+ Record Project Expense / Labor (Mistri)', tag: 'Action', search: 'new project expense labor mistri civil electrical plumbing', run: () => openFormModal('projectExpense') },
      { label: '+ New Material Purchase Invoice', tag: 'Action', search: 'new purchase buy rod cement sand brick warehouse', run: () => openFormModal('purchase') },
      ...(state.settings.enableMaterialSales ? [{ label: '+ New Material Sale (Warehouse)', tag: 'Action', search: 'new sale sell stock customer', run: () => openFormModal('sale') }] : []),
      { label: '+ Pay Staff Salary / Advance', tag: 'Action', search: 'pay salary advance hr payroll', run: () => openFormModal('salaryPayment') },
      { label: '+ Create New ERP User (Admin)', tag: 'IAM', search: 'create user admin role permission invite', run: () => { switchView('users'); if (isCurrentAdmin()) openFormModal('user'); } },
      { label: 'My Profile & Avatar Settings', tag: 'Account', search: 'my profile avatar photo password phone email session', run: () => switchView('profile') },
      { label: 'Company & Receipt Settings', tag: 'Settings', search: 'settings company letterhead margin security stock policy material sales module', run: () => switchView('setup') },
      ...state.customers.map((c) => ({ label: `Client: ${c.name} (${c.phone})`, tag: c.id, search: `${c.id} ${c.name} ${c.phone} ${c.address} client`, run: () => { state.selectedClientId = c.id; switchView('client-detail'); } })),
      ...state.suppliers.map((s) => ({ label: `Supplier: ${s.name} (${s.phone})`, tag: s.id, search: `${s.id} ${s.name} ${s.phone} ${s.category} supplier vendor`, run: () => { state.filters.suppliers.q = s.name; switchView('suppliers'); } })),
      ...state.projects.map((p) => { const ci = projectClientInfo(p), ai = projectAuthInfo(p); return { label: `${p.id} · ${p.name}`, tag: p.vertical, search: `${p.id} ${p.name} ${ci.name} ${ci.phone} ${p.vertical} ${p.location} ${ai.name} ${ai.phone}`, run: () => { state.selectedProjectId = p.id; switchView('project-detail'); } }; }),
      ...state.materials.map((m) => ({ label: `Stock: ${m.name}`, tag: 'Warehouse', search: `${m.name} ${m.unit} warehouse stock`, run: () => { state.filters.stock.q = m.name; switchView('stock'); } })),
      ...state.employees.map((e) => ({ label: `Staff: ${e.name} (${e.designation})`, tag: e.office || e.projectId, search: `${e.name} ${e.designation} ${e.office} ${e.projectId} hr payroll`, run: () => { state.selectedEmpId = e.id; state.hrTab = 'employees'; switchView('hr'); } })),
      ...OFFICES.map((o) => ({ label: `Branch Expenses: ${o}`, tag: 'Office', search: `${o} office expense rent food stationery`, run: () => { state.filters.officeExpenses.office = o; switchView('office-expenses'); } }))
    ];
    return items;
  }

  function renderCmdList(query = '') {
    const idx = buildGlobalIndex();
    const matches = idx.map((it) => ({ it, res: fuzzyScore(query, `${it.label} ${it.tag} ${it.search}`) }))
      .filter((x) => x.res.matched)
      .sort((a, b) => b.res.score - a.res.score)
      .slice(0, 12);

    cmdList.innerHTML = matches.length ? matches.map((m, i) => `
      <li><button type="button" data-cmd-idx="${i}"><span>${esc(m.it.label)}${query && !m.res.exact ? ' <span class="badge pos">fuzzy</span>' : ''}</span><span class="mono" style="font-size:11px;color:var(--ink-muted);">${esc(m.it.tag)}</span></button></li>
    `).join('') : `<li style="padding:14px;color:var(--ink-muted);font-size:13px;">No matches for "${esc(query)}".</li>`;

    cmdList.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        cmdDialog.close();
        matches[Number(btn.dataset.cmdIdx)].it.run();
      });
    });
  }

  function openCmd(preset = '') {
    cmdInput.value = preset;
    renderCmdList(preset);
    cmdDialog.showModal();
    cmdInput.focus();
  }

  cmdInput.addEventListener('input', (e) => renderCmdList(e.target.value));
  document.getElementById('cmdTrigger').addEventListener('click', () => openCmd());
  document.getElementById('quickRecordBtn').addEventListener('click', () => openCmd('+ '));
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdDialog.open) cmdDialog.close(); else openCmd();
    }
  });

  // ==================== 8. NAVIGATION, DELEGATED EVENTS & THEME ====================
  const VIEW_LABELS = {
    overview: 'Overview', clients: 'Clients', 'client-detail': 'Client Ledger',
    projects: 'Projects', 'project-detail': 'Project Ledger',
    'client-payments': 'Client Payments', purchases: 'Purchases', stock: 'Warehouse Stock',
    suppliers: 'Suppliers', 'supplier-payments': 'Supplier Payments', sales: 'Material Sales',
    'project-expenses': 'Project & Labor Expenses', 'office-expenses': 'Office Expenses',
    hr: 'HR & Payroll', users: 'Users & Roles',
    setup: 'Settings & Setup', profile: 'My Profile'
  };

  function bindSearchInput(id, onChange) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', (e) => {
      const pos = e.target.selectionStart;
      onChange(e.target.value);
      const next = document.getElementById(id);
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }

  function renderCurrentView() {
    updateSidebarCounts();
    const map = {
      overview: renderOverview, clients: renderClients, 'client-detail': renderClientDetail,
      projects: renderProjects, 'project-detail': renderProjectDetail,
      'client-payments': renderClientPayments, purchases: renderPurchases, stock: renderStock,
      suppliers: renderSuppliers, 'supplier-payments': renderSupplierPayments, sales: renderSales,
      'project-expenses': renderProjectExpenses, 'office-expenses': renderOfficeExpenses,
      hr: renderHR, users: renderUsersAndRoles,
      setup: renderSetup, profile: renderProfile
    };
    (map[state.activeView] || renderOverview)();
  }

  function switchView(viewId) {
    state.activeView = viewId;
    document.querySelectorAll('.view-panel').forEach((p) => p.classList.toggle('active', p.id === `view-${viewId}`));
    document.querySelectorAll('.nav-item[data-view], #sideProfileBtn').forEach((b) => {
      const active = b.dataset.view === viewId
        || (viewId === 'project-detail' && b.dataset.view === 'projects')
        || (viewId === 'client-detail' && b.dataset.view === 'clients');
      if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    document.getElementById('breadcrumbActive').textContent = VIEW_LABELS[viewId] || viewId;
    closeDrawer();
    renderCurrentView();
    window.scrollTo({ top: 0 });
  }

  // Mobile Drawer
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const menuBtn = document.getElementById('menuBtn');
  function closeDrawer() { sidebar.classList.remove('open'); backdrop.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
  menuBtn.addEventListener('click', () => {
    const open = !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', open); backdrop.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', String(open));
  });
  backdrop.addEventListener('click', closeDrawer);

  // Global delegated click handler for views, sorting, forms, receipts, delete guards, exports
  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('.nav-item[data-view], #sideProfileBtn, [data-nav]');
    if (navBtn) { e.preventDefault(); switchView(navBtn.dataset.view || navBtn.dataset.nav); return; }

    const usersTab = e.target.closest('[data-users-tab]');
    if (usersTab) { state.usersTab = usersTab.dataset.usersTab; renderUsersAndRoles(); return; }

    const selRole = e.target.closest('[data-select-role]');
    if (selRole) { state.selectedRoleId = selRole.dataset.selectRole; renderUsersAndRoles(); return; }

    const setupTab = e.target.closest('[data-setup-tab]');
    if (setupTab) { state.setupTab = setupTab.dataset.setupTab; renderSetup(); return; }

    const editUsr = e.target.closest('[data-edit-user]');
    if (editUsr) { openFormModal('user', { userId: editUsr.dataset.editUser }); return; }

    const togUsr = e.target.closest('[data-toggle-user]');
    if (togUsr) {
      const usr = state.users.find((u) => u.id === togUsr.dataset.toggleUser);
      usr.active = !usr.active;
      logAudit('SECURITY', usr.id, `Admin ${usr.active ? 'activated' : 'suspended'} user ${usr.name}`);
      showToast(`${usr.name} is now ${usr.active ? 'Active' : 'Suspended'}.`, usr.active ? 'ok' : 'warn');
      renderCurrentView();
      return;
    }

    const openProj = e.target.closest('[data-open-proj]');
    if (openProj) { state.selectedProjectId = openProj.dataset.openProj; switchView('project-detail'); return; }

    const openCli = e.target.closest('[data-open-client]');
    if (openCli) { state.selectedClientId = openCli.dataset.openClient; switchView('client-detail'); return; }

    const sortTh = e.target.closest('th[data-sort-view]');
    if (sortTh) {
      const v = sortTh.dataset.sortView, c = sortTh.dataset.sortCol;
      const cur = state.sort[v];
      state.sort[v] = { col: c, dir: cur && cur.col === c && cur.dir === 'asc' ? 'desc' : 'asc' };
      renderCurrentView();
      return;
    }

    const formBtn = e.target.closest('[data-open-form]');
    if (formBtn) { openFormModal(formBtn.dataset.openForm, { projectId: formBtn.dataset.presetProj, clientId: formBtn.dataset.presetClient, empId: formBtn.dataset.presetEmp }); return; }

    const rcptBtn = e.target.closest('[data-print-receipt]');
    if (rcptBtn) { openReceiptModal(rcptBtn.dataset.printReceipt); return; }

    const hrTab = e.target.closest('[data-hr-tab]');
    if (hrTab) { state.hrTab = hrTab.dataset.hrTab; renderHR(); return; }

    const empRow = e.target.closest('[data-select-emp]');
    if (empRow) { state.selectedEmpId = empRow.dataset.selectEmp; renderHR(); return; }

    const pageBtn = e.target.closest('[data-page-key]');
    if (pageBtn) {
      state.page[pageBtn.dataset.pageKey] = Number(pageBtn.dataset.pageNum) || 1;
      renderCurrentView();
      return;
    }

    const editRec = e.target.closest('[data-edit-rec]');
    if (editRec) {
      const [kind, id] = editRec.dataset.editRec.split(':');
      const modMap = { client: 'projects', supplier: 'procurement', project: 'projects', clientPayment: 'projects', purchase: 'procurement', supplierPayment: 'procurement', sale: 'sales', projectExpense: 'expenses', officeExpense: 'expenses', employee: 'hr', salaryPayment: 'hr', absence: 'hr', adjustment: 'hr' };
      if (!guardPerm(modMap[kind] || 'overview', 'edit', `edit ${kind} ${id}`)) return;
      openFormModal(kind, { editId: id });
      return;
    }

    const delRec = e.target.closest('[data-del-rec]');
    if (delRec) {
      const [kind, id] = delRec.dataset.delRec.split(':');
      const modMap = { client: 'projects', supplier: 'procurement', project: 'projects', clientPayment: 'projects', purchase: 'procurement', supplierPayment: 'procurement', sale: 'sales', projectExpense: 'expenses', officeExpense: 'expenses', employee: 'hr', salaryRevision: 'hr', salaryPayment: 'hr', absence: 'hr', adjustment: 'hr', user: 'users', role: 'users' };
      if (!guardPerm(modMap[kind] || 'users', 'delete', `delete ${kind} ${id}`)) return;

      if (kind === 'project') {
        const hasRefs = state.clientPayments.some((c) => c.projectId === id) || state.projectExpenses.some((x) => x.projectId === id) || state.purchases.some((x) => x.projectId === id);
        if (hasRefs) { logAudit('BLOCKED', id, 'Delete blocked: project has linked payments/expenses/purchases'); return showToast(`Protected Delete Blocked: ${id} has financial records. Edit and mark it Closed instead.`, 'err'); }
        confirmDelete({ title: `Delete Project ${id}?`, message: 'This removes the project permanently.', onConfirm: () => { state.projects = state.projects.filter((x) => x.id !== id); logAudit('DELETE', id, `Deleted project ${id}`); showToast(`Project ${id} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'clientPayment') {
        confirmDelete({ title: `Delete Receipt ${id}?`, message: 'This will remove the client payment and reduce cumulative received total.', onConfirm: () => { state.clientPayments = state.clientPayments.filter((x) => x.id !== id); logAudit('DELETE', id, `Deleted client payment ${id}`); showToast(`Receipt ${id} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'purchase') {
        const pur = state.purchases.find((p) => p.id === id);
        const stockRows = Object.fromEntries(computeStockRows().map((r) => [r.id, r]));
        const blocker = state.settings.enforceDeleteBlocker ? pur.items.find((it) => (stockRows[it.materialId].boughtQty - it.qty) < stockRows[it.materialId].soldQty) : null;
        if (blocker) {
          const m = getMaterial(blocker.materialId);
          logAudit('BLOCKED', id, `Delete blocked: removing ${m.name} would cause negative stock`);
          return showToast(`Atomic Delete Blocked: Removing ${id} would push ${m.name} below already-sold stock.`, 'err');
        }
        confirmDelete({ title: `Delete Purchase ${id}?`, message: 'Removes this purchase invoice and deducts its items from Warehouse stock.', onConfirm: () => { state.purchases = state.purchases.filter((p) => p.id !== id); logAudit('DELETE', id, `Deleted purchase invoice ${id}`); showToast(`Purchase ${id} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'supplierPayment') {
        confirmDelete({ title: `Delete Supplier Payment ${id}?`, message: 'Removes this disbursement record and increases vendor payable.', onConfirm: () => { state.supplierPayments = state.supplierPayments.filter((x) => x.id !== id); logAudit('DELETE', id, `Deleted supplier payment ${id}`); showToast(`Supplier payment ${id} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'sale') {
        confirmDelete({ title: `Delete Sale ${id}?`, message: 'Removes this material sale and restores sold quantities back to Warehouse stock.', onConfirm: () => { state.sales = state.sales.filter((x) => x.id !== id); logAudit('DELETE', id, `Deleted sale ${id} & restored stock`); showToast(`Sale ${id} deleted & stock restored.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'projectExpense') {
        confirmDelete({ title: `Delete Site Expense ${id}?`, message: 'Removes this expense/labor voucher from project cost.', onConfirm: () => { state.projectExpenses = state.projectExpenses.filter((x) => x.id !== id); logAudit('DELETE', id, `Deleted project expense ${id}`); showToast(`Expense ${id} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'officeExpense') {
        const oe = state.officeExpenses.find((x) => x.id === id);
        if (oe?.salaryPaymentId) return showToast(`Locked: Delete ${oe.salaryPaymentId} via HR → Salary Payments instead.`, 'err');
        confirmDelete({ title: `Delete Office Expense ${id}?`, message: `Removes "${oe?.desc}" from ${oe?.office}.`, onConfirm: () => { state.officeExpenses = state.officeExpenses.filter((x) => x.id !== id); logAudit('DELETE', id, `Deleted office expense ${id}`); showToast(`Office expense ${id} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'employee') {
        if (state.salaryPayments.some((sp) => sp.empId === id)) return showToast(`Protected Delete Blocked: Employee ${id} has salary payment history.`, 'err');
        confirmDelete({ title: `Delete Employee ${id}?`, message: 'Removes this staff record permanently.', onConfirm: () => { state.employees = state.employees.filter((x) => x.id !== id); logAudit('DELETE', id, `Deleted employee ${id}`); showToast(`Employee ${id} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'salaryRevision') {
        const rev = state.salaryRevisions.find((x) => x.id === id);
        confirmDelete({ title: `Delete Revision ${id}?`, message: `Removes this promotion/increment and reverts ${getEmp(rev?.empId)?.name} back to ${rev?.prevDesignation} (${fmtBDT(rev?.prevSalary || 0)}/mo).`, onConfirm: () => {
          const emp = getEmp(rev?.empId);
          state.salaryRevisions = state.salaryRevisions.filter((x) => x.id !== id);
          if (emp && rev) { emp.designation = rev.prevDesignation; emp.salary = rev.prevSalary; }
          logAudit('DELETE', id, `Deleted salary/designation revision ${id}`);
          showToast(`Revision ${id} deleted & previous salary/designation restored.`, 'warn');
          renderCurrentView();
        } });
      } else if (kind === 'salaryPayment') {
        const sp = state.salaryPayments.find((x) => x.id === id);
        confirmDelete({ title: `Delete Salary Payment ${id}?`, message: `Atomically deletes ${id} AND its 1:1 synced Office Expense (${sp?.officeExpenseId}) to preserve cashflow integrity.`, onConfirm: () => { state.salaryPayments = state.salaryPayments.filter((x) => x.id !== id); state.officeExpenses = state.officeExpenses.filter((o) => o.id !== sp?.officeExpenseId); logAudit('DELETE', `${id} + ${sp?.officeExpenseId}`, 'Deleted salary payment & linked OfficeExpense'); showToast(`Deleted ${id} & synced ${sp?.officeExpenseId}.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'absence') {
        const ab = state.absences.find((x) => x.id === id);
        confirmDelete({ title: `Delete Absence ${id}?`, message: 'Removes this absence and restores any unpaid salary deduction.', onConfirm: () => { const emp = getEmp(ab?.empId); if (ab?.unpaid && emp) emp.absenceDed = Math.max(0, emp.absenceDed - Math.round((emp.salary / 30) * ab.days)); state.absences = state.absences.filter((x) => x.id !== id); logAudit('DELETE', id, `Deleted absence ${id}`); showToast(`Absence ${id} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'adjustment') {
        const adj = state.adjustments.find((x) => x.id === id);
        confirmDelete({ title: `Delete Adjustment ${id}?`, message: `Reverses ${adj?.isDeduction ? 'deduction' : 'bonus'} (${fmtBDT(adj?.amount || 0)}) on employee ledger.`, onConfirm: () => { const emp = getEmp(adj?.empId); if (emp && adj) { if (adj.isDeduction) emp.adjDed = Math.max(0, emp.adjDed - adj.amount); else emp.bonus = Math.max(0, emp.bonus - adj.amount); } state.adjustments = state.adjustments.filter((x) => x.id !== id); logAudit('DELETE', id, `Deleted adjustment ${id}`); showToast(`Adjustment ${id} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'client' || kind === 'supplier') {
        const isSup = kind === 'supplier';
        const hasRefs = isSup
          ? (state.purchases.some((p) => p.supplierId === id) || state.supplierPayments.some((sp) => sp.supplierId === id))
          : (state.sales.some((s) => s.customerId === id) || state.projects.some((p) => p.clientId === id));
        if (hasRefs) return showToast(`Protected Delete Blocked: ${id} has linked ${isSup ? 'purchases/payments' : 'projects or material sales'}.`, 'err');
        confirmDelete({ title: `Delete ${isSup ? 'Supplier' : 'Client'} ${id}?`, message: 'Removes this record permanently.', onConfirm: () => { if (isSup) state.suppliers = state.suppliers.filter((x) => x.id !== id); else state.customers = state.customers.filter((x) => x.id !== id); logAudit('DELETE', id, `Deleted ${kind} ${id}`); showToast(`${id} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'user') {
        const u = state.users.find((x) => x.id === id);
        if (id === state.currentUserId) return showToast('You cannot delete your own active account.', 'err');
        confirmDelete({ title: `Delete User "${u?.name}"?`, message: 'Revokes all sessions permanently. Past audit logs remain intact.', onConfirm: () => { state.users = state.users.filter((x) => x.id !== id); logAudit('SECURITY', id, `Admin deleted user ${u?.name}`); showToast(`User ${u?.name} deleted.`, 'warn'); renderCurrentView(); } });
      } else if (kind === 'role') {
        const r = getRole(id);
        if (r?.system) return showToast('Built-in system roles cannot be deleted.', 'err');
        if (state.users.some((u) => u.roleId === id)) return showToast(`Cannot delete "${r?.name}" while users are assigned to it.`, 'err');
        confirmDelete({ title: `Delete Custom Role "${r?.name}"?`, message: 'Removes this custom role and its permission matrix.', onConfirm: () => { state.roles = state.roles.filter((x) => x.id !== id); state.selectedRoleId = 'role_accountant'; logAudit('DELETE', r?.slug || id, `Deleted custom role ${r?.name}`); showToast(`Role "${r?.name}" deleted.`, 'warn'); renderCurrentView(); } });
      }
      return;
    }

    const delPur = e.target.closest('[data-del-purchase]');
    if (delPur) {
      const pid = delPur.dataset.delPurchase;
      const pur = state.purchases.find((p) => p.id === pid);
      const stockRows = Object.fromEntries(computeStockRows().map((r) => [r.id, r]));
      const blocker = state.settings.enforceDeleteBlocker ? pur.items.find((it) => (stockRows[it.materialId].boughtQty - it.qty) < stockRows[it.materialId].soldQty) : null;
      if (blocker) {
        const m = getMaterial(blocker.materialId);
        logAudit('BLOCKED', pid, `Delete blocked: removing ${m.name} would cause negative stock`);
        showToast(`Atomic Delete Blocked: Removing ${pid} would push ${m.name} below already-sold stock.`, 'err');
      } else {
        state.purchases = state.purchases.filter((p) => p.id !== pid);
        logAudit('DELETE', pid, `Deleted purchase invoice ${pid}`);
        showToast(`Purchase ${pid} deleted cleanly.`, 'warn');
        renderCurrentView();
      }
      return;
    }

    const collectSale = e.target.closest('[data-collect-sale]');
    if (collectSale) {
      const s = state.sales.find((x) => x.id === collectSale.dataset.collectSale);
      const due = saleDue(s);
      s.payments.push({ date: todayISO, amount: due, method: 'Bank Transfer (BEFTN/RTGS)' });
      logAudit('CREATE', s.id, `Collected remaining sale due ${fmtBDT(due)}`);
      showToast(`Collected ${fmtBDT(due)} for ${s.id}.`);
      renderCurrentView();
      return;
    }

    const expAct = e.target.closest('[data-action^="export-"]');
    if (expAct) {
      const kind = expAct.dataset.action;
      if (kind === 'export-overview' || kind === 'export-projects') {
        downloadCSV('sddl-projects.csv', ['Code', 'Project', 'Vertical', 'Location', 'Budget', 'Received', 'Cost', 'Due'],
          state.projects.map((p) => { const s = projectStats(p); return [p.id, p.name, p.vertical, p.location, p.budget, s.received, s.totalCost, s.due]; }));
      } else if (kind === 'export-client-payments') {
        downloadCSV('sddl-client-payments.csv', ['Receipt', 'Date', 'Client', 'ClientPhone', 'Project', 'Type', 'Method', 'Amount'],
          state.clientPayments.map((c) => { const p = getProject(c.projectId); const ci = p ? projectClientInfo(p) : { name: '', phone: '' }; return [c.id, c.date, ci.name, ci.phone, c.projectId, c.type, c.method, c.amount]; }));
      } else if (kind === 'export-purchases') {
        downloadCSV('sddl-purchases.csv', ['Invoice', 'Date', 'Supplier', 'Project', 'Total'],
          state.purchases.map((p) => [p.id, p.date, getSupplier(p.supplierId)?.name, p.projectId || 'Warehouse', purchaseTotal(p)]));
      } else if (kind === 'export-stock') {
        const salesOn = !!state.settings.enableMaterialSales;
        downloadCSV('sddl-warehouse-stock.csv',
          salesOn ? ['Material', 'Unit', 'Bought', 'Sold', 'InStock', 'AvgRate', 'Value'] : ['Material', 'Unit', 'Bought', 'InStock', 'AvgRate', 'Value'],
          computeStockRows().map((r) => salesOn ? [r.name, r.unit, r.boughtQty, r.soldQty, r.inStock, r.avgRate.toFixed(2), r.value.toFixed(2)] : [r.name, r.unit, r.boughtQty, r.inStock, r.avgRate.toFixed(2), r.value.toFixed(2)]));
      } else if (kind === 'export-sales') {
        downloadCSV('sddl-sales.csv', ['Ref', 'Date', 'Customer', 'Net', 'Received', 'Due'],
          state.sales.map((s) => [s.id, s.date, getCustomer(s.customerId)?.name, saleNet(s), saleReceived(s), saleDue(s)]));
      } else if (kind === 'export-project-expenses') {
        downloadCSV('sddl-project-expenses.csv', ['Date', 'Project', 'WorkHead', 'SubCategory', 'Description', 'PaidTo', 'Amount'],
          state.projectExpenses.map((e) => [e.date, e.projectId, e.parent, e.child, e.desc, e.paidTo, e.amount]));
      } else if (kind === 'export-supplier-payments') {
        downloadCSV('sddl-supplier-payments.csv', ['Date', 'Supplier', 'Purchase', 'Method', 'Amount', 'Note'],
          state.supplierPayments.map((sp) => [sp.date, getSupplier(sp.supplierId)?.name, sp.purchaseId, sp.method, sp.amount, sp.note]));
      } else if (kind === 'export-office-expenses') {
        downloadCSV('sddl-office-expenses.csv', ['Date', 'Branch', 'Category', 'Description', 'Method', 'Amount', 'SyncedHR'],
          state.officeExpenses.map((o) => [o.date, o.office, o.category, o.desc, o.method, o.amount, o.salaryPaymentId || 'No']));
      } else if (kind === 'export-clients') {
        downloadCSV('sddl-clients.csv', ['ID', 'Name', 'Category', 'Phone', 'Email', 'Address'], state.customers.map((x) => [x.id, x.name, x.category, x.phone, x.email || '', x.address]));
      } else if (kind === 'export-suppliers') {
        downloadCSV('sddl-suppliers.csv', ['ID', 'Name', 'Category', 'Phone', 'Email', 'Address'], state.suppliers.map((x) => [x.id, x.name, x.category, x.phone, x.email || '', x.address]));
      }
    }
  });

  // Delegated permission matrix checkbox toggle & page size switcher
  document.addEventListener('change', (e) => {
    const ps = e.target.closest('[data-page-size-select]');
    if (ps) {
      state.pageSize = Number(ps.value) || 5;
      state.page = {};
      renderCurrentView();
      return;
    }
    const allModCb = e.target.closest('[data-perm-all-mod]');
    if (allModCb) {
      const [rid, mod] = allModCb.dataset.permAllMod.split(':');
      const role = getRole(rid);
      if (!role || role.slug === 'super_admin' || !isCurrentAdmin()) return;
      const actions = ['view', 'create', 'edit', 'delete', 'approve', 'export'];
      role.perms[mod] = allModCb.checked ? [...actions] : [];
      logAudit('UPDATE', role.slug, `${allModCb.checked ? 'Granted ALL' : 'Cleared ALL'} permissions on ${mod} for ${role.name}`);
      showToast(`${role.name}: ${allModCb.checked ? 'granted all' : 'cleared all'} on ${mod}.`);
      renderUsersAndRoles();
      return;
    }
    const cb = e.target.closest('[data-perm-role]');
    if (!cb) return;
    const role = getRole(cb.dataset.permRole);
    if (!role || role.slug === 'super_admin' || !isCurrentAdmin()) return;
    const mod = cb.dataset.permMod, act = cb.dataset.permAct;
    const list = role.perms[mod] ? [...role.perms[mod]] : [];
    role.perms[mod] = cb.checked ? (list.includes(act) ? list : [...list, act]) : list.filter((x) => x !== act);
    logAudit('UPDATE', role.slug, `${cb.checked ? 'Granted' : 'Revoked'} "${act}" on ${mod} for ${role.name}`);
    showToast(`${role.name}: ${cb.checked ? 'granted' : 'revoked'} ${act} on ${mod}.`);
    renderUsersAndRoles();
  });

  // Two-State Dark Mode Toggle (Modern Web Guidance)
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const STORAGE_KEY = 'sddl-color-scheme';
  const sysScheme = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const renderedScheme = () => { try { const v = localStorage.getItem(STORAGE_KEY); if (v === 'light' || v === 'dark') return v; } catch {} return sysScheme(); };
  document.getElementById('themeToggle').addEventListener('click', () => {
    const target = renderedScheme() === 'dark' ? 'light' : 'dark';
    if (target === sysScheme()) { try { localStorage.removeItem(STORAGE_KEY); } catch {} metaScheme.content = 'light dark'; }
    else { try { localStorage.setItem(STORAGE_KEY, target); } catch {} metaScheme.content = target; }
  });
  window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) metaScheme.content = e.newValue ?? 'light dark'; });

  // Light-dismiss dialog fallback (Modern Web Guidance)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, d) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    for (const d of [formDialog, cmdDialog, receiptDialog, confirmDialog]) {
      let pressed = false;
      d.addEventListener('pointerdown', (e) => { pressed = outside(e, d); });
      d.addEventListener('pointerup', (e) => { if (pressed && outside(e, d)) d.close(); });
    }
  }
  [formDialog, cmdDialog, receiptDialog, confirmDialog].forEach((d) => d.addEventListener('close', () => { d.returnValue = ''; }));

  // Expose fuzzyScore for automated verification
  window.__sddlFuzzyScore = fuzzyScore;

  // Initial render
  renderCurrentView();
})();
