# Ezyo Design System
> Mobile-first design system for a hyperlocal commerce app. Built for simplicity, speed, and trust.

---

## 1. Brand Identity

| Property | Value |
|---|---|
| Product | Ezyo |
| Font Family | Plus Jakarta Sans |
| Primary Color | #19E085 |
| Secondary Color | #06054B |
| Design Grid | 8px base unit |
| Base Screen Width | 390px (iPhone 14) |
| Design Philosophy | WhatsApp-level simplicity, under 30s ordering |

---

## 2. Color Tokens

### 2.1 Primary — Green `#19E085`
Fresh, action-forward. Used for CTAs, interactive states, active indicators.

| Token | Hex | Usage |
|---|---|---|
| `color.primary.50` | `#E8FDF3` | Backgrounds, chips, subtle fills |
| `color.primary.100` | `#C3F9E0` | Hover states, tag backgrounds |
| `color.primary.200` | `#90F3C6` | Tinted surfaces |
| `color.primary.300` | `#56EBA9` | Decorative accents |
| `color.primary.400` | `#2EE494` | Secondary buttons hover |
| `color.primary.500` | `#19E085` | **Brand primary — CTAs, active icons** |
| `color.primary.600` | `#12C470` | Button pressed state |
| `color.primary.700` | `#0DA058` | Dark mode primary |
| `color.primary.800` | `#087A43` | Text on light green bg |
| `color.primary.900` | `#044D29` | Deep accent |

### 2.2 Secondary — Navy `#06054B`
Deep, trustworthy. Used for headings, body text, navigation, brand wordmark.

| Token | Hex | Usage |
|---|---|---|
| `color.secondary.50` | `#EBEBF5` | Page backgrounds |
| `color.secondary.100` | `#C4C3E3` | Dividers, borders |
| `color.secondary.200` | `#9D9BD0` | Placeholder text, disabled |
| `color.secondary.300` | `#6B6AAF` | Secondary text |
| `color.secondary.400` | `#3C3A8D` | Subheadings |
| `color.secondary.500` | `#19186B` | Body text |
| `color.secondary.600` | `#0E0D5A` | Headings |
| `color.secondary.700` | `#06054B` | **Brand secondary — primary text, icons** |
| `color.secondary.800` | `#040339` | Dark surfaces |
| `color.secondary.900` | `#020228` | Deepest navy |

### 2.3 Neutral — Gray
Used for backgrounds, dividers, cards, borders.

| Token | Hex | Usage |
|---|---|---|
| `color.neutral.0` | `#FFFFFF` | Card/surface backgrounds |
| `color.neutral.50` | `#F8F8F8` | App background |
| `color.neutral.100` | `#F0F0F0` | Subtle dividers |
| `color.neutral.200` | `#E4E4E4` | Borders, input strokes |
| `color.neutral.300` | `#C9C9C9` | Disabled borders |
| `color.neutral.400` | `#A0A0A0` | Placeholder text |
| `color.neutral.500` | `#737373` | Secondary text |
| `color.neutral.600` | `#525252` | Body text |
| `color.neutral.700` | `#3D3D3D` | Strong body text |
| `color.neutral.800` | `#262626` | Headings |
| `color.neutral.900` | `#111111` | Maximum contrast text |

### 2.4 Semantic Colors

| Token | Hex | Usage |
|---|---|---|
| `color.success.light` | `#E8FDF3` | Success background |
| `color.success.base` | `#19E085` | Success state (same as primary) |
| `color.success.dark` | `#0DA058` | Success text on light bg |
| `color.error.light` | `#FFF0EE` | Error background |
| `color.error.base` | `#F04438` | Destructive actions, errors |
| `color.error.dark` | `#B42318` | Error text |
| `color.warning.light` | `#FFFAEB` | Warning background |
| `color.warning.base` | `#F79009` | Out of stock, caution |
| `color.warning.dark` | `#B54708` | Warning text |
| `color.info.light` | `#EFF8FF` | Info background |
| `color.info.base` | `#2E90FA` | Info states |

### 2.5 Background & Surface Tokens

Surfaces are derived from the **secondary navy `#06054B`** — not generic grays. This gives Ezyo a distinctive, premium feel.

#### App Background
| Token | Hex | Usage |
|---|---|---|
| `color.bg.app` | `#06054B` | Global app background (deep navy) |
| `color.bg.app.alt` | `#0A0960` | Alternate sections / tab backgrounds |

#### Surface Layers (Cards, Sheets, Modals)
Surfaces are white with low opacity on the navy background — this creates a frosted/layered depth without being generic white.

| Token | Value | Resolved color | Usage |
|---|---|---|---|
| `color.bg.surface.1` | `rgba(255,255,255,0.06)` | ≈ `#111066` | Default cards, list items |
| `color.bg.surface.2` | `rgba(255,255,255,0.10)` | ≈ `#181673` | Elevated cards, input fields |
| `color.bg.surface.3` | `rgba(255,255,255,0.16)` | ≈ `#232180` | Hover / pressed surface |
| `color.bg.surface.solid` | `#0E0D6B` | — | Bottom sheets, modals (opaque) |

#### Borders on Surfaces
| Token | Value | Usage |
|---|---|---|
| `color.border.surface` | `rgba(255,255,255,0.10)` | Default card border |
| `color.border.surface.strong` | `rgba(255,255,255,0.18)` | Focused input border |
| `color.border.primary` | `rgba(25,224,133,0.50)` | Primary-tinted borders |

#### Overlays & Special
| Token | Value | Usage |
|---|---|---|
| `color.bg.overlay` | `rgba(6,5,75,0.75)` | Modal scrims |
| `color.bg.disabled` | `rgba(255,255,255,0.04)` | Disabled inputs/buttons |
| `color.bg.highlight` | `rgba(25,224,133,0.08)` | Subtle green tint — active rows, selections |

> **Figma tip:** Set document canvas color to `#06054B`. All component backgrounds use `color.bg.surface.1` / `.2` with a 1px `color.border.surface` stroke. This creates depth without pure grays.

---

## 3. Typography Tokens

**Font Family:** `Plus Jakarta Sans`
**Weights used:** 400 (Regular), 500 (Medium), 600 (SemiBold), 700 (Bold)

### 3.1 Type Scale

| Token | Size | Line Height | Weight | Usage |
|---|---|---|---|---|
| `text.display` | 32px | 40px | 700 Bold | App name, hero screens |
| `text.heading.xl` | 24px | 32px | 700 Bold | Page titles |
| `text.heading.lg` | 20px | 28px | 600 SemiBold | Section headings |
| `text.heading.md` | 18px | 26px | 600 SemiBold | Card titles, shop names |
| `text.heading.sm` | 16px | 24px | 600 SemiBold | Item names, labels |
| `text.body.lg` | 16px | 24px | 400 Regular | Primary body text |
| `text.body.md` | 14px | 22px | 400 Regular | Secondary body, descriptions |
| `text.body.sm` | 13px | 20px | 400 Regular | Captions, hints |
| `text.label.lg` | 14px | 20px | 500 Medium | Button text, tags |
| `text.label.md` | 13px | 18px | 500 Medium | Input labels, small buttons |
| `text.label.sm` | 12px | 16px | 500 Medium | Badges, chips, timestamps |
| `text.overline` | 11px | 16px | 600 SemiBold | Category labels (uppercase) |

### 3.2 Type Color Tokens

On the navy dark background:

| Token | Value | Usage |
|---|---|---|
| `text.primary` | `#FFFFFF` | Main readable text |
| `text.secondary` | `rgba(255,255,255,0.65)` | Supporting text, descriptions |
| `text.tertiary` | `rgba(255,255,255,0.40)` | Placeholders, timestamps, hints |
| `text.on.primary` | `#06054B` | Text on green (#19E085) bg |
| `text.link` | `#19E085` | Actionable text |
| `text.disabled` | `rgba(255,255,255,0.25)` | Disabled state text |
| `text.error` | `#F04438` | Validation errors |
| `text.success` | `#19E085` | Confirmation, success |
| `text.warning` | `#F79009` | Caution states |

---

## 4. Spacing Tokens

Based on **8px grid**. All spacing values are multiples of 4px.

| Token | Value | Usage |
|---|---|---|
| `space.1` | 4px | Micro gaps (icon to label) |
| `space.2` | 8px | Tight inner padding |
| `space.3` | 12px | Small component padding |
| `space.4` | 16px | Standard padding, list gaps |
| `space.5` | 20px | Card internal padding |
| `space.6` | 24px | Section gaps |
| `space.8` | 32px | Large section separation |
| `space.10` | 40px | Hero spacing |
| `space.12` | 48px | Screen-level vertical rhythm |
| `space.16` | 64px | Bottom nav clearance |

### Page Layout

| Token | Value |
|---|---|
| `layout.screen.width` | 390px |
| `layout.page.padding.horizontal` | 16px |
| `layout.page.padding.top` | 16px |
| `layout.bottomnav.height` | 64px |
| `layout.topbar.height` | 56px |
| `layout.safe.bottom` | 34px (iPhone home indicator) |

---

## 5. Border Radius Tokens

| Token | Value | Usage |
|---|---|---|
| `radius.none` | 0px | Full-width elements, dividers |
| `radius.xs` | 4px | Micro elements, tooltips |
| `radius.sm` | 8px | Tags, badges, chips |
| `radius.md` | 12px | Inputs, small cards |
| `radius.button` | 16px | **All buttons** — square-rounded, not pill |
| `radius.lg` | 16px | Cards, standard containers |
| `radius.xl` | 20px | Large cards, featured sections |
| `radius.2xl` | 28px | Bottom sheets, modals |
| `radius.full` | 9999px | Status pills, avatar circles, search bar |

> **Button radius rule:** All buttons use `radius.button` (16px) — square-rounded feel, not full pill. Only search bars and status badges use `radius.full`.

---

## 6. Shadow / Elevation Tokens

| Token | Value | Usage |
|---|---|---|
| `shadow.none` | — | Flat elements |
| `shadow.sm` | `0 1px 3px rgba(6,5,75,0.08)` | Subtle card lift |
| `shadow.md` | `0 4px 12px rgba(6,5,75,0.10)` | Cards, dropdowns |
| `shadow.lg` | `0 8px 24px rgba(6,5,75,0.12)` | Bottom sheets, sticky bars |
| `shadow.xl` | `0 16px 40px rgba(6,5,75,0.16)` | Modals, overlays |

---

## 7. Icon Tokens

| Token | Value | Usage |
|---|---|---|
| `icon.size.sm` | 16px | Inline icons, badges |
| `icon.size.md` | 20px | List item icons |
| `icon.size.lg` | 24px | Navigation icons |
| `icon.size.xl` | 32px | Feature icons |
| `icon.color.default` | `color.secondary.700` | Default icon color |
| `icon.color.muted` | `color.neutral.400` | Inactive nav icons |
| `icon.color.primary` | `color.primary.500` | Active/highlighted icons |
| `icon.color.inverse` | `#FFFFFF` | Icons on dark bg |

---

## 8. Component Specifications

### 8.1 Button

All buttons use `radius.button` (16px) — square-rounded, not pill.

---

#### Button Sizes

| Size token | Height | Padding H | Text style | Icon size | Usage |
|---|---|---|---|---|---|
| `btn.size.xl` | 56px | 28px | `text.label.lg` 16px SemiBold | 20px | Full-width primary CTAs |
| `btn.size.lg` | 52px | 24px | `text.label.lg` 14px SemiBold | 20px | Standard buttons |
| `btn.size.md` | 44px | 20px | `text.label.md` 13px Medium | 18px | Inline / secondary actions |
| `btn.size.sm` | 36px | 16px | `text.label.sm` 12px Medium | 16px | Compact / card buttons |
| `btn.size.xs` | 28px | 12px | `text.label.sm` 11px Medium | 14px | Table rows, dense UIs |

All sizes: `radius.button` (16px), icon-to-label gap `space.2` (8px).

---

#### Variant 1 — Primary Green (Solid)

> Main CTA — "Order Now", "Add to Cart", "Confirm"

| State | Background | Border | Text | Shadow |
|---|---|---|---|---|
| Default | `#19E085` | none | `#06054B` Bold | `0 4px 12px rgba(25,224,133,0.30)` |
| Pressed | `#12C470` | none | `#06054B` | shadow removed |
| Focused | `#19E085` | 2px offset ring `#19E085` 40% | `#06054B` | — |
| Disabled | `rgba(25,224,133,0.20)` | none | `rgba(6,5,75,0.35)` | none |
| Loading | `#19E085` + spinner overlay | none | hidden | — |

---

#### Variant 2 — Primary Green Gradient + Glass (iOS-style)

> Hero CTA only — Splash screen, Order Placed, onboarding. Maximum visual impact.

| Property | Value |
|---|---|
| Background gradient | `135°` from `#19E085` → `#5DFFC0` |
| Glass highlight layer | `linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0.00) 55%)` — full-width overlay on top half |
| Border | `1px solid rgba(255,255,255,0.45)` — glass rim |
| Inner highlight (inset) | `inset 0 1px 0 rgba(255,255,255,0.60)` — top edge sparkle |
| Drop shadow | `0 8px 24px rgba(25,224,133,0.45)` — green glow |
| Text | `#06054B` — 700 Bold |
| Text shadow | `0 1px 0 rgba(255,255,255,0.30)` — subtle lift |
| Border radius | `radius.button` (16px) |
| Height | `btn.size.xl` (56px) |

| State | Change |
|---|---|
| Pressed | Scale `0.97` + reduce glow opacity to 25% |
| Disabled | Gradient opacity 30%, no glow, no glass |

> **Figma build:** Stack 3 fills on the button shape — (1) gradient fill, (2) white linear gradient overlay set to 35% opacity, (3) 1px inside stroke white 45%. Add outer shadow for the glow.

---

#### Variant 3 — Primary Navy (Solid)

> Strong secondary CTA — "View Orders", "Go Back", "Skip"

| State | Background | Border | Text | Shadow |
|---|---|---|---|---|
| Default | `#06054B` | none | `#FFFFFF` SemiBold | `0 4px 12px rgba(6,5,75,0.40)` |
| Pressed | `#040339` | none | `#FFFFFF` | shadow reduced |
| Focused | `#06054B` | 2px offset ring `#FFFFFF` 50% | `#FFFFFF` | — |
| Disabled | `rgba(6,5,75,0.25)` | none | `rgba(255,255,255,0.35)` | none |
| Loading | `#06054B` + white spinner | none | hidden | — |

---

#### Variant 4 — Secondary (Navy Tinted Surface)

> Softer paired action below a primary button — "Save for later", "Maybe later"

| State | Background | Border | Text |
|---|---|---|---|
| Default | `rgba(255,255,255,0.10)` | `1px rgba(255,255,255,0.18)` | `#FFFFFF` Medium |
| Pressed | `rgba(255,255,255,0.18)` | `1px rgba(255,255,255,0.28)` | `#FFFFFF` |
| Focused | `rgba(255,255,255,0.10)` | `2px rgba(255,255,255,0.50)` | `#FFFFFF` |
| Disabled | `rgba(255,255,255,0.04)` | `1px rgba(255,255,255,0.08)` | `rgba(255,255,255,0.25)` |

---

#### Variant 5 — Tertiary (Ghost / Text)

> Lowest-priority action — "Cancel", "Learn more", "View all"

| State | Background | Border | Text |
|---|---|---|---|
| Default | Transparent | none | `#19E085` Medium |
| Underline variant | Transparent | none | `#19E085` + underline |
| Pressed | `rgba(25,224,133,0.08)` | none | `#19E085` |
| Disabled | Transparent | none | `rgba(255,255,255,0.25)` |

---

#### Variant 6 — Destructive

> Delete, remove item, cancel order

| State | Background | Border | Text |
|---|---|---|---|
| Default | `rgba(240,68,56,0.15)` | `1px rgba(240,68,56,0.40)` | `#F04438` SemiBold |
| Pressed | `rgba(240,68,56,0.25)` | `1px rgba(240,68,56,0.60)` | `#F04438` |
| Disabled | `rgba(240,68,56,0.06)` | `1px rgba(240,68,56,0.12)` | `rgba(240,68,56,0.35)` |

---

#### Icon Positions (all variants)

All icon buttons follow: icon `space.2` (8px) gap from label text.

| Configuration | Layout | Notes |
|---|---|---|
| **Text only** | `[ Label ]` | Default |
| **Icon leading** | `[ ← Icon · Label ]` | Back, add, location etc. |
| **Icon trailing** | `[ Label · Icon → ]` | Chevron, external link, download |
| **Icon both** | `[ ← Icon · Label · Icon → ]` | Filter button with trailing chevron |
| **Icon only** | `[ Icon ]` | Square shape, equal padding — use `radius.button` |

Icon-only button sizes:

| Size | Dimensions | Icon size |
|---|---|---|
| LG | 52×52px | 24px |
| MD | 44×44px | 20px |
| SM | 36×36px | 18px |
| XS | 28×28px | 16px |

---

#### Loading State (all variants)

| Property | Value |
|---|---|
| Spinner | 20px circle, stroke 2px, color matches text color |
| Position | Centered, replaces label (label hidden) |
| Button | Non-interactive, maintains dimensions |
| Opacity | Button at 80% during loading |

---

#### Full State Matrix Summary

| Variant | Default | Pressed | Focused | Disabled | Loading |
|---|---|---|---|---|---|
| Primary Green | ✅ | Darker green | Green ring | 20% opacity | Spinner |
| Gradient Glass | ✅ | Scale 97% | — | 30% opacity | Spinner |
| Primary Navy | ✅ | Darker navy | White ring | 25% opacity | Spinner |
| Secondary | ✅ | Brighter surface | White ring | 4% surface | Spinner |
| Tertiary | ✅ | Green tint bg | — | 25% opacity | Spinner |
| Destructive | ✅ | Deeper red | Red ring | 6% red bg | Spinner |

---

### 8.2 Input Field

| Property | Value |
|---|---|
| Height | 52px |
| Background | `color.bg.surface.2` (`rgba(255,255,255,0.10)`) |
| Border | `1.5px color.border.surface` |
| Border (focused) | `1.5px color.border.primary` (`rgba(25,224,133,0.50)`) |
| Border (error) | `1.5px color.error.base` |
| Border radius | `radius.md` (12px) |
| Padding H | 16px |
| Text style | `text.body.lg` |
| Text color | `#FFFFFF` |
| Placeholder color | `rgba(255,255,255,0.40)` |
| Label style | `text.label.md` — `rgba(255,255,255,0.70)` above field |
| Error text | `text.label.sm` + `color.error.base` below |

---

### 8.3 Search Bar

| Property | Value |
|---|---|
| Height | 48px |
| Background | `color.bg.surface.2` (`rgba(255,255,255,0.10)`) |
| Border | `1px color.border.surface` |
| Border radius | `radius.full` |
| Padding H | 16px |
| Leading icon | Search icon 20px `rgba(255,255,255,0.50)` |
| Placeholder | "Search shops or items…" |
| Placeholder color | `rgba(255,255,255,0.40)` |
| Text color | `#FFFFFF` |
| Text style | `text.body.md` |

---

### 8.4 Shop Card (Horizontal List Item)

Used on the Home screen to show nearby shops.

| Property | Value |
|---|---|
| Width | Full width (fills page padding) |
| Height | 80px |
| Background | `color.bg.surface.1` (`rgba(255,255,255,0.06)`) |
| Border | `1px color.border.surface` |
| Border radius | `radius.lg` (16px) |
| Shadow | none (border provides separation on dark bg) |
| Padding | 12px all |
| Thumbnail | 56×56px, `radius.md`, object-fit cover |
| Shop name | `text.heading.sm` — SemiBold |
| Category + distance | `text.body.sm` — `text.secondary` |
| Status badge | Pill — Open (primary.500 bg) / Closed (neutral.200 bg) |
| Chevron | 16px icon right-aligned |
| Gap between elements | 12px |

---

### 8.5 Shop Card (Grid / Featured)

Used for featured shops or category browse.

| Property | Value |
|---|---|
| Width | ~172px (2-col grid) |
| Height | 160px |
| Background | `color.bg.surface.2` (`rgba(255,255,255,0.10)`) |
| Border | `1px color.border.surface` |
| Border radius | `radius.lg` (16px) |
| Shadow | none |
| Image | Top 100px, full width, object-fit cover |
| Shop name | `text.heading.sm` — 12px bottom padding |
| Distance | `text.label.sm` + pin icon |
| Status badge | Overlaid top-right on image |

---

### 8.6 Item Card

Used inside a Shop's catalog.

| Property | Value |
|---|---|
| Width | Full width |
| Height | 88px |
| Layout | Horizontal: image left, details center, add button right |
| Image | 72×72px, `radius.md` |
| Item name | `text.heading.sm` |
| Description | `text.body.sm` — max 1 line, truncated |
| Price | `text.heading.sm` — `color.secondary.700` |
| Add button | 32×32px circle, `color.primary.500`, + icon |
| Quantity control | Minus · Count · Plus — replaces Add when qty > 0 |
| Divider | 1px `color.neutral.100` between items |

---

### 8.7 Chip

Used for category filters, tags, selections, and removable labels.

#### Chip Sizes

| Size | Height | Padding H | Text style | Icon size |
|---|---|---|---|---|
| LG | 38px | 16px | `text.label.md` 13px | 18px |
| MD | 32px | 12px | `text.label.sm` 12px | 16px |
| SM | 26px | 10px | 11px Medium | 14px |

All chips: `radius.sm` (8px) — slightly rounded rectangle, not full pill.  
Gap between chips in scroll row: `space.2` (8px).

---

#### Chip Variants × States

| Variant | Default bg | Default border | Default text | Active bg | Active border | Active text |
|---|---|---|---|---|---|---|
| **Filter** | `rgba(255,255,255,0.08)` | `1px rgba(255,255,255,0.14)` | `rgba(255,255,255,0.70)` | `#19E085` | none | `#06054B` Bold |
| **Tag** (read-only) | `rgba(25,224,133,0.12)` | `1px rgba(25,224,133,0.25)` | `#19E085` | — | — | — |
| **Input chip** (removable) | `rgba(255,255,255,0.10)` | `1px rgba(255,255,255,0.18)` | `#FFFFFF` | — | — | — |

Pressed state (all): background brightens by +6% opacity.  
Disabled state (all): 40% opacity, non-interactive.

---

#### Icon Configurations

| Configuration | Layout | Notes |
|---|---|---|
| **Text only** | `[ Label ]` | Default filter chip |
| **Leading icon** | `[ 🔍 · Label ]` | Category icon, emoji, or 16px icon |
| **Trailing icon** | `[ Label · ↓ ]` | Dropdown chevron, sort indicator |
| **Both icons** | `[ 🔍 · Label · ↓ ]` | Filter with chevron |
| **Removable** | `[ Label · ✕ ]` | Input chip — trailing X closes/removes |
| **Icon only** | `[ 🔍 ]` | Square chip, equal padding |

Icon-to-label gap: `space.1` (4px).  
Trailing X (remove) icon: 14px, `rgba(255,255,255,0.60)`, tappable area padded to 20×20px.

---

#### Chip Group Behavior

| Property | Value |
|---|---|
| Layout | Horizontal scroll, `HStack`, no wrap |
| Scroll indicator | Hidden |
| Left padding | `layout.page.padding.horizontal` (16px) |
| Right padding | 16px |
| Snap behavior | Free scroll (no snap) |
| Selection mode | Single select (filter) or multi-select (tags) |

---

### 8.8 Badge / Status Pill

| Variant | Background | Text color | Usage |
|---|---|---|---|
| Open | `color.primary.100` | `color.primary.700` | Shop is open |
| Closed | `color.neutral.200` | `color.neutral.500` | Shop is closed |
| New | `color.secondary.700` | `#FFFFFF` | Newly added shop |
| Free delivery | `color.primary.50` | `color.primary.700` | Delivery offer |
| Out of stock | `color.warning.light` | `color.warning.dark` | Item unavailable |

All badges: Height 22px · Padding H 8px · `text.label.sm` · `radius.full`

---

### 8.9 Bottom Navigation Bar

| Property | Value |
|---|---|
| Height | 64px + safe area |
| Background | `color.bg.surface.solid` (`#0E0D6B`) |
| Border top | `1px color.border.surface` |
| Shadow | none |
| Tabs | Home · Orders · Profile (3 tabs) |
| Icon size | 24px |
| Label | `text.label.sm` |
| Active color | `color.primary.500` (#19E085) |
| Inactive color | `rgba(255,255,255,0.40)` |
| Active indicator | Small green pill (32×3px) above icon |

---

### 8.10 Top App Bar

| Property | Value |
|---|---|
| Height | 56px |
| Background | `color.bg.app` (`#06054B`) or transparent |
| Title | `text.heading.lg` — centered or left |
| Leading | Back arrow or hamburger — 24px |
| Trailing | Cart icon with badge / filter icon |
| Cart badge | 18px circle, `color.primary.500`, `text.label.sm` white |

---

### 8.11 Bottom Sheet

| Property | Value |
|---|---|
| Background | `color.bg.surface.solid` (`#0E0D6B`) |
| Border top | `1px color.border.surface` |
| Border radius top | `radius.2xl` (28px) |
| Drag handle | 40×4px, `rgba(255,255,255,0.20)`, centered, 8px from top |
| Overlay scrim | `color.bg.overlay` |
| Padding | 24px |
| Shadow | `shadow.xl` |

---

### 8.12 Cart / Order Row

| Property | Value |
|---|---|
| Layout | Horizontal: name left, qty center, price right |
| Item name | `text.body.md` |
| Quantity | `text.label.md` — `text.secondary` |
| Price | `text.heading.sm` |
| Height | 44px per row |
| Divider | 1px `color.neutral.100` |

---

### 8.13 Empty State

| Property | Value |
|---|---|
| Illustration | Simple icon — 80×80px |
| Title | `text.heading.md` |
| Subtitle | `text.body.md` — `text.secondary` |
| CTA Button | Primary button |
| Layout | Centered, 40px vertical gap between elements |

---

### 8.14 Toast / Snackbar

| Property | Value |
|---|---|
| Position | Bottom, 16px above bottom nav |
| Background | `color.secondary.700` |
| Text | `text.label.lg` — white |
| Border radius | `radius.md` |
| Padding | 14px 16px |
| Max width | 358px |
| Duration | 2.5s auto dismiss |

---

### 8.15 Skeleton Loader

| Property | Value |
|---|---|
| Base color | `rgba(255,255,255,0.06)` |
| Shimmer color | `rgba(255,255,255,0.12)` |
| Border radius | Match the component it replaces |
| Animation | Shimmer sweep left to right |

---

## 9. Screen Inventory (MVP)

| Screen | Purpose | Key Components |
|---|---|---|
| **Splash / Onboarding** | Brand intro, location permission | Logo, Primary Button |
| **Home** | Nearby shops discovery | Search bar, Category chips, Shop cards (list) |
| **Shop Detail** | Item catalog for a shop | Top bar, Category chips, Item cards, Floating cart bar |
| **Cart / Order Review** | Review items before placing order | Cart rows, Price summary, Primary CTA |
| **Order Confirmation** | Order placed success | Illustration, Order ID, Status, CTA |
| **Orders** | Active + past orders list | Order cards with status badge |
| **Order Tracking** | Live status of current order | Status stepper, Shop details |
| **Profile** | Name, address, saved shops | List rows |

---

## 10. Figma File Structure

```
Ezyo Design System
│
├── 🎨 Foundations
│   ├── Colors (all tokens as styles)
│   ├── Typography (all text styles)
│   ├── Spacing (reference frame)
│   ├── Radius & Elevation
│   └── Icons
│
├── 🧩 Components
│   ├── Buttons (all variants + states)
│   ├── Inputs & Search
│   ├── Cards — Shop / Item
│   ├── Navigation — Top bar / Bottom nav
│   ├── Badges & Chips
│   ├── Bottom Sheet
│   ├── Toast
│   ├── Empty State
│   └── Skeleton Loaders
│
├── 📱 Screens
│   ├── Home
│   ├── Shop Detail
│   ├── Cart
│   ├── Order Confirmation
│   ├── Orders
│   └── Profile
│
└── 📐 Grid & Layout
    └── 390px base frame with 16px margins
```

---

## 11. Variable Token Naming Convention

All tokens follow: `category.variant.modifier`

Examples:
- `color.primary.500`
- `text.heading.lg`
- `space.4`
- `radius.lg`
- `shadow.md`
- `icon.size.lg`

In Figma: Create as **Local Variables** under Collections:
- `Colors`
- `Typography`
- `Spacing`
- `Radius`
- `Shadows`

---

*Design principle: Every decision must answer — "Does this help users order faster and easier?"*
