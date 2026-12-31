/* ============================================================================
   Sahil Design & Development Limited (SDDL) — Website CMS & SEO/GEO Console
   Zero-dependency lightweight interactive preview with strict XSS escaping,
   typo-tolerant search, live SERP/Canonical/JSON-LD/llms.txt/robots.txt editors,
   Core Web Vitals analytics, and Security Posture controls.
   ============================================================================ */

(() => {
  'use strict';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slugify = (s) => String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const isSafeHttpsUrl = (u) => /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s"'<>]*)?$/i.test(String(u || '').trim());

  // Lightweight typo-tolerant search
  function editDist(a, b) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 2) return 3;
    const d = Array.from({ length: la + 1 }, (_, i) => [i, ...new Array(lb).fill(0)]);
    for (let j = 0; j <= lb; j++) d[0][j] = j;
    for (let i = 1; i <= la; i++) {
      for (let j = 1; j <= lb; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return d[la][lb];
  }

  function fuzzyMatch(q, text) {
    const qn = String(q || '').toLowerCase().trim();
    if (!qn) return true;
    const tn = String(text || '').toLowerCase();
    if (tn.includes(qn)) return true;
    const words = tn.split(/[^a-z0-9]+/).filter(Boolean);
    return qn.split(/\s+/).every((tok) => {
      if (tn.includes(tok)) return true;
      if (tok.length < 4) return false;
      const lim = tok.length <= 5 ? 1 : 2;
      return words.some((w) => editDist(tok, w) <= lim);
    });
  }

  function showToast(msg, type = 'ok') {
    const host = document.getElementById('toastHost');
    const el = document.createElement('div');
    el.className = `toast ${type === 'err' ? 'err' : ''}`;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }

  // ==================== CMS STATE ====================
  const state = {
    view: 'overview',
    range: '30d',
    seoTab: 'pages',
    settingsTab: 'brand',
    filters: { projQ: '', projCat: 'all', projStatus: 'all', jQ: '', inqQ: '', inqStatus: 'all' },

    site: {
      brandName: 'Sahil Design & Development Limited',
      shortName: 'SDDL',
      baseDomain: 'https://sddl.com.bd',
      titleTemplate: '%s — Sahil Design & Development Limited (SDDL)',
      defaultDesc: 'Sahil Design & Development Limited (SDDL) delivers architectural design, structural engineering, interiors, and turnkey construction across Dhaka, Shariatpur, Madaripur, and Bangladesh.',
      ogImage: 'https://sddl.com.bd/og/sddl-default.jpg',
      ga4Id: 'G-SDDL2026BD',
      gscVerify: 'google-site-verification=sddl_verified_token',
      phone: '+880 1711-004820',
      email: 'hello@sddl.com.bd',
      officeHours: 'Sat – Thu · 09:30 – 18:30 BST',
      chatEnabled: true,
      facebook: 'https://facebook.com/sddl.bd',
      instagram: 'https://instagram.com/sddl.bd',
      linkedin: 'https://linkedin.com/company/sddl-bd',
      youtube: 'https://youtube.com/@sddl-bd',
      whatsapp: 'https://wa.me/8801711004820',
      rateLimitPer10Min: 5,
      honeypotEnabled: true,
      strictUploadValidation: true,
      cspEnforced: true,
      hstsEnabled: true
    },

    projects: [
      {
        id: 'WP-1', title: 'Gulshan Avenue Corporate HQ', slug: 'gulshan-avenue-corporate-hq', district: 'Dhaka', category: 'Commercial',
        area: '94,200 sft', floors: '2B + G + 11', year: 2025, duration: '30 Months', status: 'Published', featured: true,
        cover: './assets/project-commercial.jpg',
        summary: 'Twelve-story commercial headquarters with full-height precast architectural concrete fins and shaded street arcade.',
        seoTitle: 'Gulshan Avenue Corporate HQ | Commercial Construction by SDDL',
        metaDesc: '94,200 sft twelve-story commercial tower on Gulshan Avenue, Dhaka engineered and built turnkey by Sahil Design & Development Limited.',
        canonical: 'https://sddl.com.bd/projects/gulshan-avenue-corporate-hq', robots: 'index, follow'
      },
      {
        id: 'WP-2', title: 'Block I Courtyard Residence', slug: 'block-i-courtyard-residence', district: 'Dhaka', category: 'Residential',
        area: '11,400 sft', floors: 'G + 3', year: 2026, duration: '18 Months', status: 'Published', featured: true,
        cover: './assets/project-residence.jpg',
        summary: 'Four-story private residence framing a shaded water court with fair-faced RCC slabs and terracotta jali screens.',
        seoTitle: 'Block I Courtyard Residence, Bashundhara | SDDL Architecture',
        metaDesc: 'Contemporary 11,400 sft concrete and terracotta brick residence in Bashundhara R/A, Dhaka by Sahil Design & Development Limited.',
        canonical: 'https://sddl.com.bd/projects/block-i-courtyard-residence', robots: 'index, follow'
      },
      {
        id: 'WP-3', title: 'Dhanmondi 27 Terracotta Block', slug: 'dhanmondi-27-terracotta-block', district: 'Dhaka', category: 'Mixed-Use',
        area: '48,600 sft', floors: 'B + G + 7', year: 2026, duration: '24 Months', status: 'Published', featured: true,
        cover: './assets/sddl-hero-building.jpg',
        summary: 'Eight-story board-formed M30 concrete and kiln terracotta mixed-use structure with passive solar shading.',
        seoTitle: 'Dhanmondi 27 Terracotta Block | Design-Build by SDDL',
        metaDesc: 'Eight-story mixed-use concrete and terracotta structure in Dhanmondi, Dhaka showcasing SDDL orthographic design-to-build precision.',
        canonical: 'https://sddl.com.bd/projects/dhanmondi-27-terracotta-block', robots: 'index, follow'
      },
      {
        id: 'WP-4', title: 'North-Light Logistics Campus', slug: 'north-light-logistics-campus', district: 'Gazipur', category: 'Industrial',
        area: '1,12,000 sft', floors: '36m Clear Span', year: 2026, duration: '14 Months', status: 'Published', featured: false,
        cover: './assets/project-industrial.jpg',
        summary: 'Sawtooth north-light precast and steel industrial facility with laser-screeded heavy warehouse slabs.',
        seoTitle: 'Gazipur North-Light Industrial Campus | Precast Factory by SDDL',
        metaDesc: '1,12,000 sft sawtooth daylight industrial manufacturing and logistics bay in Konabari, Gazipur built by SDDL.',
        canonical: 'https://sddl.com.bd/projects/north-light-logistics-campus', robots: 'index, follow'
      }
    ],

    journal: [
      {
        id: 'JP-1', title: "Curing fair-faced concrete through Dhaka's monsoon humidity", slug: 'curing-fair-faced-concrete-dhaka-monsoon',
        category: 'Concrete Tech', author: 'Engr. Arif Hossain', date: '2026-12-18', readMin: 5, status: 'Published',
        excerpt: 'Shuttering oil selection, mix water ratios, and 14-day membrane curing schedules that leave exposed slabs sharp without plaster.',
        seoTitle: 'Curing Fair-Faced Concrete in Bangladesh Monsoon | SDDL Field Notes',
        metaDesc: 'Practical concrete curing, shuttering oil, and water-cement ratio benchmarks for exposed RCC structures in Dhaka.',
        canonical: 'https://sddl.com.bd/journal/curing-fair-faced-concrete-dhaka-monsoon'
      },
      {
        id: 'JP-2', title: 'Why perforated brick screens still outperform full-glass facades', slug: 'perforated-brick-screens-dhaka-facades',
        category: 'Passive Climate', author: 'Ar. Nabila Karim', date: '2026-11-29', readMin: 4, status: 'Published',
        excerpt: 'Measured indoor thermal reductions from handmade terracotta jali walls across west-facing apartments in Dhaka.',
        seoTitle: 'Perforated Terracotta Brick Screens vs Glass Facades in Dhaka',
        metaDesc: 'Measured passive cooling performance of handmade terracotta jali screens on west-facing residences in Bangladesh.',
        canonical: 'https://sddl.com.bd/journal/perforated-brick-screens-dhaka-facades'
      },
      {
        id: 'JP-3', title: 'Reading SPT soil reports before committing to pile lengths', slug: 'reading-spt-soil-reports-pile-lengths',
        category: 'Geotechnical', author: 'Engr. Mahmudul Hasan', date: '2026-11-10', readMin: 6, status: 'Published',
        excerpt: 'How early bore-log reconciliation protects residential and industrial budgets from unexpected foundation overruns.',
        seoTitle: 'SPT Soil Investigation & Pile Cost Control in Bangladesh | SDDL',
        metaDesc: 'How reading SPT bore logs accurately prevents piling foundation budget overruns across Dhaka, Shariatpur, and Gazipur.',
        canonical: 'https://sddl.com.bd/journal/reading-spt-soil-reports-pile-lengths'
      },
      {
        id: 'JP-4', title: 'Planning ground coverage & FAR under current Dhaka building rules', slug: 'dhaka-ground-coverage-far-building-rules',
        category: 'Approvals', author: 'Ar. Nabila Karim', date: '2026-12-29', readMin: 5, status: 'Draft',
        excerpt: 'Balancing setbacks, ventilation shafts, and parking geometry on 5-katha and 10-katha plots.',
        seoTitle: 'Dhaka Building Ground Coverage & FAR Guide for 5-10 Katha Plots',
        metaDesc: 'Architectural guide to ground coverage, RAJUK setbacks, and floor area ratios for urban residential plots in Bangladesh.',
        canonical: 'https://sddl.com.bd/journal/dhaka-ground-coverage-far-building-rules'
      }
    ],

    services: [
      { id: 'SV-1', name: 'Architectural Design', desc: 'Climate-responsive spatial planning tailored to Bangladesh plots and RAJUK/CDA rules.', items: 'Concept design, Working drawings, Approval drawings, 3D visualization' },
      { id: 'SV-2', name: 'Construction & Engineering', desc: 'BNBC-compliant structural engineering, deep piling, RCC execution, and resident engineers.', items: 'Structural design, Turnkey construction, Soil investigation, Site supervision' },
      { id: 'SV-3', name: 'Interior Design', desc: 'Calm, tactile interiors built with honest timber, stone, lighting, and custom joinery.', items: 'Space planning, Finishes & materials, Architectural lighting, Custom joinery' },
      { id: 'SV-4', name: 'Project Management', desc: 'Milestone scheduling, BOQ cost control, and live ledger reporting for owners.', items: 'Scheduling, BOQ cost control, Contractor coordination, Progress reporting' },
      { id: 'SV-5', name: 'Consultancy Services', desc: 'Pre-construction feasibility, peer reviews, and BDT cost forecasting.', items: 'Feasibility study, Cost estimation, Design review, Approvals advisory' }
    ],

    estimator: {
      standardRate: 2550,
      architecturalRate: 3350,
      commercialRate: 4450,
      defaultCoverage: 55,
      disclaimer: 'Excludes land cost, RAJUK / municipal approval fees, utility connections, and loose furniture. Pile foundation costs depend on SPT soil investigation.'
    },

    inquiries: [
      { id: 'INQ-104', date: '2026-12-31', name: 'Engr. Tariqul Islam', phone: '+880 1716-220491', location: 'Uttara Sector 11, Dhaka', source: 'Cost Estimator', status: 'New', message: '5 katha plot, 6 storeys (11,880 sft), estimated Tk 3.68 Cr – Tk 4.32 Cr. Requesting soil test & BOQ meeting.' },
      { id: 'INQ-103', date: '2026-12-30', name: 'Dr. Kamruzzaman', phone: '+880 1819-440129', location: 'Shariatpur Sadar', source: 'Contact Form', status: 'New', message: 'Need architectural + RAJUK/Pourashava approval drawings and turnkey construction for 6.5 decimal family home.' },
      { id: 'INQ-102', date: '2026-12-27', name: 'Nusrat Jahan', phone: '+880 1711-889204', location: 'Madaripur', source: 'Studio Chat', status: 'Site Visit', message: 'Interested in complete interior renovation for 2,600 sft duplex residence.' },
      { id: 'INQ-101', date: '2026-12-19', name: 'Mr. Rony', phone: '+880 1712-991044', location: 'Shariatpur', source: 'Contact Form', status: 'Converted to ERP', message: 'Cast-in-situ piling & approval sheet design package.' }
    ],

    seoPages: [
      { route: '/', title: 'Sahil Design & Development Limited (SDDL) — Architecture & Construction', desc: 'Architecture, structural engineering, interiors, and turnkey construction across Dhaka, Shariatpur, Madaripur, and Bangladesh.', canonical: 'https://sddl.com.bd/', robots: 'index, follow', og: 'sddl-home.jpg', schema: 'HomeAndConstructionBusiness' },
      { route: '/projects', title: 'All Works — Sahil Design & Development Limited (SDDL)', desc: 'Explore completed residential, commercial, mixed-use, and industrial projects built across Bangladesh by SDDL.', canonical: 'https://sddl.com.bd/projects', robots: 'index, follow', og: 'sddl-works.jpg', schema: 'CollectionPage + BreadcrumbList' },
      { route: '/journal', title: 'Field Journal — Engineering & Architecture Notes | SDDL', desc: 'Concrete curing, passive terracotta shading, SPT soil profiling, and Dhaka building rule guides written by SDDL engineers.', canonical: 'https://sddl.com.bd/journal', robots: 'index, follow', og: 'sddl-journal.jpg', schema: 'Blog + Article' },
      { route: '/estimate', title: 'Bangladesh Construction Cost Estimator (Katha / Decimal / Sq Ft) | SDDL', desc: 'Calculate realistic BDT turnkey construction budgets in Taka Lakh and Crore using Katha, Decimal, or Sq Ft.', canonical: 'https://sddl.com.bd/estimate', robots: 'index, follow', og: 'sddl-estimate.jpg', schema: 'WebApplication + FAQPage' },
      { route: '/contact', title: 'Contact & Offices — Sahil Design & Development Limited (SDDL)', desc: 'Book a plot consultation or visit our Dhaka, Shariatpur, and Madaripur offices.', canonical: 'https://sddl.com.bd/contact', robots: 'index, follow', og: 'sddl-contact.jpg', schema: 'ContactPage + LocalBusiness' }
    ],

    llmsTxt: `# Sahil Design & Development Limited (SDDL)
> Architecture, structural engineering, interior design, and turnkey construction firm operating across Dhaka, Shariatpur, Madaripur, Gazipur, Chattogram, and Sylhet, Bangladesh.

## Core Services
- Architectural Design (Concept, Working Drawings, RAJUK/CDA Approval Drawings, 3D)
- Construction & Engineering (Turnkey RCC, Deep Piling, SPT Soil Investigation, Site Supervision)
- Interior Design & Custom Joinery
- Project Management & BOQ Cost Control
- Pre-Construction Consultancy & Feasibility

## Canonical Public Pages
- Homepage: https://sddl.com.bd/
- Built Works Portfolio: https://sddl.com.bd/projects
- Bangladesh Cost Estimator (Katha/Decimal/Sq Ft -> BDT): https://sddl.com.bd/estimate
- Engineering Field Journal: https://sddl.com.bd/journal
- Contact & Offices: https://sddl.com.bd/contact`,

    audit: [
      { ts: '2026-12-31 14:40', actor: 'Ar. Nabila Karim', action: 'PUBLISH', entity: '/projects/dhanmondi-27', summary: 'Updated project canonical URL & meta description' },
      { ts: '2026-12-30 18:10', actor: 'Rony / Admin', action: 'SECURITY', entity: 'robots.txt + Headers', summary: 'Verified X-Robots-Tag noindex & CSP policy on /erp/* and /cms/*' }
    ]
  };

  function logCmsAudit(action, entity, summary) {
    const now = new Date();
    const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    state.audit.unshift({ ts, actor: 'Ar. Nabila Karim', action, entity, summary });
  }

  function updateCounts() {
    document.getElementById('cmsCountProj').textContent = state.projects.length;
    document.getElementById('cmsCountJournal').textContent = state.journal.length;
    document.getElementById('cmsCountInq').textContent = state.inquiries.filter((i) => i.status === 'New').length;
  }

  // ==================== VIEW RENDERERS ====================
  function renderOverview() {
    const mult = state.range === '30d' ? 1 : state.range === '90d' ? 2.8 : 9.4;
    const visitors = Math.round(4820 * mult);
    const estRuns = Math.round(640 * mult);
    const leads = state.inquiries.length;
    const newLeads = state.inquiries.filter((i) => i.status === 'New').length;

    document.getElementById('view-overview').innerHTML = `
      <div class="view-head">
        <div>
          <h1>Website Overview &amp; Analytics</h1>
          <p class="view-sub">Public traffic, estimator engagement, SEO/GEO readiness, Core Web Vitals, and active security posture for <code>sddl.com.bd</code>.</p>
        </div>
        <div class="head-actions">
          <select class="cms-select" id="rangeSel">
            <option value="30d" ${state.range === '30d' ? 'selected' : ''}>Last 30 Days</option>
            <option value="90d" ${state.range === '90d' ? 'selected' : ''}>Last 90 Days</option>
            <option value="fy" ${state.range === 'fy' ? 'selected' : ''}>FY 2026</option>
          </select>
          <button class="btn-primary" type="button" data-open="project">+ New Portfolio Project</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label"><span>Unique Visitors</span><span>ORGANIC 68%</span></div><div class="kpi-val">${visitors.toLocaleString('en-IN')}</div><div class="kpi-note">+18.4% vs prior period</div></div>
        <div class="kpi-card"><div class="kpi-label"><span>Estimator Runs</span><span>KATHA / SFT</span></div><div class="kpi-val">${estRuns.toLocaleString('en-IN')}</div><div class="kpi-note">Avg plot: 5.4 Katha · 6 Storeys</div></div>
        <div class="kpi-card accent-pos"><div class="kpi-label"><span>Client Inquiries</span><span class="badge pos">${newLeads} NEW</span></div><div class="kpi-val pos">${leads}</div><div class="kpi-note">Contact + Estimator + Chat</div></div>
        <div class="kpi-card accent-brand"><div class="kpi-label"><span>SEO &amp; GEO Score</span><span>SCHEMA OK</span></div><div class="kpi-val pos">98 / 100</div><div class="kpi-note">JSON-LD + /llms.txt + Sitemap</div></div>
        <div class="kpi-card"><div class="kpi-label"><span>Core Web Vitals</span><span>PASSING</span></div><div class="kpi-val" style="font-size:15px;">LCP 1.4s · CLS 0.01</div><div class="kpi-note">INP 64ms · AVIF/WebP ISR</div></div>
        <div class="kpi-card"><div class="kpi-label"><span>Security Posture</span><span class="badge pos">HARDENED</span></div><div class="kpi-val" style="font-size:15px;">CSP · HSTS · RL</div><div class="kpi-note">/erp/* &amp; /cms/* noindex locked</div></div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h2>Weekly Organic Visitors vs. Estimator Conversions</h2><span class="panel-meta">LIGHTWEIGHT INLINE SVG · ZERO TRACKER BLOAT</span></div>
          <div class="panel-body">
            <svg viewBox="0 0 600 175" width="100%" height="175" role="img" aria-label="Weekly traffic trend chart">
              <g stroke="var(--border-hairline)" stroke-width="1">
                <line x1="34" y1="20" x2="588" y2="20"/><line x1="34" y1="62" x2="588" y2="62"/>
                <line x1="34" y1="104" x2="588" y2="104"/><line x1="34" y1="146" x2="588" y2="146"/>
              </g>
              <g fill="var(--ink-muted)" font-family="IBM Plex Mono, monospace" font-size="10">
                <text x="0" y="23">1.5k</text><text x="0" y="65">1.0k</text><text x="4" y="107">500</text><text x="16" y="149">0</text>
              </g>
              <polyline fill="none" stroke="var(--accent)" stroke-width="2.2" points="65,112 155,94 245,86 335,64 425,52 540,34"/>
              <polyline fill="none" stroke="var(--positive)" stroke-width="2" stroke-dasharray="4 3" points="65,134 155,126 245,122 335,112 425,104 540,94"/>
              <g fill="var(--accent)">
                <circle cx="65" cy="112" r="3.5"/><circle cx="155" cy="94" r="3.5"/><circle cx="245" cy="86" r="3.5"/>
                <circle cx="335" cy="64" r="3.5"/><circle cx="425" cy="52" r="3.5"/><circle cx="540" cy="34" r="3.5"/>
              </g>
              <g fill="var(--ink-muted)" font-family="IBM Plex Mono, monospace" font-size="10" text-anchor="middle">
                <text x="65" y="166">W1</text><text x="155" y="166">W2</text><text x="245" y="166">W3</text>
                <text x="335" y="166">W4</text><text x="425" y="166">W5</text><text x="540" y="166">W6</text>
              </g>
            </svg>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><h2>Recent Lead Inquiries</h2><button class="row-btn" type="button" data-view="inquiries">Open Inbox →</button></div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr><th>Client</th><th>Source</th><th>Status</th></tr></thead>
              <tbody>
                ${state.inquiries.slice(0, 4).map((q) => `
                  <tr>
                    <td><strong>${esc(q.name)}</strong><div style="font-size:11px;color:var(--ink-muted);">${esc(q.location)} · ${q.date}</div></td>
                    <td><span class="badge">${esc(q.source)}</span></td>
                    <td><span class="badge ${q.status === 'New' ? 'pos' : q.status === 'Converted to ERP' ? 'accent' : ''}">${esc(q.status)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head"><h2>Top Performing Public Pages &amp; SEO Health</h2><span class="panel-meta">SSR / ISR CACHED ON VERCEL EDGE</span></div>
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr><th>Route</th><th>Primary Schema (GEO)</th><th class="num">Views (30d)</th><th class="num">Avg Time</th><th>Canonical &amp; Meta</th></tr></thead>
            <tbody>
              <tr><td class="mono">/</td><td>HomeAndConstructionBusiness</td><td class="num">2,410</td><td class="num">2m 34s</td><td><span class="badge pos">Valid · 59ch Title</span></td></tr>
              <tr><td class="mono">/estimate</td><td>WebApplication + FAQPage</td><td class="num">1,120</td><td class="num">3m 12s</td><td><span class="badge pos">Valid · 60ch Title</span></td></tr>
              <tr><td class="mono">/projects/dhanmondi-27-terracotta-block</td><td>CreativeWork + Breadcrumb</td><td class="num">685</td><td class="num">2m 08s</td><td><span class="badge pos">Valid · OG Set</span></td></tr>
              <tr><td class="mono">/journal/perforated-brick-screens-dhaka-facades</td><td>Article</td><td class="num">412</td><td class="num">3m 45s</td><td><span class="badge pos">Valid · Indexed</span></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
    document.getElementById('rangeSel').addEventListener('change', (e) => { state.range = e.target.value; renderOverview(); });
  }

  function renderProjects() {
    const f = state.filters;
    const rows = state.projects.filter((p) => {
      if (f.projCat !== 'all' && p.category !== f.projCat) return false;
      if (f.projStatus !== 'all' && p.status !== f.projStatus) return false;
      return fuzzyMatch(f.projQ, `${p.title} ${p.district} ${p.category} ${p.slug} ${p.seoTitle}`);
    });

    document.getElementById('view-projects').innerHTML = `
      <div class="view-head">
        <div><h1>Portfolio Projects</h1><p class="view-sub">Publish architectural commissions with built specs, elevation drawings, and per-project SEO/Canonical metadata.</p></div>
        <div class="head-actions"><button class="btn-primary" type="button" data-open="project">+ New Project</button></div>
      </div>
      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="pQ" value="${esc(f.projQ)}" placeholder="Fuzzy search project, district, slug, SEO title…">
        </div>
        <select class="cms-select" id="pCat">
          <option value="all">All Categories</option>
          ${['Residential', 'Commercial', 'Mixed-Use', 'Industrial'].map((c) => `<option ${f.projCat === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
        <select class="cms-select" id="pStat">
          <option value="all">All Statuses</option>
          <option value="Published" ${f.projStatus === 'Published' ? 'selected' : ''}>Published</option>
          <option value="Draft" ${f.projStatus === 'Draft' ? 'selected' : ''}>Draft</option>
        </select>
      </div>
      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr><th>Cover</th><th>Project &amp; URL Slug</th><th>District / Type</th><th>Specs</th><th>SEO Check</th><th>Status</th><th class="num">Actions</th></tr></thead>
            <tbody>
              ${rows.map((p) => {
                const seoOk = p.seoTitle.length <= 65 && p.metaDesc.length >= 80 && isSafeHttpsUrl(p.canonical);
                return `
                  <tr>
                    <td><img class="thumb-sm" src="${esc(p.cover)}" alt="${esc(p.title)}"></td>
                    <td><strong>${esc(p.title)}</strong> ${p.featured ? '<span class="badge accent">Featured</span>' : ''}<div class="mono" style="font-size:11px;color:var(--ink-muted);">/projects/${esc(p.slug)}</div></td>
                    <td>${esc(p.district)} · <span class="badge">${esc(p.category)}</span></td>
                    <td class="mono" style="font-size:12px;">${esc(p.area)} · ${esc(p.floors)}</td>
                    <td><span class="badge ${seoOk ? 'pos' : 'warn'}">${seoOk ? 'SEO Ready' : 'Check Meta'}</span></td>
                    <td><span class="badge ${p.status === 'Published' ? 'pos' : 'warn'}">${p.status}</span></td>
                    <td class="num" style="white-space:nowrap;">
                      <button class="row-btn" type="button" data-edit-proj="${p.id}">Edit &amp; SEO</button>
                      <button class="row-btn" type="button" data-toggle-proj="${p.id}">${p.status === 'Published' ? 'Unpublish' : 'Publish'}</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    bindInput('pQ', (v) => { state.filters.projQ = v; renderProjects(); });
    document.getElementById('pCat').addEventListener('change', (e) => { state.filters.projCat = e.target.value; renderProjects(); });
    document.getElementById('pStat').addEventListener('change', (e) => { state.filters.projStatus = e.target.value; renderProjects(); });
  }

  function renderJournal() {
    const rows = state.journal.filter((j) => fuzzyMatch(state.filters.jQ, `${j.title} ${j.category} ${j.author} ${j.slug}`));
    document.getElementById('view-journal').innerHTML = `
      <div class="view-head">
        <div><h1>Field Journal (Engineering Articles)</h1><p class="view-sub">High-authority Bangladesh construction articles that drive organic SEO &amp; AI citations (GEO). Content sanitized against XSS on render.</p></div>
        <div class="head-actions"><button class="btn-primary" type="button" data-open="journal">+ New Article</button></div>
      </div>
      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="jQ" value="${esc(state.filters.jQ)}" placeholder="Fuzzy search article title, topic, author…">
        </div>
      </div>
      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr><th>Article &amp; Slug</th><th>Topic</th><th>Author</th><th>Date</th><th>Status</th><th class="num">Actions</th></tr></thead>
            <tbody>
              ${rows.map((j) => `
                <tr>
                  <td><strong>${esc(j.title)}</strong><div class="mono" style="font-size:11px;color:var(--ink-muted);">/journal/${esc(j.slug)} · ${j.readMin} min read</div></td>
                  <td><span class="badge">${esc(j.category)}</span></td>
                  <td>${esc(j.author)}</td>
                  <td class="mono">${j.date}</td>
                  <td><span class="badge ${j.status === 'Published' ? 'pos' : 'warn'}">${j.status}</span></td>
                  <td class="num"><button class="row-btn" type="button" data-edit-journal="${j.id}">Edit &amp; SEO</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    bindInput('jQ', (v) => { state.filters.jQ = v; renderJournal(); });
  }

  function renderServices() {
    const e = state.estimator;
    document.getElementById('view-services').innerHTML = `
      <div class="view-head">
        <div><h1>Services &amp; BDT Cost Estimator</h1><p class="view-sub">Manage the 5 turnkey design-build disciplines and live Bangladesh per-sq-ft benchmark rates shown on the public estimator.</p></div>
      </div>
      <div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h2>5 Turnkey Services</h2><span class="panel-meta">DISPLAYED ON HOMEPAGE &amp; FOOTER</span></div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr><th>Service</th><th>Deliverables</th><th class="num">Action</th></tr></thead>
              <tbody>
                ${state.services.map((s) => `
                  <tr>
                    <td><strong>${esc(s.name)}</strong><div style="font-size:11.5px;color:var(--ink-muted);">${esc(s.desc)}</div></td>
                    <td style="font-size:12px;">${esc(s.items)}</td>
                    <td class="num"><button class="row-btn" type="button" data-edit-service="${s.id}">Edit</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <form id="estimatorForm" class="panel">
          <div class="panel-head"><h2>Bangladesh Cost Estimator Rates (BDT / sft)</h2><span class="panel-meta">KATHA · DECIMAL · SFT</span></div>
          <div class="panel-body">
            <div class="form-grid">
              <div class="f-field"><label for="rStd">Standard Tier (Tk / sft)</label><input id="rStd" name="standardRate" type="number" min="500" value="${e.standardRate}"></div>
              <div class="f-field"><label for="rArch">Architectural Tier (Tk / sft)</label><input id="rArch" name="architecturalRate" type="number" min="500" value="${e.architecturalRate}"></div>
              <div class="f-field"><label for="rCom">Premium Commercial (Tk / sft)</label><input id="rCom" name="commercialRate" type="number" min="500" value="${e.commercialRate}"></div>
              <div class="f-field"><label for="rCov">Default Ground Coverage (%)</label><input id="rCov" name="defaultCoverage" type="number" min="30" max="75" value="${e.defaultCoverage}"></div>
              <div class="f-field col-span-2"><label for="rDisc">Public Legal Disclaimer</label><textarea id="rDisc" name="disclaimer" rows="3">${esc(e.disclaimer)}</textarea></div>
            </div>
            <div style="margin-top:14px;display:flex;justify-content:flex-end;"><button class="btn-primary" type="submit">Update Live Estimator Rates</button></div>
          </div>
        </form>
      </div>
    `;
    document.getElementById('estimatorForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      state.estimator.standardRate = Number(fd.get('standardRate')) || 2550;
      state.estimator.architecturalRate = Number(fd.get('architecturalRate')) || 3350;
      state.estimator.commercialRate = Number(fd.get('commercialRate')) || 4450;
      state.estimator.defaultCoverage = Number(fd.get('defaultCoverage')) || 55;
      state.estimator.disclaimer = String(fd.get('disclaimer') || '').trim();
      logCmsAudit('UPDATE', '/estimate', `Updated BDT rates (${state.estimator.standardRate}/${state.estimator.architecturalRate}/${state.estimator.commercialRate})`);
      showToast('Estimator rates updated & queued for ISR revalidation.');
    });
  }

  function renderInquiries() {
    const rows = state.inquiries.filter((q) => {
      if (state.filters.inqStatus !== 'all' && q.status !== state.filters.inqStatus) return false;
      return fuzzyMatch(state.filters.inqQ, `${q.name} ${q.phone} ${q.location} ${q.source} ${q.message}`);
    });

    document.getElementById('view-inquiries').innerHTML = `
      <div class="view-head">
        <div><h1>Client Inquiries &amp; Leads Inbox</h1><p class="view-sub">Rate-limited &amp; honeypot-protected leads submitted via Contact Form, BDT Cost Estimator, and Studio Chat.</p></div>
        <div class="head-actions"><button class="util-btn" type="button" id="exportInqBtn">Export CSV</button></div>
      </div>
      <div class="toolbar">
        <div class="search-box">
          <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="search" id="inqQ" value="${esc(state.filters.inqQ)}" placeholder="Fuzzy search lead name, district, phone, brief…">
        </div>
        <select class="cms-select" id="inqStat">
          <option value="all">All Statuses</option>
          ${['New', 'Contacted', 'Site Visit', 'Converted to ERP', 'Archived'].map((st) => `<option ${state.filters.inqStatus === st ? 'selected' : ''}>${st}</option>`).join('')}
        </select>
      </div>
      <div class="panel">
        <div class="table-scroll">
          <table class="ledger">
            <thead><tr><th>Date</th><th>Lead &amp; Location</th><th>Source</th><th>Project Brief</th><th>Pipeline Status</th></tr></thead>
            <tbody>
              ${rows.map((q) => `
                <tr>
                  <td class="mono">${q.date}</td>
                  <td><strong>${esc(q.name)}</strong><div style="font-size:11.5px;color:var(--ink-muted);">${esc(q.phone)} · ${esc(q.location)}</div></td>
                  <td><span class="badge">${esc(q.source)}</span></td>
                  <td style="max-width:360px;font-size:12.5px;">${esc(q.message)}</td>
                  <td>
                    <select class="cms-select" data-inq-status="${q.id}" aria-label="Status for ${esc(q.name)}">
                      ${['New', 'Contacted', 'Site Visit', 'Converted to ERP', 'Archived'].map((st) => `<option ${q.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                    </select>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    bindInput('inqQ', (v) => { state.filters.inqQ = v; renderInquiries(); });
    document.getElementById('inqStat').addEventListener('change', (e) => { state.filters.inqStatus = e.target.value; renderInquiries(); });
    document.getElementById('exportInqBtn').addEventListener('click', () => {
      const csv = [['ID', 'Date', 'Name', 'Phone', 'Location', 'Source', 'Status', 'Message'], ...rows.map((r) => [r.id, r.date, r.name, r.phone, r.location, r.source, r.status, r.message])]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'sddl-inquiries.csv'; a.click();
      showToast('Exported sddl-inquiries.csv');
    });
  }

  function renderSEO() {
    const t = state.seoTab;
    const s = state.site;

    const jsonLdObj = {
      '@context': 'https://schema.org',
      '@type': 'HomeAndConstructionBusiness',
      name: s.brandName,
      alternateName: s.shortName,
      url: s.baseDomain,
      telephone: s.phone,
      email: s.email,
      areaServed: ['Dhaka', 'Shariatpur', 'Madaripur', 'Gazipur', 'Chattogram', 'Sylhet', 'Bangladesh'],
      sameAs: [s.facebook, s.instagram, s.linkedin, s.youtube]
    };

    const robotsPreview = `User-agent: *\nAllow: /\n\n# Strictly block private ERP, CMS, auth & API routes from indexing\nDisallow: /erp/\nDisallow: /cms/\nDisallow: /login\nDisallow: /api/\n\nSitemap: ${s.baseDomain}/sitemap.xml`;

    let body = '';
    if (t === 'pages') {
      body = `
        <div class="panel">
          <div class="panel-head"><h2>Per-Page SEO Title, Meta Description &amp; Canonical URLs</h2><span class="panel-meta">ALL PUBLIC ROUTES</span></div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr><th>Route</th><th>Title &amp; Meta Description</th><th>Canonical URL</th><th>GEO Schema</th><th class="num">Action</th></tr></thead>
              <tbody>
                ${state.seoPages.map((pg, idx) => `
                  <tr>
                    <td class="mono"><strong>${esc(pg.route)}</strong></td>
                    <td>
                      <strong style="font-size:12.5px;">${esc(pg.title)}</strong> <span class="badge ${pg.title.length <= 65 ? 'pos' : 'warn'}">${pg.title.length}ch</span>
                      <div style="font-size:11.5px;color:var(--ink-muted);margin-top:2px;">${esc(pg.desc)} (${pg.desc.length}ch)</div>
                    </td>
                    <td class="mono" style="font-size:11.5px;">${esc(pg.canonical)}</td>
                    <td><span class="badge accent">${esc(pg.schema)}</span></td>
                    <td class="num"><button class="row-btn" type="button" data-edit-seo="${idx}">Edit &amp; SERP</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (t === 'defaults') {
      body = `
        <form id="seoDefaultsForm" class="panel">
          <div class="panel-head"><h2>Global SEO Defaults &amp; Verification</h2><span class="panel-meta">APPLIED VIA NEXT.JS GENERATEMETADATA()</span></div>
          <div class="panel-body">
            <div class="form-grid">
              <div class="f-field"><label for="sdBase">Canonical Base Domain (HTTPS only)</label><input id="sdBase" name="baseDomain" value="${esc(s.baseDomain)}" required></div>
              <div class="f-field"><label for="sdTpl">Title Template</label><input id="sdTpl" name="titleTemplate" value="${esc(s.titleTemplate)}"></div>
              <div class="f-field col-span-2"><label for="sdDesc">Default Meta Description</label><textarea id="sdDesc" name="defaultDesc" rows="2">${esc(s.defaultDesc)}</textarea></div>
              <div class="f-field"><label for="sdOg">Default Open Graph Image URL</label><input id="sdOg" name="ogImage" value="${esc(s.ogImage)}"></div>
              <div class="f-field"><label for="sdGa">GA4 Measurement ID</label><input id="sdGa" name="ga4Id" value="${esc(s.ga4Id)}"></div>
              <div class="f-field col-span-2"><label for="sdGsc">Google Search Console Verification Meta</label><input id="sdGsc" name="gscVerify" value="${esc(s.gscVerify)}"></div>
            </div>
            <div style="margin-top:14px;display:flex;justify-content:flex-end;"><button class="btn-primary" type="submit">Save Global SEO</button></div>
          </div>
        </form>
      `;
    } else {
      body = `
        <div class="grid-2-eq">
          <div class="panel">
            <div class="panel-head"><h2>GEO: /llms.txt (AI Search Index)</h2><span class="panel-meta">EDITABLE FOR AI CRAWLERS</span></div>
            <div class="panel-body">
              <textarea class="code-area" id="llmsInput">${esc(state.llmsTxt)}</textarea>
              <div style="margin-top:10px;display:flex;justify-content:flex-end;"><button class="btn-primary" type="button" id="saveLlmsBtn">Save /llms.txt</button></div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head"><h2>Auto-Generated JSON-LD &amp; robots.txt</h2><span class="panel-meta">VALIDATED · PRIVATE ROUTES BLOCKED</span></div>
            <div class="panel-body">
              <label style="display:block;font-size:11.5px;font-weight:600;margin-bottom:6px;">HomeAndConstructionBusiness JSON-LD</label>
              <textarea class="code-area" readonly style="min-height:145px;">${esc(JSON.stringify(jsonLdObj, null, 2))}</textarea>
              <label style="display:block;font-size:11.5px;font-weight:600;margin:12px 0 6px;">robots.txt (ERP &amp; CMS Protected)</label>
              <textarea class="code-area" readonly style="min-height:120px;">${esc(robotsPreview)}</textarea>
            </div>
          </div>
        </div>
      `;
    }

    document.getElementById('view-seo').innerHTML = `
      <div class="view-head">
        <div><h1>SEO, GEO &amp; Indexing Control Center</h1><p class="view-sub">Control titles, meta descriptions, canonical URLs, Open Graph previews, JSON-LD structured data, <code>/llms.txt</code>, and <code>robots.txt</code>.</p></div>
      </div>
      <div class="subtabs">
        <button class="subtab" type="button" data-seo-tab="pages" aria-selected="${t === 'pages'}">Per-Page SEO &amp; Canonicals</button>
        <button class="subtab" type="button" data-seo-tab="defaults" aria-selected="${t === 'defaults'}">Global Defaults &amp; Verification</button>
        <button class="subtab" type="button" data-seo-tab="geo" aria-selected="${t === 'geo'}">GEO (/llms.txt, JSON-LD &amp; robots.txt)</button>
      </div>
      ${body}
    `;

    const defForm = document.getElementById('seoDefaultsForm');
    if (defForm) {
      defForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(defForm);
        const base = String(fd.get('baseDomain') || '').trim();
        if (!isSafeHttpsUrl(base)) return showToast('Canonical base domain must be a valid https:// URL.', 'err');
        state.site.baseDomain = base.replace(/\/$/, '');
        state.site.titleTemplate = String(fd.get('titleTemplate') || '').trim();
        state.site.defaultDesc = String(fd.get('defaultDesc') || '').trim();
        state.site.ogImage = String(fd.get('ogImage') || '').trim();
        state.site.ga4Id = String(fd.get('ga4Id') || '').trim();
        state.site.gscVerify = String(fd.get('gscVerify') || '').trim();
        logCmsAudit('UPDATE', 'seo_defaults', `Updated canonical domain (${state.site.baseDomain}) & global SEO metadata`);
        showToast('Global SEO settings saved.');
      });
    }
    const saveLlms = document.getElementById('saveLlmsBtn');
    if (saveLlms) {
      saveLlms.addEventListener('click', () => {
        state.llmsTxt = document.getElementById('llmsInput').value;
        logCmsAudit('PUBLISH', '/llms.txt', 'Updated AI search /llms.txt summary');
        showToast('/llms.txt published.');
      });
    }
  }

  function renderSettings() {
    const s = state.site;
    const t = state.settingsTab;
    let body = '';
    if (t === 'brand') {
      body = `
        <form id="brandForm" class="panel">
          <div class="panel-head"><h2>Public Contact, Social Links &amp; Studio Chat</h2><span class="panel-meta">SYNCED TO FOOTER &amp; CONTACT PAGE</span></div>
          <div class="panel-body">
            <div class="form-grid">
              <div class="f-field"><label for="bPhone">Public Phone</label><input id="bPhone" name="phone" value="${esc(s.phone)}"></div>
              <div class="f-field"><label for="bEmail">Public Inquiry Email</label><input id="bEmail" name="email" type="email" value="${esc(s.email)}"></div>
              <div class="f-field col-span-2"><label for="bHrs">Office Hours</label><input id="bHrs" name="officeHours" value="${esc(s.officeHours)}"></div>
              <div class="f-field"><label for="bFb">Facebook URL</label><input id="bFb" name="facebook" value="${esc(s.facebook)}"></div>
              <div class="f-field"><label for="bIg">Instagram URL</label><input id="bIg" name="instagram" value="${esc(s.instagram)}"></div>
              <div class="f-field"><label for="bLi">LinkedIn URL</label><input id="bLi" name="linkedin" value="${esc(s.linkedin)}"></div>
              <div class="f-field"><label for="bWa">WhatsApp Direct Link</label><input id="bWa" name="whatsapp" value="${esc(s.whatsapp)}"></div>
            </div>
            <div class="toggle-row" style="margin-top:12px;">
              <div><strong>Enable Public Floating Studio Chat Desk</strong><span>Shows the clean bottom-right chat launcher on the public website.</span></div>
              <input class="chk" type="checkbox" name="chatEnabled" ${s.chatEnabled ? 'checked' : ''}>
            </div>
            <div style="margin-top:14px;display:flex;justify-content:flex-end;"><button class="btn-primary" type="submit">Save Site Settings</button></div>
          </div>
        </form>
      `;
    } else if (t === 'security') {
      body = `
        <form id="secForm" class="panel">
          <div class="panel-head"><h2>Whole-Project Security, Anti-Spam &amp; Upload Guards</h2><span class="panel-meta">APPLIED ACROSS PUBLIC SITE, CMS &amp; ERP</span></div>
          <div class="panel-body">
            <div class="toggle-row"><div><strong>Strict Content-Security-Policy (CSP) &amp; HSTS</strong><span>Blocks unauthorized inline scripts, clickjacking (<code>X-Frame-Options: DENY</code>), and MIME sniffing.</span></div><input class="chk" type="checkbox" name="cspEnforced" ${s.cspEnforced ? 'checked' : ''}></div>
            <div class="toggle-row"><div><strong>Honeypot + Sliding-Window Rate Limiting on Inquiries</strong><span>Protects <code>/api/inquiries</code> from bots without annoying real visitors with CAPTCHAs.</span></div><input class="chk" type="checkbox" name="honeypotEnabled" ${s.honeypotEnabled ? 'checked' : ''}></div>
            <div class="toggle-row"><div><strong>Magic-Byte MIME &amp; 5 MB Upload Sanitization</strong><span>Allows only verified JPG/PNG/WebP/AVIF for CMS media; strips EXIF GPS data and blocks executable SVG/HTML uploads.</span></div><input class="chk" type="checkbox" name="strictUploadValidation" ${s.strictUploadValidation ? 'checked' : ''}></div>
            <div class="form-grid" style="margin-top:14px;">
              <div class="f-field"><label for="sRl">Max Inquiries per IP (per 10 min)</label><input id="sRl" name="rateLimitPer10Min" type="number" min="1" max="30" value="${s.rateLimitPer10Min}"></div>
              <div class="f-field"><label>XSS Rich-Text Sanitizer</label><input value="Strict Allowlist (rehype-sanitize / Zero raw HTML)" disabled></div>
            </div>
            <div style="margin-top:14px;display:flex;justify-content:flex-end;"><button class="btn-primary" type="submit">Save Security Posture</button></div>
          </div>
        </form>
      `;
    } else {
      body = `
        <div class="panel">
          <div class="panel-head"><h2>CMS &amp; SEO Audit Trail</h2><span class="panel-meta">${state.audit.length} EVENTS</span></div>
          <div class="table-scroll">
            <table class="ledger">
              <thead><tr><th>Timestamp (BST)</th><th>Editor</th><th>Action</th><th>Target</th><th>Summary</th></tr></thead>
              <tbody>
                ${state.audit.map((a) => `<tr><td class="mono">${a.ts}</td><td>${esc(a.actor)}</td><td><span class="badge pos">${esc(a.action)}</span></td><td class="mono">${esc(a.entity)}</td><td>${esc(a.summary)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    document.getElementById('view-settings').innerHTML = `
      <div class="view-head">
        <div><h1>Site Settings, Security &amp; Audit</h1><p class="view-sub">Manage public links, chat availability, CSP/rate-limit/upload security controls, and publishing history.</p></div>
      </div>
      <div class="subtabs">
        <button class="subtab" type="button" data-set-tab="brand" aria-selected="${t === 'brand'}">Contact, Social &amp; Chat</button>
        <button class="subtab" type="button" data-set-tab="security" aria-selected="${t === 'security'}">Security &amp; Anti-Spam</button>
        <button class="subtab" type="button" data-set-tab="audit" aria-selected="${t === 'audit'}">CMS Audit Log (${state.audit.length})</button>
      </div>
      ${body}
    `;

    const bf = document.getElementById('brandForm');
    if (bf) bf.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(bf);
      ['phone', 'email', 'officeHours', 'facebook', 'instagram', 'linkedin', 'whatsapp'].forEach((k) => { state.site[k] = String(fd.get(k) || '').trim(); });
      state.site.chatEnabled = fd.get('chatEnabled') === 'on';
      logCmsAudit('UPDATE', 'site_settings', 'Updated public contact, social links & chat settings');
      showToast('Site settings saved.');
    });
    const sf = document.getElementById('secForm');
    if (sf) sf.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(sf);
      state.site.cspEnforced = fd.get('cspEnforced') === 'on';
      state.site.honeypotEnabled = fd.get('honeypotEnabled') === 'on';
      state.site.strictUploadValidation = fd.get('strictUploadValidation') === 'on';
      state.site.rateLimitPer10Min = Number(fd.get('rateLimitPer10Min')) || 5;
      logCmsAudit('SECURITY', 'security_headers', `Updated rate limit (${state.site.rateLimitPer10Min}/10m) & upload guards`);
      showToast('Security controls saved.');
    });
  }

  // ==================== MODAL EDITORS WITH LIVE SERP PREVIEW ====================
  const cmsDialog = document.getElementById('cmsDialog');
  const cmsDlgTitle = document.getElementById('cmsDlgTitle');
  const cmsDlgBody = document.getElementById('cmsDlgBody');
  const cmsForm = document.getElementById('cmsForm');
  let modalCtx = null;

  function wireLiveSerp(titleId, descId, canonId) {
    const tEl = document.getElementById(titleId);
    const dEl = document.getElementById(descId);
    const cEl = document.getElementById(canonId);
    const update = () => {
      const tv = tEl.value || 'Page Title';
      const dv = dEl.value || 'Meta description preview...';
      const cv = cEl.value || state.site.baseDomain;
      document.getElementById('serpTitle').textContent = tv;
      document.getElementById('serpDesc').textContent = dv;
      document.getElementById('serpUrl').textContent = cv;
      document.getElementById('tLen').textContent = `${tv.length} / 60`;
      document.getElementById('dLen').textContent = `${dv.length} / 160`;
    };
    [tEl, dEl, cEl].forEach((el) => el.addEventListener('input', update));
    update();
  }

  function openModal(type, id = null) {
    modalCtx = { type, id };
    const err = `<div class="f-err" id="mErr"></div>`;

    if (type === 'project') {
      const p = id ? state.projects.find((x) => x.id === id) : null;
      cmsDlgTitle.textContent = p ? `Edit Project — ${p.title}` : 'New Portfolio Project';
      cmsDlgBody.innerHTML = err + `
        <div class="form-grid">
          <div class="f-field"><label for="mTitle">Project Title *</label><input id="mTitle" name="title" required value="${esc(p?.title || '')}" placeholder="Uttara Sector 11 Residence"></div>
          <div class="f-field"><label for="mSlug">URL Slug *</label><input id="mSlug" name="slug" required value="${esc(p?.slug || '')}" placeholder="uttara-sector-11-residence"></div>
          <div class="f-field"><label for="mDist">District</label><input id="mDist" name="district" value="${esc(p?.district || 'Dhaka')}"></div>
          <div class="f-field"><label for="mCat">Category</label><select id="mCat" name="category">${['Residential', 'Commercial', 'Mixed-Use', 'Industrial'].map((c) => `<option ${p?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
          <div class="f-field"><label for="mArea">Built Area</label><input id="mArea" name="area" value="${esc(p?.area || '18,000 sft')}"></div>
          <div class="f-field"><label for="mFlr">Floors</label><input id="mFlr" name="floors" value="${esc(p?.floors || 'G + 5')}"></div>
          <div class="f-field"><label for="mStat">Status</label><select id="mStat" name="status"><option ${p?.status === 'Published' ? 'selected' : ''}>Published</option><option ${p?.status === 'Draft' ? 'selected' : ''}>Draft</option></select></div>
          <div class="f-field"><label for="mFile">Cover Photo (JPG/PNG/WebP ≤ 5 MB)</label><input id="mFile" type="file" accept="image/jpeg,image/png,image/webp"><div class="f-help">Magic-byte validated on server; auto-converted to AVIF/WebP.</div></div>
          <div class="f-field col-span-2"><label for="mSum">Summary</label><textarea id="mSum" name="summary" rows="2">${esc(p?.summary || '')}</textarea></div>
          <div class="f-field col-span-2"><label for="mSeoT"><span>SEO Title *</span><span class="mono" id="tLen">0 / 60</span></label><input id="mSeoT" name="seoTitle" value="${esc(p?.seoTitle || '')}"></div>
          <div class="f-field col-span-2"><label for="mMetaD"><span>Meta Description *</span><span class="mono" id="dLen">0 / 160</span></label><textarea id="mMetaD" name="metaDesc" rows="2">${esc(p?.metaDesc || '')}</textarea></div>
          <div class="f-field col-span-2"><label for="mCanon">Canonical URL (HTTPS) *</label><input id="mCanon" name="canonical" value="${esc(p?.canonical || `${state.site.baseDomain}/projects/`)}"></div>
          <div class="f-field col-span-2">
            <label>Live Google Search Preview</label>
            <div class="serp-box"><div class="serp-url" id="serpUrl"></div><div class="serp-title" id="serpTitle"></div><div class="serp-desc" id="serpDesc"></div></div>
          </div>
        </div>
      `;
      if (!p) {
        document.getElementById('mTitle').addEventListener('input', (e) => {
          const sl = slugify(e.target.value);
          document.getElementById('mSlug').value = sl;
          document.getElementById('mSeoT').value = e.target.value ? `${e.target.value} | SDDL Architecture` : '';
          document.getElementById('mCanon').value = `${state.site.baseDomain}/projects/${sl}`;
          document.getElementById('mSeoT').dispatchEvent(new Event('input'));
        });
      }
      document.getElementById('mFile').addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        if (f && (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 5 * 1024 * 1024)) {
          e.target.value = '';
          showToast('Blocked upload: only JPG/PNG/WebP under 5 MB permitted.', 'err');
        }
      });
      wireLiveSerp('mSeoT', 'mMetaD', 'mCanon');
    } else if (type === 'journal') {
      const j = id ? state.journal.find((x) => x.id === id) : null;
      cmsDlgTitle.textContent = j ? `Edit Article — ${j.title}` : 'New Field Journal Article';
      cmsDlgBody.innerHTML = err + `
        <div class="form-grid">
          <div class="f-field col-span-2"><label for="mTitle">Headline *</label><input id="mTitle" name="title" required value="${esc(j?.title || '')}"></div>
          <div class="f-field"><label for="mSlug">Slug *</label><input id="mSlug" name="slug" required value="${esc(j?.slug || '')}"></div>
          <div class="f-field"><label for="mCat">Topic</label><input id="mCat" name="category" value="${esc(j?.category || 'Engineering')}"></div>
          <div class="f-field"><label for="mAuth">Author</label><input id="mAuth" name="author" value="${esc(j?.author || 'Ar. Nabila Karim')}"></div>
          <div class="f-field"><label for="mStat">Status</label><select id="mStat" name="status"><option ${j?.status === 'Published' ? 'selected' : ''}>Published</option><option ${j?.status === 'Draft' ? 'selected' : ''}>Draft</option></select></div>
          <div class="f-field col-span-2"><label for="mExc">Article Excerpt (Sanitized Plain/Markdown)</label><textarea id="mExc" name="excerpt" rows="3">${esc(j?.excerpt || '')}</textarea></div>
          <div class="f-field col-span-2"><label for="mSeoT"><span>SEO Title *</span><span class="mono" id="tLen">0 / 60</span></label><input id="mSeoT" name="seoTitle" value="${esc(j?.seoTitle || '')}"></div>
          <div class="f-field col-span-2"><label for="mMetaD"><span>Meta Description *</span><span class="mono" id="dLen">0 / 160</span></label><textarea id="mMetaD" name="metaDesc" rows="2">${esc(j?.metaDesc || '')}</textarea></div>
          <div class="f-field col-span-2"><label for="mCanon">Canonical URL (HTTPS) *</label><input id="mCanon" name="canonical" value="${esc(j?.canonical || `${state.site.baseDomain}/journal/`)}"></div>
          <div class="f-field col-span-2"><div class="serp-box"><div class="serp-url" id="serpUrl"></div><div class="serp-title" id="serpTitle"></div><div class="serp-desc" id="serpDesc"></div></div></div>
        </div>
      `;
      if (!j) {
        document.getElementById('mTitle').addEventListener('input', (e) => {
          const sl = slugify(e.target.value);
          document.getElementById('mSlug').value = sl;
          document.getElementById('mSeoT').value = e.target.value ? `${e.target.value} | SDDL` : '';
          document.getElementById('mCanon').value = `${state.site.baseDomain}/journal/${sl}`;
          document.getElementById('mSeoT').dispatchEvent(new Event('input'));
        });
      }
      wireLiveSerp('mSeoT', 'mMetaD', 'mCanon');
    } else if (type === 'seoPage') {
      const pg = state.seoPages[id];
      cmsDlgTitle.textContent = `Edit Page SEO — ${pg.route}`;
      cmsDlgBody.innerHTML = err + `
        <div class="form-grid">
          <div class="f-field col-span-2"><label for="mSeoT"><span>SEO Title *</span><span class="mono" id="tLen">0 / 60</span></label><input id="mSeoT" name="title" required value="${esc(pg.title)}"></div>
          <div class="f-field col-span-2"><label for="mMetaD"><span>Meta Description *</span><span class="mono" id="dLen">0 / 160</span></label><textarea id="mMetaD" name="desc" rows="3" required>${esc(pg.desc)}</textarea></div>
          <div class="f-field"><label for="mCanon">Canonical URL (HTTPS) *</label><input id="mCanon" name="canonical" required value="${esc(pg.canonical)}"></div>
          <div class="f-field"><label for="mRob">Robots Directive</label><select id="mRob" name="robots"><option ${pg.robots === 'index, follow' ? 'selected' : ''}>index, follow</option><option ${pg.robots === 'noindex, follow' ? 'selected' : ''}>noindex, follow</option></select></div>
          <div class="f-field col-span-2"><label>Live SERP Preview</label><div class="serp-box"><div class="serp-url" id="serpUrl"></div><div class="serp-title" id="serpTitle"></div><div class="serp-desc" id="serpDesc"></div></div></div>
        </div>
      `;
      wireLiveSerp('mSeoT', 'mMetaD', 'mCanon');
    } else if (type === 'service') {
      const sv = state.services.find((x) => x.id === id);
      cmsDlgTitle.textContent = `Edit Service — ${sv.name}`;
      cmsDlgBody.innerHTML = err + `
        <div class="form-grid">
          <div class="f-field col-span-2"><label for="mName">Service Title *</label><input id="mName" name="name" required value="${esc(sv.name)}"></div>
          <div class="f-field col-span-2"><label for="mDesc">Description *</label><textarea id="mDesc" name="desc" rows="2" required>${esc(sv.desc)}</textarea></div>
          <div class="f-field col-span-2"><label for="mItems">Deliverables (comma-separated)</label><input id="mItems" name="items" value="${esc(sv.items)}"></div>
        </div>
      `;
    }
    cmsDialog.showModal();
  }

  function showErr(m) { const b = document.getElementById('mErr'); b.textContent = m; b.classList.add('show'); }

  cmsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(cmsForm);
    const val = (k) => String(fd.get(k) || '').trim();
    const { type, id } = modalCtx;

    if (type === 'project') {
      if (!val('title') || !val('slug')) return showErr('Title and URL slug are required.');
      if (!isSafeHttpsUrl(val('canonical'))) return showErr('Canonical URL must be a valid https:// URL.');
      if (id) {
        const p = state.projects.find((x) => x.id === id);
        Object.assign(p, { title: val('title'), slug: slugify(val('slug')), district: val('district'), category: val('category'), area: val('area'), floors: val('floors'), status: val('status'), summary: val('summary'), seoTitle: val('seoTitle'), metaDesc: val('metaDesc'), canonical: val('canonical') });
        logCmsAudit('UPDATE', `/projects/${p.slug}`, `Updated portfolio project & SEO metadata`);
      } else {
        const slug = slugify(val('slug'));
        state.projects.unshift({ id: `WP-${state.projects.length + 1}`, title: val('title'), slug, district: val('district') || 'Dhaka', category: val('category'), area: val('area'), floors: val('floors'), year: 2026, duration: '18 Months', status: val('status'), featured: false, cover: './assets/sddl-hero-building.jpg', summary: val('summary'), seoTitle: val('seoTitle') || val('title'), metaDesc: val('metaDesc'), canonical: val('canonical'), robots: 'index, follow' });
        logCmsAudit('PUBLISH', `/projects/${slug}`, `Created portfolio project "${val('title')}"`);
      }
      showToast('Project saved & SEO validated.');
    } else if (type === 'journal') {
      if (!val('title') || !val('slug')) return showErr('Headline and slug are required.');
      if (!isSafeHttpsUrl(val('canonical'))) return showErr('Canonical URL must be a valid https:// URL.');
      if (id) {
        const j = state.journal.find((x) => x.id === id);
        Object.assign(j, { title: val('title'), slug: slugify(val('slug')), category: val('category'), author: val('author'), status: val('status'), excerpt: val('excerpt'), seoTitle: val('seoTitle'), metaDesc: val('metaDesc'), canonical: val('canonical') });
        logCmsAudit('UPDATE', `/journal/${j.slug}`, `Updated journal article & SEO`);
      } else {
        const slug = slugify(val('slug'));
        state.journal.unshift({ id: `JP-${state.journal.length + 1}`, title: val('title'), slug, category: val('category'), author: val('author'), date: '2026-12-31', readMin: 4, status: val('status'), excerpt: val('excerpt'), seoTitle: val('seoTitle') || val('title'), metaDesc: val('metaDesc'), canonical: val('canonical') });
        logCmsAudit('PUBLISH', `/journal/${slug}`, `Created journal article "${val('title')}"`);
      }
      showToast('Journal article saved.');
    } else if (type === 'seoPage') {
      if (!isSafeHttpsUrl(val('canonical'))) return showErr('Canonical URL must be a valid https:// URL.');
      const pg = state.seoPages[id];
      Object.assign(pg, { title: val('title'), desc: val('desc'), canonical: val('canonical'), robots: val('robots') });
      logCmsAudit('UPDATE', pg.route, `Updated SEO title (${pg.title.length}ch), meta & canonical`);
      showToast(`SEO updated for ${pg.route}.`);
    } else if (type === 'service') {
      const sv = state.services.find((x) => x.id === id);
      Object.assign(sv, { name: val('name'), desc: val('desc'), items: val('items') });
      logCmsAudit('UPDATE', sv.id, `Updated service "${sv.name}"`);
      showToast(`Service "${sv.name}" updated.`);
    }

    cmsDialog.close();
    renderCurrent();
  });

  document.getElementById('cmsCancelBtn').addEventListener('click', () => cmsDialog.close());

  // ==================== NAVIGATION, EVENTS & THEME ====================
  const LABELS = {
    overview: 'Overview & Analytics', projects: 'Portfolio Projects', journal: 'Field Journal',
    services: 'Services & Estimator', inquiries: 'Client Inquiries', seo: 'SEO, GEO & Indexing',
    settings: 'Site Settings & Security'
  };

  function bindInput(id, fn) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', (e) => {
      const pos = e.target.selectionStart;
      fn(e.target.value);
      const next = document.getElementById(id);
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }

  function renderCurrent() {
    updateCounts();
    const map = { overview: renderOverview, projects: renderProjects, journal: renderJournal, services: renderServices, inquiries: renderInquiries, seo: renderSEO, settings: renderSettings };
    (map[state.view] || renderOverview)();
  }

  function switchView(v) {
    state.view = v;
    document.querySelectorAll('.view-panel').forEach((p) => p.classList.toggle('active', p.id === `view-${v}`));
    document.querySelectorAll('.nav-item[data-view]').forEach((b) => {
      if (b.dataset.view === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    document.getElementById('breadcrumbActive').textContent = LABELS[v] || v;
    closeDrawer();
    renderCurrent();
    window.scrollTo({ top: 0 });
  }

  const sidebar = document.getElementById('sidebar'), backdrop = document.getElementById('sidebarBackdrop'), menuBtn = document.getElementById('menuBtn');
  function closeDrawer() { sidebar.classList.remove('open'); backdrop.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
  menuBtn.addEventListener('click', () => { const o = !sidebar.classList.contains('open'); sidebar.classList.toggle('open', o); backdrop.classList.toggle('open', o); menuBtn.setAttribute('aria-expanded', String(o)); });
  backdrop.addEventListener('click', closeDrawer);

  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-view]');
    if (nav) { e.preventDefault(); switchView(nav.dataset.view); return; }
    const open = e.target.closest('[data-open]');
    if (open) { openModal(open.dataset.open); return; }
    const ep = e.target.closest('[data-edit-proj]');
    if (ep) { openModal('project', ep.dataset.editProj); return; }
    const tp = e.target.closest('[data-toggle-proj]');
    if (tp) {
      const p = state.projects.find((x) => x.id === tp.dataset.toggleProj);
      p.status = p.status === 'Published' ? 'Draft' : 'Published';
      logCmsAudit(p.status === 'Published' ? 'PUBLISH' : 'UNPUBLISH', `/projects/${p.slug}`, `Marked "${p.title}" as ${p.status}`);
      showToast(`"${p.title}" is now ${p.status}.`);
      renderProjects();
      return;
    }
    const ej = e.target.closest('[data-edit-journal]');
    if (ej) { openModal('journal', ej.dataset.editJournal); return; }
    const es = e.target.closest('[data-edit-service]');
    if (es) { openModal('service', es.dataset.editService); return; }
    const eseo = e.target.closest('[data-edit-seo]');
    if (eseo) { openModal('seoPage', Number(eseo.dataset.editSeo)); return; }
    const st = e.target.closest('[data-seo-tab]');
    if (st) { state.seoTab = st.dataset.seoTab; renderSEO(); return; }
    const sett = e.target.closest('[data-set-tab]');
    if (sett) { state.settingsTab = sett.dataset.setTab; renderSettings(); return; }
  });

  document.addEventListener('change', (e) => {
    const iq = e.target.closest('[data-inq-status]');
    if (!iq) return;
    const lead = state.inquiries.find((x) => x.id === iq.dataset.inqStatus);
    lead.status = iq.value;
    logCmsAudit('UPDATE', lead.id, `Updated lead "${lead.name}" status → ${lead.status}`);
    showToast(`${lead.name} marked as "${lead.status}".`);
    updateCounts();
  });

  document.getElementById('revalidateBtn').addEventListener('click', () => {
    logCmsAudit('REVALIDATE', 'ISR Cache', 'Revalidated public Next.js routes (/, /projects, /journal, /estimate)');
    showToast('Public ISR cache revalidated across all routes.');
  });

  // Two-state Dark Mode Toggle (Modern Web Guidance)
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const STORAGE_KEY = 'sddl-color-scheme';
  const sys = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const cur = () => { try { const v = localStorage.getItem(STORAGE_KEY); if (v === 'light' || v === 'dark') return v; } catch {} return sys(); };
  document.getElementById('themeToggle').addEventListener('click', () => {
    const target = cur() === 'dark' ? 'light' : 'dark';
    if (target === sys()) { try { localStorage.removeItem(STORAGE_KEY); } catch {} metaScheme.content = 'light dark'; }
    else { try { localStorage.setItem(STORAGE_KEY, target); } catch {} metaScheme.content = target; }
  });
  window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) metaScheme.content = e.newValue ?? 'light dark'; });

  // Light-dismiss dialog fallback
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, d) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    let pressed = false;
    cmsDialog.addEventListener('pointerdown', (e) => { pressed = outside(e, cmsDialog); });
    cmsDialog.addEventListener('pointerup', (e) => { if (pressed && outside(e, cmsDialog)) cmsDialog.close(); });
  }
  cmsDialog.addEventListener('close', () => { cmsDialog.returnValue = ''; });

  renderCurrent();
})();
