# WellBee Visual & UI Style Guide

_Single source of truth for how WellBee looks and feels across every tab. All values map directly to [src/styles/tokens.css](../src/styles/tokens.css) and [src/styles/components.css](../src/styles/components.css)._

---

## 1. Core Aesthetic ("Mix" Black-Border Theme)
- **Warm, calm surfaces** (`rgba(255, 255, 255, 0.86)`) floating over the soft peach-to-blush background gradient (`#ffd9a8` → `#ffc3d6` → `#fbeff3`).
- **Crisp `2px` ink outlines** (`--border: 2px solid #0b0a0f`) on outer cards and interactive controls.
- **No boxy nesting**: Never put `2px`-bordered boxes around text rows inside a card. Inside a card, separate items with **hairline dividers** (`1.5px`) or whitespace.
- **Ink-first text**: Body text, labels, timestamps, and subtitles always use `--color-ink` (`#1a1620`) or `--color-ink-muted` (`#4e485f`) — **never** purple/pink accent text for labels or timestamps. `--color-accent` is reserved for progress rings, active chart/status dots, and theme swatches.

---

## 2. Typography & Sizing
- **Font family**: `--font-sans` (`system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`). Dream Diary & Journal paper use `--font-hand` (`Caveat`).
- **Type scale** (scales cleanly with `--text-scale` `1 / 1.15 / 1.3 / 1.5`):
  - **Page title**: `30px` phone (`--text-title`) · `34px` desktop (`--text-title-desktop`), `700–800` weight.
  - **Hero stat**: `24px` phone (`--text-stat`) · `44px` desktop (`--text-stat-desktop`).
  - **Card title & body**: `14px` (`--text-body`), card titles `700` weight.
  - **Buttons, chips & rows**: `13px` (`--text-chip`), `600` weight.
  - **Eyebrows, captions, muted hints**: `12px` (`--text-eyebrow`), `--color-ink-muted`.

---

## 3. Colors & Themes
- **Ink**: `#1a1620` (`--color-ink`) · **Muted ink**: `#4e485f` (`--color-ink-muted`)
- **Control & card border**: `#0b0a0f` (`--color-border`) · **Solid black fill**: `#151218` (`--color-black`)
- **Tints**: `--color-chip-tint` (`#fff0e6` warm cream, default button fill), `--color-soft-pink` (`#ffd3e3`, `+ Add` buttons), `--color-chip-food` (`#ffe6cf`), `--color-chip-sleep` (`#f3e3f8`)
- **Mono theme (`[data-theme="mono"]`)**: Pure grayscale/black-and-white; swatches & icons automatically desaturate.

---

## 4. Buttons, Chips, Segmented Controls & Ticks
Every interactive control has `min-height: 44px` (`--tap`), `2px` border (`--border`), and `14px` radius (`--radius-chip`):
- **Default Button (`.ui-btn`)**: Warm cream fill (`--color-chip-tint`), `#1a1620` ink, `600` weight, `10px 14px` padding. Pressing turns it solid black (`#151218`) with white text.
- **Primary Button (`.ui-btn--primary`)**: Solid black (`#151218`) fill, white text.
- **Add Button (`.ui-btn--add`)**: Soft pink (`#ffd3e3`) fill, `#1a1620` ink.
- **Light Button (`.ui-btn--light`)**: Pure white (`#ffffff`) fill (used for secondary actions / shelf pills).
- **Block Button (`.ui-btn--block`)**: Full width, `52px` tall (`--btn-block-h`).
- **Chips (`.ui-chip`)**: Multi-select pills (`14px` radius, `8px 14px` padding). Active state = solid black (`#151218`) with white text.
- **Segmented Control (`.seg`)**: Single-select equal-width track (`44px` tall, `14px` radius); active segment = solid black (`#151218`) with white text.
- **Round Ticks (`.ui-check`)**: `44px` tap target with a circular icon box; checked = solid black (`#151218`) with white check.
- **Icons**: Lucide SVG icons (`20px` standard `--icon`, `16px` small `--icon-sm`), `2px` stroke (`--stroke-icon`), optically centered via flex/grid.

---

## 5. Cards, Lists & Spacing Tokens
Never hardcode pixel spacing — use tokens from `src/styles/tokens.css` (enforced by `npm run check:spacing`):
- **Spacing scale**: `4px` (`--space-1`), `6px` (`--space-2`), `8px` (`--space-3`), `10px` (`--space-4`), `14px` (`--space-5`), `18px` (`--space-6`), `22px` (`--space-7`), `24px` (`--space-8`).
- **Cards (`.ui-card`)**: `22px` radius (`--radius-card`), `14px` inner padding (`--card-pad`), `2px` border, soft rose shadow (`--shadow-card`).
- **Card gaps**: `10px` (`--gap-stack`) between cards on both phone and desktop masonry.
- **Page margins**: `18px` (`--page-x`) on phone, `24px` (`--page-pad-desktop`) on desktop.
- **Inside cards**: Use `.ui-stack` (`gap: var(--gap-inner)`) and `1.5px` hairline dividers (`border-top: var(--hairline-w) solid ...`) between list rows — never nested `2px` bordered boxes around text.
