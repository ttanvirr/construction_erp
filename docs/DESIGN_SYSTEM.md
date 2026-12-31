# Sahil Design & Development Limited (SDDL) — Design System & Visual Direction

## 1. Core Creative Thesis: Architectural Restraint & Tactile Contrast

**Sahil Design & Development Limited (SDDL)** is a full-spectrum Bangladesh architectural design and construction firm. Inspired by world-class studio websites (Snøhetta, Olson Kundig, Foster + Partners) and anchored in SDDL's signature deep forest emerald and warm alabaster surfaces, the interface lets **oversized editorial typography, architectural photography, and silky scroll transitions** carry the presence—with zero decorative clutter.

### Strict Anti-AI-Slop Mandate
Every screen—public site, CMS, and ERP—MUST avoid generic AI-generated template tells:
- **NEVER** use numbered uppercase monospace kickers (`01 · DRAWING TO EXECUTION`, `02 · BUILT PORTFOLIO`, `A — 100`). Let clean editorial headings speak directly.
- **NEVER** float fake telemetry cards or datum overlays (`SITE DATUM · EL +28.4M`) on top of architectural photography.
- **NEVER** use animated golden gradients, diagonal sheen sweeps, pulsing floating WhatsApp/Call pills, or scrolling ticker marquees.
- **NEVER** use purple/indigo/cyan glowing gradients, neon glassmorphism blobs, emoji icons (`🚀`, `✨`, `🏗️`), or cliché AI copy.
- **NEVER** use cramped centered containers with huge empty side margins on wide displays — keep **narrow architectural outer margins** (`clamp(16px, 2.8vw, 44px)`) so photography and large typography breathe cleanly edge-to-edge.

---

## 2. Color Tokens (WCAG AA+ Verified ≥ 4.5:1)

Extracted and refined directly from SDDL's dark/light palette (`#0A1F1B`, `#05120F`, `#F7F5EF`, `#FFFFFF`), completely stripped of golden gradients:

### Public Site Section Tones (Scroll-Interpolated Canvas)
| Section Surface | Hex | Paired Ink | Paired Muted Ink | Hairline Border |
| --- | --- | --- | --- | --- |
| **Deep Forest** (Hero) | `#0A1F1B` | `#F7F5EF` | `#A5B5AE` | `rgba(247, 245, 239, 0.14)` |
| **Near-Black Emerald** (Elevation, Contact/Footer) | `#05120F` | `#F7F5EF` | `#96A8A0` | `rgba(247, 245, 239, 0.12)` |
| **Warm Alabaster** (Portfolio, Journal) | `#F7F5EF` | `#0A1F1B` | `#53625C` | `rgba(10, 31, 27, 0.13)` |
| **Pure Gallery White** (Disciplines, Cost Estimator) | `#FFFFFF` | `#0A1F1B` | `#53625C` | `rgba(10, 31, 27, 0.11)` |

### ERP Dashboard Tokens (Light & Dark Modes)
| Token | Light Mode | Dark Mode | Role |
| --- | --- | --- | --- |
| `--bg-canvas` | `#F7F5EF` | `#05120F` | Page ground |
| `--bg-surface` | `#FFFFFF` | `#0A1F1B` | Ledger cards, tables, panels |
| `--bg-subtle` | `#EEEBE2` | `#102924` | Table headers, hover wells |
| `--ink-primary` | `#0A1F1B` | `#F7F5EF` | Primary text (≥ 14:1 contrast) |
| `--ink-secondary` | `#3D4E48` | `#B7C6C0` | Secondary copy (≥ 7:1 contrast) |
| `--ink-muted` | `#5B6B65` | `#8EA199` | Table labels, metadata (≥ 4.8:1) |
| `--border-hairline` | `#DDD8CC` | `#1C3630` | Crisp 1px structural borders |
| `--accent` | `#15473C` | `#5CC0A5` | Primary clean architectural emerald action |
| `--positive` | `#176B47` | `#52C493` | Cash received, profit, paid |
| `--negative` | `#B4342B` | `#E86F66` | Outflows, unpaid absences, blocked actions |
| `--warning` | `#8F5A12` | `#E2AD58` | Advances, low stock alerts |

---

## 3. Typography System

- **Display / Editorial Headlines:** `Bricolage Grotesque` (weights `500, 600, 700`, tight `-0.035em` tracking, massive confident scale: Hero `clamp(46px, 7.6vw, 118px)`, Section `clamp(36px, 5.4vw, 82px)`).
- **Body / UI:** `Manrope` (weights `400, 500, 600, 700`, crisp legibility across editorial paragraphs and dense ERP tables).
- **Tabular Figures (ERP & Financial Numbers Only):** `IBM Plex Mono` (`font-variant-numeric: tabular-nums`) reserved strictly for BDT amounts, invoice codes, and ledger columns — NEVER for decorative eyebrows or fake code stamps on the public site.

---

## 4. Dual-Mode Motion & Interaction Guidelines

### Mode A: Public Website (`/`, `/projects`, `/journal`, `/estimate`, `/contact`)
- **Butter-Smooth Scrolling:** Smooth inertia wheel damping (`current += (target - current) * 0.095`) that respects native scrollbar drag, keyboard navigation, touch momentum, open `<dialog>` modals, and completely disables under `prefers-reduced-motion: reduce`.
- **Continuous Scroll-Driven Background Color Transitions:** As the user scrolls from dark (`#0A1F1B` / `#05120F`) into light (`#F7F5EF` / `#FFFFFF`) sections and back, global `--page-bg`, `--page-ink`, `--page-muted`, and `--page-border` smoothly RGB-interpolate using `smoothstep` across the section transition zone — zero hard horizontal cuts.
- **Big Typography & Masked Line Reveals:** Oversized headlines enter cleanly through masked clip containers (`translateY(105%) → 0`) plus a kinetic horizontal scroll-linked typographic statement band.
- **Image & Card Parallax:** Project photographs travel smoothly inside overflow-clipped containers (`translate3d`), paired with staggered dual-column card parallax offsets and clean `1.04x` hover zoom.
- **Interactive Buttons (Public Site):** Architectural curtain-wipe fill (`scaleY(0) → scaleY(1)` bottom-to-top) paired with clipped rolling text (`translateY(-100%)`) and directional arrow glide (`translateX(4px)`). Pure GPU `transform`, zero golden gradients or glow shadows, degrading cleanly to crisp instant hover under `prefers-reduced-motion: reduce`.
- **Interactive Drawing-to-Structure Reveal:** Clean full-width architectural comparison slider (CAD elevation ↔ completed building) without decorative clutter.
- **Modern SEO Footer & Studio Chat:** Multi-column crawlable link architecture (Practice, Services, Regions & Portals, Social Channels + legal/sitemap links), an understated full-width architectural business wordmark (`Sahil Design & Development` at subtle low contrast), and a non-pulsing discreet Studio Chat trigger opening a native non-modal `<dialog popover="auto">` panel with quick prompts and WhatsApp/call handoff.

### Mode B: ERP Dashboards (`/erp/*`) & CMS (`/cms/*`)
- **Ultra-Lightweight Speed First:** Zero scroll parallax, zero inertia scrolling, zero entrance animations. Instant ≤ 110ms hover/focus transitions, tabular BDT alignment, `Ctrl+K` quick jump, light/dark toggle, and clean A4 Money Receipt print CSS.
