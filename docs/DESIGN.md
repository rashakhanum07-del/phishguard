# PhishGuard design system

Chosen with the ui-ux-pro-max skill data (rows: Government/Public Service, Government Portal / Civic Services,
VPN & Privacy Tool, Insurance Platform; font pairing "Corporate Trust"). Layout ideas ported from 21st.dev
components (pill badge, gradient text, glow-border card, dot-grid background, feature cards) into plain CSS —
no React, Tailwind or npm, per the project rules.

**Style:** Accessible & Ethical + Minimal. Vibrant but calm: one blue→cyan gradient, used sparingly.
**Avoid (skill anti-patterns):** ornate decoration, heavy motion, purple/pink "AI" gradients, low contrast.

## Colour palette

All text pairs checked against WCAG: every one is ≥ 4.5:1 (AA) in both themes. The bright cyan accent is
**decoration only** (glows, borders, icon tints) — it is 2.3:1 on the light background, so never use it for text.

| Token | Role | Light | Dark |
| --- | --- | --- | --- |
| `--bg` | Page background | `#F4F7FD` | `#0A1020` |
| `--card` | Cards | `#FFFFFF` | `#111A2E` |
| `--soft` | Soft panels, reason rows | `#EDF2FA` | `#18233B` |
| `--line` | Borders | `#D7E0EE` | `#26324A` |
| `--text` | Main text | `#0B1B3A` | `#E8EEF9` |
| `--muted` | Secondary text, Low risk | `#4A5874` | `#A3B1C9` |
| `--brand` | Buttons, links, logo | `#1D4ED8` | `#7FA8FF` |
| `--brand-ink` | Text on brand | `#FFFFFF` | `#0A1020` |
| `--accent-text` | Teal text, gradient end | `#0E7490` | `#5EE0F2` |
| `--accent` | Decorative cyan only | `#06B6D4` | `#22D3EE` |
| `--safe` / `--safe-bg` | Safe | `#15803D` / `#E9F7EF` | `#4ADE80` / `#0F2A1C` |
| `--warn` / `--warn-bg` | Suspicious | `#B45309` / `#FFF4E0` | `#FBBF24` / `#2E220A` |
| `--danger` / `--danger-bg` | Dangerous, report box | `#B91C1C` / `#FDECEC` | `#FB7185` / `#34131B` |
| `--mark` | Highlighted words | `#FDE68A` | `#6B5A10` |

Signature gradient: `linear-gradient(120deg, var(--brand), var(--accent-text))`.

## Typography

| Use | Font | Weight | Size |
| --- | --- | --- | --- |
| Headings, brand, score | Lexend (designed for readability) | 600–700 | 40 / 26 / 19 px |
| Body, buttons, labels | Source Sans 3 | 400 / 600 | 17 px, line-height 1.6 |

Both self-hosted variable WOFF2 files in `fonts/` (Lexend 39.7 KB, Source Sans 3 28.9 KB), SIL Open Font
License 1.1 (licences in `fonts/`), `font-display: swap`, system fonts as fallback. Nothing is loaded from
Google or any other site, so visitors' data stays private.

## Icons

Phosphor Icons (MIT), the skill's curated set: regular weight for UI, fill weight for verdicts. Inlined once as
an SVG sprite at the top of `index.html` (~6 KB, no extra requests) and used with `<svg><use href="#i-…"/></svg>`.
All icons sit beside visible text and are hidden from screen readers (`aria-hidden="true"`).

## Spacing, shape, motion

8 px spacing scale (8 / 12 / 16 / 24 / 32 / 48). Radius 12 px (controls) and 18 px (cards). One soft shadow.
Motion: only button press (scale .97) and colour transitions; nothing animates on its own; all off with
`prefers-reduced-motion`.
