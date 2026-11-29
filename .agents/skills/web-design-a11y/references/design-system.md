# 🎨 App3 Design System

A single source of truth for visual design tokens and component patterns.

---

## 🌈 Colour Palette

### Brand Colours
| Name | Hex | CSS Variable | Usage |
|------|-----|-------------|-------|
| Primary Green | `#1a7a4a` | `--clr-primary` | CTA buttons, logo, links |
| Primary Light | `#e8f5ee` | `--clr-primary-light` | Hover backgrounds, badges |
| Primary Dark | `#145c37` | `--clr-primary-dark` | Hover states on green buttons |
| Danger Red | `#ef4444` | `--clr-danger` | Errors, notification badge |
| Warning Amber | `#f59e0b` | `--clr-warning` | Pending states |

### Neutrals
| Name | Hex | Usage |
|------|-----|-------|
| Text Primary | `#1a1a2e` | Headings, body text |
| Text Secondary | `#4b5563` | Descriptions, labels |
| Text Muted | `#6c757d` | Placeholders, timestamps |
| Border | `#e5e7eb` | Card borders, dividers |
| Background | `#f8fafc` | Page background |
| Card White | `#ffffff` | Card surfaces |

### Semantic
| Name | Hex | Bootstrap Equiv | Usage |
|------|-----|-----------------|-------|
| Success | `#198754` | `success` | Approved states, check icons |
| Info | `#0dcaf0` | `info` | Info boxes, tips |
| Warning | `#ffc107` | `warning` | Pending badges |
| Danger | `#dc3545` | `danger` | Ban, error, reject |

---

## 📝 Typography

| Element | Size | Weight | Colour | Notes |
|---------|------|--------|--------|-------|
| H1 | `2rem` (32px) | `700` | `#1a1a2e` | Page titles |
| H2 | `1.5rem` (24px) | `700` | `#1a1a2e` | Section titles |
| H3 | `1.25rem` (20px) | `600` | `#1a1a2e` | Card titles |
| H4–H6 | Scaled down | `600` | `#1a1a2e` | Sub-sections |
| Body | `1rem` (16px) | `400` | `#4b5563` | Normal text |
| Small | `0.875rem` (14px) | `400` | `#6c757d` | Timestamps, hints |
| XSmall | `0.75rem` (12px) | `400` | `#6c757d` | Labels, badges |

**Rule:** Minimum body text size = **14px** (never smaller for content)

---

## 📐 Spacing Scale

Based on Bootstrap 5's `0.25rem` base (4px):

| Token | Value | Pixels | Bootstrap class |
|-------|-------|--------|-----------------|
| `space-1` | `0.25rem` | 4px | `m-1` / `p-1` |
| `space-2` | `0.5rem` | 8px | `m-2` / `p-2` |
| `space-3` | `1rem` | 16px | `m-3` / `p-3` |
| `space-4` | `1.5rem` | 24px | `m-4` / `p-4` |
| `space-5` | `3rem` | 48px | `m-5` / `p-5` |

**Card padding:** `p-4` (24px) on desktop, `p-3` (16px) on mobile

---

## 🔲 Border Radius

| Element | Radius | CSS |
|---------|--------|-----|
| Cards | `12px` | `border-radius: 12px` |
| Inputs | `8px` | `border-radius: 8px` |
| Buttons | `50px` | `border-radius: 50px` (pill shape) |
| Badges | `6px` | `border-radius: 6px` |
| Notification badge | `10px` | `border-radius: 10px` |
| Avatar | `50%` | `border-radius: 50%` |

---

## 🌑 Shadows

| Level | CSS | Usage |
|-------|-----|-------|
| Subtle | `0 1px 3px rgba(0,0,0,0.08)` | Cards resting |
| Soft | `0 4px 12px rgba(0,0,0,0.1)` | Cards hover, dropdowns |
| Medium | `0 8px 24px rgba(0,0,0,0.12)` | Modals, overlays |

---

## 🧩 Component Reference

### Buttons

```html
<!-- Primary action — always green pill -->
<button class="btn btn-success rounded-pill px-4 fw-semibold">
  <i class="bi bi-pencil-square me-2" aria-hidden="true"></i>
  Create Post
</button>

<!-- Secondary / outline -->
<button class="btn btn-outline-secondary rounded-pill px-4">
  Cancel
</button>

<!-- Danger -->
<button class="btn btn-danger btn-sm rounded-pill">
  <i class="bi bi-ban me-1" aria-hidden="true"></i>
  Ban
</button>

<!-- Icon-only (MUST have aria-label) -->
<button class="btn btn-sm btn-outline-secondary" aria-label="Delete notification">
  <i class="bi bi-trash" aria-hidden="true"></i>
</button>
```

### Cards

```html
<div class="card border-0 shadow-sm" style="border-radius: 12px;">
  <div class="card-body p-4">
    <!-- content -->
  </div>
</div>
```

### Flash Error Messages (Auth pages)

```html
<!-- ALWAYS inline inside the card — NEVER a floating toast -->
<% if (message) { %>
<div class="flash-msg flash-error" role="alert">
  <i class="bi bi-exclamation-circle me-2" aria-hidden="true"></i>
  <%= message %>
</div>
<% } %>
```

```css
/* style.css */
.flash-msg {
  padding: 0.75rem 1rem;
  border-radius: 8px;
  margin-bottom: 1rem;
  font-size: 0.9rem;
}
.flash-error {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
}
.flash-success {
  background: #f0fdf4;
  color: #166534;
  border: 1px solid #bbf7d0;
}
```

### Badges / Status Pills

```html
<!-- PENDING -->
<span class="badge" style="background:#fef3c7;color:#92400e;border:1px solid #fde68a;">
  ⏳ Pending
</span>

<!-- ACTIVE -->
<span class="badge bg-success bg-opacity-10 text-success border border-success">
  ✅ Active
</span>

<!-- REJECTED -->
<span class="badge bg-danger bg-opacity-10 text-danger border border-danger">
  ❌ Rejected
</span>
```

### Form Inputs

```html
<div class="mb-3">
  <label for="email" class="form-label fw-semibold">
    Email address <span class="text-danger" aria-hidden="true">*</span>
  </label>
  <input
    type="email"
    id="email"
    name="email"
    class="form-control"
    placeholder="you@example.com"
    autocomplete="email"
    required
    aria-required="true"
    aria-describedby="email-error"
  >
  <!-- error shown here when invalid -->
  <div id="email-error" class="flash-error mt-2 d-none" role="alert"></div>
</div>
```

### Notification Bell

```html
<button
  class="btn btn-link position-relative p-1"
  id="notifBellBtn"
  aria-label="Notifications"
  aria-haspopup="true"
  aria-expanded="false"
  onclick="toggleNotificationDropdown()"
>
  <i class="bi bi-bell fs-5" aria-hidden="true"></i>
  <span
    class="notif-badge position-absolute"
    id="notifBadge"
    aria-live="polite"
    aria-atomic="true"
    style="display:none;"
  ></span>
</button>
```

---

## 📱 Responsive Card Widths

| Breakpoint | Card Width |
|-----------|-----------|
| Mobile (< 576px) | `w-100` (full width) |
| Tablet (576–768px) | `col-10 offset-1` |
| Desktop (> 768px) | `col-6 offset-3` or `max-width: 480px` |

Auth cards (login, register): `max-width: 480px; margin: auto;`
Admin tables: full-width with `table-responsive` wrapper
